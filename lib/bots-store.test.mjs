import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const {
  botById,
  botByHome,
  botHomePath,
  BotStoreError,
  createBot,
  deleteBot,
  getBotsPath,
  isBotsPathAllowed,
  readBots,
  readBotsFile,
  updateBot,
} = await jiti.import("./bots-store.ts");
const { BOT_SCHEMA_VERSION } = await jiti.import("./bots.ts");

/**
 * Die Ablage der Bots im temporaeren Home.
 *
 * `OMP_WEB_HOME_ROOT` entscheidet, wo `getUserHome()` nachsieht; pro Test
 * gesetzt, weil `bun test` alle Dateien im selben Prozess laedt.
 */
const HOME_ROOT = mkdtempSync(join(tmpdir(), "omp-web-bots-home-"));
const previousHomeRoot = process.env.OMP_WEB_HOME_ROOT;

test.beforeEach(() => {
  process.env.OMP_WEB_HOME_ROOT = HOME_ROOT;
});

test.after(() => {
  if (previousHomeRoot === undefined) delete process.env.OMP_WEB_HOME_ROOT;
  else process.env.OMP_WEB_HOME_ROOT = previousHomeRoot;
  rmSync(HOME_ROOT, { recursive: true, force: true });
});

let accountCounter = 0;

function createAccount(label) {
  const username = `${label}-${accountCounter++}`;
  const home = join(HOME_ROOT, username);
  mkdirSync(home, { recursive: true });
  return { home, identity: { username, isAdmin: false } };
}

function input(overrides = {}) {
  return {
    name: "Büro",
    purpose: "Hält den Laden in Ordnung",
    workspace: "/home/alice/projekt",
    model: "buds-gateway/qwen3.8-27b",
    ...overrides,
  };
}

