import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { writePrivateFileAtomicSync } from "./atomic-file";
import {
  botNameTaken,
  botSlug,
  BOT_SCHEMA_VERSION,
  isBotSlug,
  normalizeBotRecords,
  type Bot,
  type BotCreateInput,
  type BotPatchInput,
  type BotView,
} from "./bots";
import { isPathWithinRoots } from "./path-security";
import { getUserHome, type WebIdentity } from "./request-identity";
import { resolveTenantAgentDir } from "./tenant-config";

/**
 * Die Ablage der Bots, eine Datei pro Konto unter `omp-web-bots.json`.
 *
 * Dieselbe Bauform wie `lib/scheduled-tasks-store.ts` und
 * `lib/quick-phrases-store.ts`: `resolveTenantAgentDir` leitet den Pfad her,
 * `isPathWithinRoots` nimmt ihn ab, `writePrivateFileAtomicSync` schreibt ihn
 * mit `0o600`, und eine unbekannte `schemaVersion` wird gelesen, aber nicht
 * ueberschrieben. Der Grund fuer die Sperre gegen Schreiben steht dort: ein
 * neuerer Build kann Felder angelegt haben, die dieser hier beim Normalisieren
 * wegfallen liesse.
 *
 * Die Bots selbst liegen in `<agentDir>/omp-web-bots/<slug>/`: das ist der
 * `cwd` ihrer Chats. `SOUL.md` ist die Persoenlichkeit, `MEMORY.md` das
 * Gedaechtnis — beide Nutzerinhalt, deshalb bleibt beim Loeschen eines Bots
 * standardmaessig alles stehen.
 */
const STORE_FILE = "omp-web-bots.json";
const BOTS_DIR = "omp-web-bots";
const SOUL_FILE = "SOUL.md";
const MEMORY_FILE = "MEMORY.md";

/** Eine abgelehnte Speicheroperation mit dem Feld, das die Route in den Status uebersetzt. */
export type BotStoreErrorField = "version" | "name" | "home";

export class BotStoreError extends Error {
  constructor(
    readonly field: BotStoreErrorField,
    message: string,
  ) {
    super(message);
    this.name = "BotStoreError";
  }
}

/** Der Pfad der Bot-Datei einer Identitaet. */
export function getBotsPath(identity: WebIdentity): string {
  return join(resolveTenantAgentDir(identity), STORE_FILE);
}

/** `true`, wenn der Pfad der Bot-Datei unterhalb der Konto-Home liegt. */
export function isBotsPathAllowed(identity: WebIdentity, path: string): boolean {
  return isPathWithinRoots(path, new Set([getUserHome(identity)]));
}

/**
 * Das Home eines Bots.
 *
 * `slug` kommt aus der Datei und wird hier noch einmal geprueft, bevor ein Pfad
 * daraus wird: ein handgeschriebener Eintrag mit `..` waere sonst ein `mkdir`
 * oder ein `rm -rf` ausserhalb des Kontos. Die zweite Schicht ist
 * `isPathWithinRoots` — die Ableitung des Pfades ist nicht seine Abnahme,
 * dieselbe Regel wie bei den Kalender- und Aufgabendateien.
 */
export function botHomePath(identity: WebIdentity, slug: string): string {
  if (!isBotSlug(slug)) throw new BotStoreError("home", `"${slug}" is not a bot slug`);
  const home = join(resolveTenantAgentDir(identity), BOTS_DIR, slug);
  if (!isPathWithinRoots(home, new Set([getUserHome(identity)]))) {
    throw new BotStoreError("home", "The bot home is outside this account");
  }
  return home;
}

/** Was ein Lesen der Datei ergibt. */
export interface BotsFile {
  /** `false` nur, wenn es die Datei nicht gibt. */
  exists: boolean;
  bots: Bot[];
  /** `true`, wenn eine andere `schemaVersion` in der Datei steht; dann wird nicht geschrieben. */
  versionMismatch: boolean;
}

/**
 * Die gespeicherten Bots und was der Datei-Kopf sagt.
 *
 * `exists: false` ist nicht "keine Bots": eine vorhandene leere Liste ist eine
 * Entscheidung des Nutzers und wird nicht aufgefuellt. Unlesbarer Inhalt gilt
 * fuer die Form wie "keine Datei", aber nicht fuer `exists`.
 */
export function readBotsFile(identity: WebIdentity): BotsFile {
  const path = getBotsPath(identity);
  if (!existsSync(path)) return { exists: false, bots: [], versionMismatch: false };
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    const record = typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed : null;
    const list = record !== null && "bots" in record ? record.bots : parsed;
    const version = record !== null && "schemaVersion" in record ? record.schemaVersion : undefined;
    return {
      exists: true,
      bots: normalizeBotRecords(list),
      versionMismatch: typeof version === "number" && version !== BOT_SCHEMA_VERSION,
    };
  } catch {
    return { exists: true, bots: [], versionMismatch: false };
  }
}

