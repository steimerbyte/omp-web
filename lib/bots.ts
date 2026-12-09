import { isAbsolute } from "node:path";
import { isIsoTimestamp } from "./projects-schema";

/**
 * Die Form eines Bots — Namen, Grenzen und Pruefung, in einer Datei.
 *
 * Dieses Modul hat bewusst kein `fs` und kein `fetch`, dieselbe Regel wie
 * `lib/projects-schema.ts` und `lib/quick-phrases.ts`: die Oberflaeche und die
 * Route teilen sich eine Pruefung, und eine zweite Kopie waere eine zweite
 * Antwort auf dieselbe Frage.
 *
 * ### Was ein Bot ist
 *
 * Eine Persoenlichkeit, die an einen Ordner gebunden ist. Der Ordner
 * (`homePath`, abgeleitet aus `slug`) ist der `cwd` aller Chats dieses Bots;
 * ein Bot besitzt keine eigenen Sitzungs-IDs und keinen Seitenindex. Deshalb
 * steht in dieser Datei kein Session-Feld: die Zugehoerigkeit ist der `cwd`,
 * und den vergleicht die Sitzungsliste ohnehin schon.
 *
 * `slug` wird beim Anlegen aus dem Namen abgeleitet und nie geaendert: ein
 * Umbenennen verschiebt keinen Ordner, sonst waeren die Chats des Bots nach
 * einer Korrektur des Anzeigenamens nicht mehr seine.
 */

/** Die Version des Dateiformats; siehe `lib/bots-store.ts`. */
export const BOT_SCHEMA_VERSION = 1 as const;

export const MAX_BOT_NAME_LENGTH = 40;
export const MAX_BOT_PURPOSE_LENGTH = 200;
export const MAX_BOT_SOUL_LENGTH = 8000;
export const MAX_BOT_MODEL_REF_LENGTH = 200;

/**
 * Laenge eines abgeleiteten Slugs. `-2`, `-3`… fuer Kollisionen kommt dazu,
 * deshalb ist die Grenze hier groesser als die des abgeleiteten Teils.
 */
export const MAX_BOT_SLUG_LENGTH = 64;

/** Die Form, die ein Slug haben muss: klein, alphanumerisch, mit `-` gebunden. */
export const BOT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Ein Bot, so wie er in `omp-web-bots.json` steht. */
export interface Bot {
  id: string;
  name: string;
  /** Aus dem Namen abgeleitet, danach unveraendert. */
  slug: string;
  purpose: string;
  /** Das Arbeitsverzeichnis der Aufgabe; `null` heisst "das Home des Bots". */
  workspace: string | null;
  /** `provider/modelId` oder `null` (die Voreinstellung des Kontos). */
  model: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Was jede Route ausliefert: der Datensatz plus das Home.
 *
 * Das Home wird nicht gespeichert, sondern aus `slug` abgeleitet — eine
 * gespeicherte Kopie waere ein zweiter Ort, an dem der Pfad stehen kann.
 */
export type BotView = Bot & { homePath: string };

/** Was ein Aufrufer zum Anlegen liefert; Grenzen sind bereits geprueft. */
export interface BotCreateInput {
  name: string;
  purpose: string;
  /** Der Persoenlichkeitstext; fehlt er, schreibt der Speicher einen Default. */
  soul?: string;
  workspace: string | null;
  model: string | null;
}

/** Eine Teilmenge von {@link BotCreateInput}; `null` loescht `workspace`/`model`. */
export interface BotPatchInput {
  name?: string;
  purpose?: string;
  soul?: string;
  workspace?: string | null;
  model?: string | null;
}

/** Das Feld, das eine Ablehnung nennt. `body` ist der ganze Rumpf. */
export type BotField = "body" | "name" | "purpose" | "soul" | "workspace" | "model";

/** Eine abgelehnte Eingabe — Feld und Grund, nie nur ein Satz. */
export interface BotValidationFailure {
  ok: false;
  field: BotField;
  reason: string;
}

export type BotValidation<T> = { ok: true; value: T } | BotValidationFailure;

function fail(field: BotField, reason: string): BotValidationFailure {
  return { ok: false, field, reason };
}

/** `true`, wenn `value` die Form eines Slug hat (Laenge inklusive). */
export function isBotSlug(value: string): boolean {
  return value.length <= MAX_BOT_SLUG_LENGTH && BOT_SLUG_PATTERN.test(value);
}

/**
 * Ein Slug aus einem Anzeigenamen.
 *
 * Umlaute werden transliteriert statt entfernt (`ue` statt `u`), weil der Slug
 * ein Dateiname ist und "buero" sonst wie ein Tippfehler aussieht. Alles, was
 * danach kein `[a-z0-9]` ist, wird zu einem einzelnen `-`; fuehrende und
 * abschliessende Bindestriche fallen weg, damit kein `--` und kein leerer
 * Pfadanteil entsteht. Ein Name ohne verwendbare Zeichen ergibt `bot`.
 */
export function botSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_BOT_NAME_LENGTH)
    .replace(/-+$/, "");
  return slug === "" ? "bot" : slug;
}