test("creating writes the home, both files and the record", () => {
  const { identity } = createAccount("anlegen");

  const created = createBot(identity, input({ soul: "Sprich kurz und trocken." }));
  assert.equal(created.slug, "buero");
  assert.equal(created.homePath, botHomePath(identity, "buero"));
  assert.ok(existsSync(created.homePath));

  const soul = readFileSync(join(created.homePath, "SOUL.md"), "utf8");
  assert.match(soul, /# Büro/);
  assert.match(soul, /Hält den Laden in Ordnung/);
  assert.match(soul, /You work in \/home\/alice\/projekt; use absolute paths\./);
  assert.match(soul, /Sprich kurz und trocken\./);

  const memory = readFileSync(join(created.homePath, "MEMORY.md"), "utf8");
  assert.match(memory, /One fact per line, dated YYYY-MM-DD, no secrets\./);

  const file = readBotsFile(identity);
  assert.equal(file.exists, true);
  assert.deepEqual(file.bots.map((bot) => bot.name), ["Büro"]);
  assert.equal(file.versionMismatch, false);

  // `BotView` ist der Datensatz plus Home — homePath steht nicht in der Datei.
  const onDisk = JSON.parse(readFileSync(getBotsPath(identity), "utf8"));
  assert.equal(onDisk.schemaVersion, BOT_SCHEMA_VERSION);
  assert.equal(onDisk.bots[0].homePath, undefined);
  assert.equal(onDisk.bots[0].workspace, "/home/alice/projekt");
});

test("a second bot with the same name is refused case-insensitively", () => {
  const { identity } = createAccount("doppelt");
  createBot(identity, input());

  assert.throws(
    () => createBot(identity, input({ name: "BÜRO" })),
    (error) => error instanceof BotStoreError && error.field === "name",
  );
  assert.equal(readBots(identity).length, 1);
});

test("a colliding slug gets a numeric suffix and its own home", () => {
  const { identity } = createAccount("kollision");
  const first = createBot(identity, input({ name: "Büro Test" }));
  const second = createBot(identity, input({ name: "Buero-Test" }));

  assert.equal(first.slug, "buero-test");
  assert.equal(second.slug, "buero-test-2");
  assert.notEqual(first.homePath, second.homePath);
  assert.ok(existsSync(second.homePath));
});

test("a schema version from another build refuses every write", () => {
  const { identity } = createAccount("version");
  mkdirSync(join(HOME_ROOT, identity.username, ".omp", "agent"), { recursive: true });
  const path = getBotsPath(identity);
  const original = `${JSON.stringify({ schemaVersion: BOT_SCHEMA_VERSION + 1, bots: [] })}\n`;
  writeFileSync(path, original, "utf8");

  assert.equal(readBotsFile(identity).versionMismatch, true);
  assert.throws(
    () => createBot(identity, input()),
    (error) => error instanceof BotStoreError && error.field === "version",
  );
  assert.equal(readFileSync(path, "utf8"), original);
});

test("deleting keeps the files unless deleteFiles says otherwise", () => {
  const { identity } = createAccount("loeschen");
  const keep = createBot(identity, input({ name: "Behalten" }));
  const remove = createBot(identity, input({ name: "Entfernen" }));

  assert.equal(deleteBot(identity, keep.id), true);
  assert.ok(existsSync(keep.homePath));
  assert.ok(existsSync(join(keep.homePath, "MEMORY.md")));
  assert.equal(botById(identity, keep.id), null);

  assert.equal(deleteBot(identity, remove.id, { deleteFiles: true }), true);
  assert.equal(existsSync(remove.homePath), false);
  assert.equal(readBots(identity).length, 0);
  assert.equal(deleteBot(identity, remove.id), false);
});

test("botByHome finds the bot through its cwd and not through another folder", () => {
  const { identity } = createAccount("home");
  const bot = createBot(identity, input());

  assert.equal(botByHome(identity, bot.homePath)?.id, bot.id);
  assert.equal(botByHome(identity, "/tmp/irgendwo"), null);
});

test("another account does not see the bot through its home path", () => {
  const alice = createAccount("alice");
  const bob = createAccount("bob");
  const bot = createBot(alice.identity, input());

  assert.equal(botByHome(bob.identity, bot.homePath), null);
  assert.deepEqual(readBots(bob.identity), []);
});

test("updating writes SOUL.md only for a soul and renames without moving the folder", () => {
  const { identity } = createAccount("aendern");
  const bot = createBot(identity, input({ soul: "Alte Persoenlichkeit." }));

  const renamed = updateBot(identity, bot.id, { name: "Werkstatt", purpose: "Neuer Zweck" });
  assert.equal(renamed.name, "Werkstatt");
  assert.equal(renamed.homePath, bot.homePath);
  assert.equal(renamed.slug, bot.slug);
  // Ohne `soul` bleibt die Datei stehen — sie ist Nutzerinhalt.
  assert.match(readFileSync(join(bot.homePath, "SOUL.md"), "utf8"), /Alte Persoenlichkeit\./);

  const souled = updateBot(identity, bot.id, { soul: "Neue Persoenlichkeit." });
  const soul = readFileSync(join(bot.homePath, "SOUL.md"), "utf8");
  assert.match(soul, /Neue Persoenlichkeit\./);
  assert.doesNotMatch(soul, /Alte Persoenlichkeit\./);
  assert.match(soul, /Neuer Zweck/);
  assert.equal(souled.updatedAt >= renamed.updatedAt, true);

  assert.equal(updateBot(identity, "unbekannt", { name: "x" }), null);
});

test("a path outside the account is refused before a directory exists", () => {
  const { identity, home } = createAccount("grenze");
  const agentDir = join(home, ".omp", "agent");

  assert.throws(
    () => botHomePath(identity, "../outside"),
    (error) => error instanceof BotStoreError && error.field === "home",
  );
  assert.equal(existsSync(join(agentDir, "outside")), false);
  assert.equal(existsSync(join(home, "outside")), false);

  assert.equal(isBotsPathAllowed(identity, getBotsPath(identity)), true);
});