/** Die Bots eines Kontos, in der Reihenfolge der Datei. */
export function readBots(identity: WebIdentity): Bot[] {
  return readBotsFile(identity).bots;
}

/** Eine Kopie mit dem abgeleiteten Home — die Form, die jede Route ausliefert. */
export function toBotView(identity: WebIdentity, bot: Bot): BotView {
  return { ...bot, homePath: botHomePath(identity, bot.slug) };
}

/** Ein Bot, oder `null`, wenn es ihn nicht gibt. */
export function botById(identity: WebIdentity, id: string): BotView | null {
  const bot = readBots(identity).find((entry) => entry.id === id);
  return bot ? toBotView(identity, bot) : null;
}

/**
 * Der Bot, dessen Home dieser `cwd` ist — oder `null`.
 *
 * Das ist die einzige Stelle, an der "gehoert diese Sitzung zu einem Bot"
 * beantwortet wird; die Oberflaeche fragt dasselbe mit `session.cwd ===
 * homePath`. Kein Seitenindex ueber Sitzungs-IDs, damit ein Fork und eine
 * wiederhergestellte Sitzung automatisch beim Bot bleiben.
 */
export function botByHome(identity: WebIdentity, cwd: string): BotView | null {
  const target = resolve(cwd);
  for (const bot of readBots(identity)) {
    const home = botHomePath(identity, bot.slug);
    if (resolve(home) === target) return { ...bot, homePath: home };
  }
  return null;
}

function saveBots(identity: WebIdentity, bots: Bot[]): void {
  const path = getBotsPath(identity);
  // Vor dem mkdir: ein Pfad, der erst erzeugt und dann geprueft wird, hinterlaesst
  // bei jeder verweigerten Anfrage ein Verzeichnis im fremden Baum.
  if (!isBotsPathAllowed(identity, path)) {
    throw new BotStoreError("home", "The bot store is outside this account");
  }
  const dir = dirname(path);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
  writePrivateFileAtomicSync(path, `${JSON.stringify({ schemaVersion: BOT_SCHEMA_VERSION, bots }, null, 2)}\n`);
}

function assertWritable(file: BotsFile): void {
  if (file.versionMismatch) {
    throw new BotStoreError(
      "version",
      `The bots file was written by another version and this build writes ${BOT_SCHEMA_VERSION}`,
    );
  }
}