/**
 * `provider/modelId` in seine zwei Teile, oder `null`, wenn es keiner ist.
 *
 * Dieselbe Grenze wie `readDefaultModelRole` (`lib/model-roles.ts`): der erste
 * `/` trennt, der Rest ist die Modell-Kennung — die darf selbst `/` enthalten.
 * Ein `:thinkingLevel`-Suffix wird nicht entfernt: das ist eine Angabe der
 * Rollen, nicht des Bot-Feldes.
 */
export function parseBotModelRef(value: string | null | undefined): { provider: string; modelId: string } | null {
  if (typeof value !== "string" || value.length > MAX_BOT_MODEL_REF_LENGTH || /\s/.test(value)) return null;
  const slash = value.indexOf("/");
  if (slash <= 0 || slash === value.length - 1) return null;
  return { provider: value.slice(0, slash), modelId: value.slice(slash + 1) };
}

function readName(value: unknown): BotValidation<string> {
  if (typeof value !== "string") return fail("name", "The name must be a string");
  const name = value.trim();
  if (name === "") return fail("name", "The name must not be empty");
  if (name.length > MAX_BOT_NAME_LENGTH) {
    return fail("name", `The name must be at most ${MAX_BOT_NAME_LENGTH} characters`);
  }
  return { ok: true, value: name };
}

function readPurpose(value: unknown): BotValidation<string> {
  if (typeof value !== "string") return fail("purpose", "The purpose must be a string");
  const purpose = value.trim();
  if (purpose === "") return fail("purpose", "The purpose must not be empty");
  if (purpose.length > MAX_BOT_PURPOSE_LENGTH) {
    return fail("purpose", `The purpose must be at most ${MAX_BOT_PURPOSE_LENGTH} characters`);
  }
  return { ok: true, value: purpose };
}

function readSoul(value: unknown): BotValidation<string> {
  if (typeof value !== "string") return fail("soul", "The soul must be a string");
  const soul = value.trim();
  if (soul === "") return fail("soul", "The soul must not be empty");
  if (soul.length > MAX_BOT_SOUL_LENGTH) {
    return fail("soul", `The soul must be at most ${MAX_BOT_SOUL_LENGTH} characters`);
  }
  return { ok: true, value: soul };
}

/** Absolut oder `null`; ein leerer String ist kein "nicht gesetzt". */
function readWorkspace(value: unknown): BotValidation<string | null> {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== "string") return fail("workspace", "The workspace must be an absolute path or null");
  const workspace = value.trim();
  if (workspace === "" || !isAbsolute(workspace)) {
    return fail("workspace", "The workspace must be an absolute path or null");
  }
  return { ok: true, value: workspace };
}

function readModel(value: unknown): BotValidation<string | null> {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== "string") return fail("model", "The model must be provider/modelId or null");
  const model = value.trim();
  if (parseBotModelRef(model) === null) return fail("model", "The model must be provider/modelId or null");
  return { ok: true, value: model };
}

/**
 * Die Eingabe von `POST /api/bots`.
 *
 * Gibt bei jedem Fehler Feld und Grund zurueck; geworfen wird hier nie, damit
 * die Route keinen Weg hat, mitten in der Pruefung zu enden.
 */
export function validateBotCreate(input: unknown): BotValidation<BotCreateInput> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return fail("body", "The body must be an object");
  }
  const raw = input as Record<string, unknown>;
  const name = readName(raw.name);
  if (!name.ok) return name;
  const purpose = readPurpose(raw.purpose);
  if (!purpose.ok) return purpose;

  let soul: string | undefined;
  if (raw.soul !== undefined) {
    const parsed = readSoul(raw.soul);
    if (!parsed.ok) return parsed;
    soul = parsed.value;
  }
  const workspace = raw.workspace === undefined
    ? ({ ok: true, value: null } as const)
    : readWorkspace(raw.workspace);
  if (!workspace.ok) return workspace;
  const model = raw.model === undefined ? ({ ok: true, value: null } as const) : readModel(raw.model);
  if (!model.ok) return model;

  return { ok: true, value: { name: name.value, purpose: purpose.value, ...(soul ? { soul } : {}), workspace: workspace.value, model: model.value } };
}

