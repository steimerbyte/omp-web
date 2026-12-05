import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const {
  botNameTaken,
  botSlug,
  isBotSlug,
  MAX_BOT_NAME_LENGTH,
  normalizeBotRecord,
  parseBotModelRef,
  validateBotCreate,
  validateBotPatch,
} = await jiti.import("./bots.ts");

/**
 * Die Form eines Bots, ohne Dateisystem.
 *
 * Der Slug ist ein Dateiname, die Grenzen sind HTTP-400-Gruende: beides laesst
 * sich hier pruefen, ohne ein Konto oder ein temporaeres Home anzulegen.
 */

// --- Slug ----------------------------------------------------------------------

test("a slug transliterates umlauts and joins the rest with single dashes", () => {
  assert.equal(botSlug("Büro & Kaffee"), "buero-kaffee");
  assert.equal(botSlug("Ärger"), "aerger");
  assert.equal(botSlug("Über Straße 5"), "ueber-strasse-5");
  assert.equal(botSlug("  Zwei   Worte  "), "zwei-worte");
});

test("a name without usable characters becomes `bot`", () => {
  assert.equal(botSlug("!!!"), "bot");
  assert.equal(botSlug(""), "bot");
});

test("a slug is capped and never ends or starts with a dash", () => {
  const slug = botSlug(`${"abc ".repeat(20)}`);
  assert.ok(slug.length <= MAX_BOT_NAME_LENGTH);
  assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.equal(botSlug("---"), "bot");
});

test("isBotSlug refuses shapes that are not a path segment", () => {
  assert.equal(isBotSlug("buero-kaffee"), true);
  assert.equal(isBotSlug("Büro"), false);
  assert.equal(isBotSlug("a--b"), false);
  assert.equal(isBotSlug("-a"), false);
  assert.equal(isBotSlug("a-"), false);
  assert.equal(isBotSlug(""), false);
  assert.equal(isBotSlug("../outside"), false);
});

// --- Modell-Referenz -----------------------------------------------------------

test("a model ref splits at the first slash", () => {
  assert.deepEqual(parseBotModelRef("buds-gateway/qwen3.8-27b"), {
    provider: "buds-gateway",
    modelId: "qwen3.8-27b",
  });
  assert.deepEqual(parseBotModelRef("openrouter/anthropic/claude"), {
    provider: "openrouter",
    modelId: "anthropic/claude",
  });
  assert.equal(parseBotModelRef(null), null);
  assert.equal(parseBotModelRef("nope"), null);
  assert.equal(parseBotModelRef("/model"), null);
  assert.equal(parseBotModelRef("provider/"), null);
  assert.equal(parseBotModelRef("prov ider/model"), null);
});

// --- Anlegen -------------------------------------------------------------------

test("creating accepts name and purpose, trims, and leaves optional fields null", () => {
  const result = validateBotCreate({ name: "  Büro  ", purpose: "  Hält den Laden in Ordnung  " });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {
    name: "Büro",
    purpose: "Hält den Laden in Ordnung",
    workspace: null,
    model: null,
  });
});

test("creating rejects each boundary with its field", () => {
  const tooLongName = validateBotCreate({ name: "x".repeat(MAX_BOT_NAME_LENGTH + 1), purpose: "p" });
  assert.deepEqual(tooLongName, { ok: false, field: "name", reason: `The name must be at most ${MAX_BOT_NAME_LENGTH} characters` });

  const emptyName = validateBotCreate({ name: "   ", purpose: "p" });
  assert.equal(emptyName.ok, false);
  assert.equal(emptyName.field, "name");

  const emptyPurpose = validateBotCreate({ name: "n", purpose: "" });
  assert.equal(emptyPurpose.ok, false);
  assert.equal(emptyPurpose.field, "purpose");

  const longSoul = validateBotCreate({ name: "n", purpose: "p", soul: "s".repeat(8001) });
  assert.equal(longSoul.ok, false);
  assert.equal(longSoul.field, "soul");

  const relativeWorkspace = validateBotCreate({ name: "n", purpose: "p", workspace: "relative/path" });
  assert.equal(relativeWorkspace.ok, false);
  assert.equal(relativeWorkspace.field, "workspace");

  const badModel = validateBotCreate({ name: "n", purpose: "p", model: "model-ohne-provider" });
  assert.equal(badModel.ok, false);
  assert.equal(badModel.field, "model");

  const notAnObject = validateBotCreate("nope");
  assert.equal(notAnObject.ok, false);
  assert.equal(notAnObject.field, "body");
});

// --- Aendern -------------------------------------------------------------------

test("a patch keeps absent fields absent and `null` clears workspace and model", () => {
  const cleared = validateBotPatch({ workspace: null, model: null });
  assert.deepEqual(cleared, { ok: true, value: { workspace: null, model: null } });

  const renamed = validateBotPatch({ name: "Neu" });
  assert.deepEqual(renamed, { ok: true, value: { name: "Neu" } });

  const empty = validateBotPatch({});
  assert.deepEqual(empty, { ok: true, value: {} });

  const badSoul = validateBotPatch({ soul: "" });
  assert.equal(badSoul.ok, false);
  assert.equal(badSoul.field, "soul");
});

// --- Datei-Zeilen --------------------------------------------------------------

function record(overrides = {}) {
  return {
    id: "bot-1",
    name: "Büro",
    slug: "buero",
    purpose: "Hält den Laden in Ordnung",
    workspace: "/home/alice/projekt",
    model: "buds-gateway/qwen3.8-27b",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

test("a valid record survives normalization unchanged", () => {
  assert.deepEqual(normalizeBotRecord(record()), record());
});

test("a record without a timestamp is discarded, not stamped with now", () => {
  const { createdAt, ...withoutCreated } = record();
  assert.equal(createdAt, "2026-01-01T00:00:00.000Z");
  assert.equal(normalizeBotRecord(withoutCreated), null);
  assert.equal(normalizeBotRecord(record({ updatedAt: "gestern" })), null);
});

test("a record whose slug or fields are unusable is discarded instead of repaired", () => {
  assert.equal(normalizeBotRecord(record({ slug: "Büro" })), null);
  assert.equal(normalizeBotRecord(record({ slug: "../outside" })), null);
  assert.equal(normalizeBotRecord(record({ name: "" })), null);
  assert.equal(normalizeBotRecord(record({ purpose: "x".repeat(201) })), null);
  assert.equal(normalizeBotRecord(record({ workspace: "relative" })), null);
  assert.equal(normalizeBotRecord(record({ model: "ohne-slash" })), null);
  assert.equal(normalizeBotRecord(record({ id: "  " })), null);
  assert.equal(normalizeBotRecord([]), null);
});

test("absent workspace and model read as null without inventing a value", () => {
  const { workspace, model, ...withoutOptional } = record();
  assert.equal(workspace, "/home/alice/projekt");
  assert.equal(model, "buds-gateway/qwen3.8-27b");
  const normalized = normalizeBotRecord(withoutOptional);
  assert.equal(normalized.workspace, null);
  assert.equal(normalized.model, null);
});

test("a name is taken case-insensitively unless it is the same bot", () => {
  const bots = [record(), record({ id: "bot-2", name: "Werkstatt", slug: "werkstatt" })];
  assert.equal(botNameTaken(bots, "BÜRO"), true);
  assert.equal(botNameTaken(bots, "  büro "), true);
  assert.equal(botNameTaken(bots, "Werkstatt"), true);
  assert.equal(botNameTaken(bots, "Buero"), false);
  assert.equal(botNameTaken(bots, "Büro", "bot-1"), false);
});
