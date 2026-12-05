import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { root: process.cwd(), alias: { "@": process.cwd() }, interopDefault: true });

/**
 * `/api/bots` — die Bots eines Kontos durch die Route.
 *
 * Der Speicher ist eine Datei pro Konto unter `$HOME/<name>/.omp/agent`. Der
 * Test laeuft gegen ein temporaeres Home, damit "201" auch "geschrieben" heisst.
 */
const HOME_ROOT = mkdtempSync(join(tmpdir(), "omp-web-bots-api-"));
const previousHomeRoot = process.env.OMP_WEB_HOME_ROOT;

/**
 * Ein Admin bekommt `getAgentDir()` als Agent-Verzeichnis, nicht ein Home
 * unter `OMP_WEB_HOME_ROOT`. `getAgentDir()` liest `PI_CODING_AGENT_DIR` nur
 * beim Prozessstart, deshalb steht die Zeile **vor** dem ersten `jiti.import`
 * — ein `beforeEach` waere zu spaet und der Admin-Test schriebe in das echte
 * `~/.omp/agent`.
 */
const AGENT_DIR = mkdtempSync(join(tmpdir(), "omp-web-bots-agent-"));
const previousAgentDir = process.env.PI_CODING_AGENT_DIR;
process.env.PI_CODING_AGENT_DIR = AGENT_DIR;

test.beforeEach(() => {
  process.env.OMP_WEB_HOME_ROOT = HOME_ROOT;
});

test.after(() => {
  if (previousHomeRoot === undefined) delete process.env.OMP_WEB_HOME_ROOT;
  else process.env.OMP_WEB_HOME_ROOT = previousHomeRoot;
  if (previousAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR;
  else process.env.PI_CODING_AGENT_DIR = previousAgentDir;
  rmSync(HOME_ROOT, { recursive: true, force: true });
  rmSync(AGENT_DIR, { recursive: true, force: true });
});

const store = await jiti.import("@/lib/bots-store.ts");
const { BOT_SCHEMA_VERSION } = await jiti.import("@/lib/bots.ts");
const { getAdditionalAllowedRoots } = await jiti.import("@/lib/allowed-roots.ts");
const route = await jiti.import("./route.ts");
const idRoute = await jiti.import("./[id]/route.ts");

let accountCounter = 0;

function createAccount(label) {
  const username = `${label}-${accountCounter++}`;
  mkdirSync(join(HOME_ROOT, username), { recursive: true });
  return { host: "localhost", "x-omp-user": username };
}

function get(url, headers) {
  return new Request(`http://localhost${url}`, { headers });
}

function json(method, url, headers, body, contentType = "application/json") {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { ...headers, "content-type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function del(url, headers) {
  return new Request(`http://localhost${url}`, { method: "DELETE", headers });
}

const idParams = (id) => ({ params: Promise.resolve({ id }) });
const ANON = { host: "localhost" };

function input(overrides = {}) {
  return { name: "Büro", purpose: "Hält den Laden in Ordnung", ...overrides };
}

async function createBot(headers, overrides = {}) {
  const response = await route.POST(json("POST", "/api/bots", headers, input(overrides)));
  const body = await response.json();
  assert.equal(response.status, 201, JSON.stringify(body));
  return body;
}

// --- Guards ---------------------------------------------------------------------

test("a cross-site request is refused with 403", async () => {
  const response = await route.GET(get("/api/bots", { ...createAccount("fremd"), host: "evil.example" }));
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "Untrusted API request" });
});

test("a request without an identity is refused with 403", async () => {
  assert.equal((await route.GET(get("/api/bots", ANON))).status, 403);
  assert.equal((await route.POST(json("POST", "/api/bots", ANON, input()))).status, 403);
  assert.equal((await idRoute.PATCH(json("PATCH", "/api/bots/x", ANON, { name: "x" }), idParams("x"))).status, 403);
  assert.equal((await idRoute.DELETE(del("/api/bots/x", ANON), idParams("x"))).status, 403);
});

test("a body without a JSON content type is refused with 415", async () => {
  const headers = createAccount("ctype");
  const response = await route.POST(json("POST", "/api/bots", headers, input(), "text/plain"));
  assert.equal(response.status, 415);
});

// --- Anlegen und Lesen ----------------------------------------------------------

test("create and list round-trip through the route", async () => {
  const headers = createAccount("runde");

  const created = await createBot(headers, { workspace: "/home/alice/projekt" });
  assert.equal(created.name, "Büro");
  assert.equal(created.slug, "buero");
  assert.equal(created.workspace, "/home/alice/projekt");
  assert.equal(created.model, null);
  assert.ok(created.homePath.endsWith("/omp-web-bots/buero"), created.homePath);
  assert.ok(existsSync(created.homePath));

  const list = await route.GET(get("/api/bots", headers));
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.equal(body.exists, true);
  assert.deepEqual(body.bots.map((bot) => bot.id), [created.id]);
  assert.equal(body.bots[0].homePath, created.homePath);
});

test("creating a bot grants an admin the new home as an allowed root", async () => {
  const headers = { ...createAccount("admin"), "x-omp-admin": "1" };
  const created = await createBot(headers);

  const admin = { username: headers["x-omp-user"], isAdmin: true };
  assert.equal(getAdditionalAllowedRoots(admin).has(created.homePath), true);

  // Ein Mandant bekommt keinen Grant: sein Home ist bereits Wurzel.
  const tenant = { username: headers["x-omp-user"], isAdmin: false };
  assert.equal(getAdditionalAllowedRoots(tenant).has(created.homePath), false);
});

test("an empty account has no file and no bots", async () => {
  const body = await (await route.GET(get("/api/bots", createAccount("leer")))).json();
  assert.deepEqual(body, { bots: [], exists: false });
});