/** `wx`: eine vorhandene Datei bleibt stehen. Nur `EEXIST` wird verschluckt. */
function writeExclusive(path: string, contents: string): void {
  try {
    writeFileSync(path, contents, { encoding: "utf8", flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
}

/** Der Persoenlichkeitstext, oder ein knapper Default. */
function composeSoul(name: string, purpose: string, workspace: string | null, soul: string | undefined): string {
  const lines = [`# ${name}`, "", purpose];
  if (workspace) lines.push("", `You work in ${workspace}; use absolute paths.`);
  lines.push("", soul?.trim() || "You are a persistent assistant with your own chats. Answer directly and keep durable facts in MEMORY.md.", "");
  return lines.join("\n");
}

function writeSoul(home: string, bot: { name: string; purpose: string; workspace: string | null }, soul: string): void {
  if (!existsSync(home)) mkdirSync(home, { recursive: true, mode: 0o700 });
  writePrivateFileAtomicSync(join(home, SOUL_FILE), composeSoul(bot.name, bot.purpose, bot.workspace, soul));
}

/** Die Kopfzeile des Gedaechtnisses: eine Regel, die der Agent selbst weiterschreibt. */
function memorySeed(): string {
  return [
    "# Memory",
    "",
    "Durable facts about this bot and its work.",
    "One fact per line, dated YYYY-MM-DD, no secrets.",
    "",
  ].join("\n");
}

/**
 * Ein Slug, dessen Ordner noch nicht belegt ist.
 *
 * Wie Orcas `reserveFolder`: nicht nur die laufenden Bots zaehlen, sondern auch
 * ein liegengebliebener Ordner — sonst erbte ein neu angelegter Bot mit
 * demselben Namen das Gedaechtnis des geloeschten.
 */
function reserveBotHome(identity: WebIdentity, base: string, bots: readonly Bot[]): { slug: string; home: string } {
  let slug = base;
  for (let suffix = 2; ; suffix += 1) {
    const home = botHomePath(identity, slug);
    if (!bots.some((bot) => bot.slug === slug) && !existsSync(home)) return { slug, home };
    slug = `${base}-${suffix}`;
  }
}

/**
 * Legt einen Bot an: Home, `SOUL.md`, `MEMORY.md`, dann den Datensatz.
 *
 * Die beiden Dateien werden exklusiv geschrieben (`wx`): existieren sie schon,
 * bleiben sie stehen. Schlaegt ein Schritt fehl, wird ein frisch angelegtes
 * Home wieder entfernt — ein halber Bot im Verzeichnis waere ein Bot ohne
 * Datensatz, den niemand mehr aufraeumt.
 *
 * Keine Sperrdatei: dieses Verzeichnis wird von einem Prozess beschrieben, und
 * der Schreibvorgang selbst ist synchron. `shortcut: zwei Prozesse, die
 * gleichzeitig anlegen, verlieren einen Datensatz, upgrade auf die Sperre aus
 * scheduled-tasks-store, falls live und verify getrennt schreiben.`
 */
export function createBot(identity: WebIdentity, input: BotCreateInput): BotView {
  const file = readBotsFile(identity);
  assertWritable(file);
  if (botNameTaken(file.bots, input.name)) {
    throw new BotStoreError("name", `A bot named "${input.name}" already exists`);
  }

  const { slug, home } = reserveBotHome(identity, botSlug(input.name), file.bots);
  const createdHome = !existsSync(home);
  try {
    mkdirSync(home, { recursive: true, mode: 0o700 });
    writeExclusive(join(home, SOUL_FILE), composeSoul(input.name, input.purpose, input.workspace, input.soul));
    writeExclusive(join(home, MEMORY_FILE), memorySeed());

    const now = new Date().toISOString();
    const bot: Bot = {
      id: randomUUID(),
      name: input.name,
      slug,
      purpose: input.purpose,
      workspace: input.workspace,
      model: input.model,
      createdAt: now,
      updatedAt: now,
    };
    saveBots(identity, [...file.bots, bot]);
    return { ...bot, homePath: home };
  } catch (error) {
    if (createdHome) rmSync(home, { recursive: true, force: true });
    throw error;
  }
}

/**
 * Aendert einen Bot; `null`, wenn es ihn nicht gibt.
 *
 * `soul` schreibt `SOUL.md`. Ohne `soul` bleibt die Datei stehen, auch wenn
 * Name oder Zweck sich aendern: sie ist Nutzerinhalt und darf nicht aus einem
 * Datensatz neu zusammengesetzt werden, dessen Persoenlichkeitstext der Server
 * nicht kennt.
 */
export function updateBot(identity: WebIdentity, id: string, patch: BotPatchInput): BotView | null {
  const file = readBotsFile(identity);
  assertWritable(file);
  const index = file.bots.findIndex((bot) => bot.id === id);
  if (index < 0) return null;
  const current = file.bots[index];
  if (patch.name !== undefined && botNameTaken(file.bots, patch.name, id)) {
    throw new BotStoreError("name", `A bot named "${patch.name}" already exists`);
  }

  const next: Bot = {
    ...current,
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.purpose !== undefined ? { purpose: patch.purpose } : {}),
    ...(patch.workspace !== undefined ? { workspace: patch.workspace } : {}),
    ...(patch.model !== undefined ? { model: patch.model } : {}),
    updatedAt: new Date().toISOString(),
  };

  const home = botHomePath(identity, current.slug);
  if (patch.soul !== undefined) writeSoul(home, next, patch.soul);

  const bots = [...file.bots];
  bots[index] = next;
  saveBots(identity, bots);
  return { ...next, homePath: home };
}

/**
 * Loescht einen Bot; `false`, wenn es ihn nicht gab.
 *
 * `deleteFiles` entfernt zusaetzlich das Home. Standard ist "Dateien behalten":
 * `MEMORY.md` ist Nutzerinhalt, und ein Bot, den man versehentlich loescht,
 * soll nicht sein Gedaechtnis mitnehmen. Entfernt wird vor dem Schreiben, damit
 * ein fehlgeschlagenes `rm` den Datensatz nicht schon verloren hat.
 */
export function deleteBot(identity: WebIdentity, id: string, options: { deleteFiles?: boolean } = {}): boolean {
  const file = readBotsFile(identity);
  assertWritable(file);
  const bot = file.bots.find((entry) => entry.id === id);
  if (!bot) return false;

  if (options.deleteFiles) {
    // Der Pfad kommt aus `botHomePath`, also geprueft und innerhalb des Kontos.
    rmSync(botHomePath(identity, bot.slug), { recursive: true, force: true });
  }
  saveBots(identity, file.bots.filter((entry) => entry.id !== id));
  return true;
}