/**
 * Die Eingabe von `PATCH /api/bots/[id]`.
 *
 * Abwesend heisst "lass stehen"; `null` heisst "loeschen" und kommt deshalb als
 * `null` an, nicht als `undefined`. Unbekannte Felder werden ignoriert — sie
 * sind nicht Teil dieses Vertrags, und ein Feld zu uebernehmen, von dem der
 * Nutzer glaubt, es sei gespeichert, waere schlimmer als es zu verwerfen.
 */
export function validateBotPatch(input: unknown): BotValidation<BotPatchInput> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return fail("body", "The body must be an object");
  }
  const raw = input as Record<string, unknown>;
  const patch: BotPatchInput = {};

  if (raw.name !== undefined) {
    const parsed = readName(raw.name);
    if (!parsed.ok) return parsed;
    patch.name = parsed.value;
  }
  if (raw.purpose !== undefined) {
    const parsed = readPurpose(raw.purpose);
    if (!parsed.ok) return parsed;
    patch.purpose = parsed.value;
  }
  if (raw.soul !== undefined) {
    const parsed = readSoul(raw.soul);
    if (!parsed.ok) return parsed;
    patch.soul = parsed.value;
  }
  if (raw.workspace !== undefined) {
    const parsed = readWorkspace(raw.workspace);
    if (!parsed.ok) return parsed;
    patch.workspace = parsed.value;
  }
  if (raw.model !== undefined) {
    const parsed = readModel(raw.model);
    if (!parsed.ok) return parsed;
    patch.model = parsed.value;
  }
  return { ok: true, value: patch };
}

/**
 * Eine Zeile aus der Datei — oder `null`, wenn sie unbrauchbar ist.
 *
 * Geprueft wird **ohne Reparatur**: ein fehlendes `createdAt` wird nicht auf
 * "jetzt" gestempelt und ein kaputter Slug nicht aus dem Namen neu abgeleitet.
 * Beides waere ein Wert, von dem der Nutzer glaubt, er haette ihn gesetzt.
 *
 * `workspace` und `model` duerfen fehlen; das ist derselbe Zustand wie `null`
 * und erfindet nichts.
 */
export function normalizeBotRecord(value: unknown): Bot | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;

  if (typeof raw.id !== "string" || raw.id.trim() === "") return null;
  if (typeof raw.name !== "string") return null;
  const name = raw.name.trim();
  if (name === "" || name.length > MAX_BOT_NAME_LENGTH) return null;
  if (typeof raw.slug !== "string" || !isBotSlug(raw.slug)) return null;
  if (typeof raw.purpose !== "string") return null;
  const purpose = raw.purpose.trim();
  if (purpose === "" || purpose.length > MAX_BOT_PURPOSE_LENGTH) return null;

  if (raw.workspace !== undefined && raw.workspace !== null) {
    if (typeof raw.workspace !== "string" || raw.workspace === "" || !isAbsolute(raw.workspace)) return null;
  }
  if (raw.model !== undefined && raw.model !== null) {
    if (typeof raw.model !== "string" || parseBotModelRef(raw.model) === null) return null;
  }
  if (!isIsoTimestamp(raw.createdAt) || !isIsoTimestamp(raw.updatedAt)) return null;

  return {
    id: raw.id,
    name,
    slug: raw.slug,
    purpose,
    workspace: typeof raw.workspace === "string" ? raw.workspace : null,
    model: typeof raw.model === "string" ? raw.model : null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

/** Eine Liste, in der ungueltige Zeilen fehlen und doppelte `id`s nur einmal vorkommen. */
export function normalizeBotRecords(value: unknown): Bot[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const bots: Bot[] = [];
  for (const entry of value) {
    const bot = normalizeBotRecord(entry);
    if (bot === null) continue;
    if (seen.has(bot.id)) continue;
    seen.add(bot.id);
    bots.push(bot);
  }
  return bots;
}

/** `true`, wenn `name` schon vergeben ist — case-insensitive, `exceptId` ausgenommen. */
export function botNameTaken(bots: readonly Bot[], name: string, exceptId?: string): boolean {
  const wanted = name.trim().toLowerCase();
  return bots.some((bot) => bot.id !== exceptId && bot.name.trim().toLowerCase() === wanted);
}