test("a duplicate name is a 409, case-insensitively", async () => {
  const headers = createAccount("doppelt");
  await createBot(headers);

  const response = await route.POST(json("POST", "/api/bots", headers, input({ name: "BÜRO" })));
  assert.equal(response.status, 409);
  const body = await response.json();
  assert.equal(body.field, "name");
});

test("an invalid body is a 400 that names the field", async () => {
  const headers = createAccount("ungueltig");
  for (const [patch, field] of [
    [{ name: "" }, "name"],
    [{ purpose: "" }, "purpose"],
    [{ workspace: "relativ" }, "workspace"],
    [{ model: "ohne-slash" }, "model"],
    [{ soul: "s".repeat(8001) }, "soul"],
  ]) {
    const response = await route.POST(json("POST", "/api/bots", headers, input(patch)));
    assert.equal(response.status, 400, JSON.stringify(patch));
    assert.equal((await response.json()).field, field);
  }
  const broken = await route.POST(json("POST", "/api/bots", headers, "{"));
  assert.equal(broken.status, 400);
});

test("a schema version from another build refuses the write with 409", async () => {
  const headers = createAccount("version");
  const storePath = join(HOME_ROOT, headers["x-omp-user"], ".omp", "agent", "omp-web-bots.json");
  mkdirSync(join(HOME_ROOT, headers["x-omp-user"], ".omp", "agent"), { recursive: true });
  writeFileSync(storePath, `${JSON.stringify({ schemaVersion: BOT_SCHEMA_VERSION + 1, bots: [] })}\n`);

  const response = await route.POST(json("POST", "/api/bots", headers, input()));
  assert.equal(response.status, 409);
  assert.equal((await response.json()).field, "version");
});

// --- Aendern und Loeschen -------------------------------------------------------

test("patch renames without moving the home and writes the soul", async () => {
  const headers = createAccount("patch");
  const bot = await createBot(headers);

  const invalid = await idRoute.PATCH(
    json("PATCH", `/api/bots/${bot.id}`, headers, { name: "" }),
    idParams(bot.id),
  );
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).field, "name");

  const response = await idRoute.PATCH(
    json("PATCH", `/api/bots/${bot.id}`, headers, { name: "Werkstatt", purpose: "Neuer Zweck", soul: "Sprich kurz." }),
    idParams(bot.id),
  );
  assert.equal(response.status, 200);
  const updated = await response.json();
  assert.equal(updated.name, "Werkstatt");
  assert.equal(updated.slug, "buero");
  assert.equal(updated.homePath, bot.homePath);
  assert.match(readFileSync(join(bot.homePath, "SOUL.md"), "utf8"), /Sprich kurz\./);

  const cleared = await idRoute.PATCH(
    json("PATCH", `/api/bots/${bot.id}`, headers, { workspace: null, model: null }),
    idParams(bot.id),
  );
  assert.equal(cleared.status, 200);
  assert.equal((await cleared.json()).workspace, null);
});

test("renaming to a name another bot already has is a 409 and changes nothing", async () => {
  const headers = createAccount("namenskonflikt");
  await createBot(headers, { name: "Büro" });
  const second = await createBot(headers, { name: "Werkstatt" });

  const response = await idRoute.PATCH(
    json("PATCH", `/api/bots/${second.id}`, headers, { name: "büro" }),
    idParams(second.id),
  );
  assert.equal(response.status, 409);
  const body = await response.json();
  assert.equal(body.field, "name");

  const list = await (await route.GET(get("/api/bots", headers))).json();
  assert.equal(list.bots.find((bot) => bot.id === second.id).name, "Werkstatt");
});

test("an unknown bot is a 404 for patch and delete", async () => {
  const headers = createAccount("unbekannt");
  assert.equal(
    (await idRoute.PATCH(json("PATCH", "/api/bots/fehlt", headers, { name: "x" }), idParams("fehlt"))).status,
    404,
  );
  assert.equal((await idRoute.DELETE(del("/api/bots/fehlt", headers), idParams("fehlt"))).status, 404);
});

test("delete keeps the files by default and removes them with deleteFiles=1", async () => {
  const headers = createAccount("delete");
  const keep = await createBot(headers, { name: "Behalten" });
  const remove = await createBot(headers, { name: "Entfernen" });

  const kept = await idRoute.DELETE(del(`/api/bots/${keep.id}`, headers), idParams(keep.id));
  assert.equal(kept.status, 200);
  assert.deepEqual(await kept.json(), { deleted: true, filesKept: true });
  assert.ok(existsSync(keep.homePath));

  const removed = await idRoute.DELETE(del(`/api/bots/${remove.id}?deleteFiles=1`, headers), idParams(remove.id));
  assert.equal(removed.status, 200);
  assert.deepEqual(await removed.json(), { deleted: true, filesKept: false });
  assert.equal(existsSync(remove.homePath), false);
});

test("another account sees a foreign bot as 404 and changes nothing", async () => {
  const alice = createAccount("alice");
  const bob = createAccount("bob");
  const bot = await createBot(alice);

  assert.equal(
    (await idRoute.PATCH(json("PATCH", `/api/bots/${bot.id}`, bob, { name: "Gekapert" }), idParams(bot.id))).status,
    404,
  );
  assert.equal((await idRoute.DELETE(del(`/api/bots/${bot.id}`, bob), idParams(bot.id))).status, 404);

  const list = await (await route.GET(get("/api/bots", alice))).json();
  assert.equal(list.bots[0].name, "Büro");
  assert.ok(store.readBotsFile({ username: alice["x-omp-user"], isAdmin: false }).exists);
  assert.equal(existsSync(bot.homePath), true);
});
