import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { botPromptAppend } = await jiti.import("./bots-prompt.ts");

/**
 * Der Anhang einer Bot-Sitzung.
 *
 * Gelesen werden `SOUL.md` und `MEMORY.md` aus dem Home; der Test schreibt
 * beide direkt, damit er nicht vom Speicher abhaengt.
 */
const ROOT = mkdtempSync(join(tmpdir(), "omp-web-bots-prompt-"));

test.after(() => rmSync(ROOT, { recursive: true, force: true }));

function home(label) {
  const path = join(ROOT, label);
  mkdirSync(path, { recursive: true });
  return path;
}

test("the append carries SOUL.md, the workspace and the memory rules", () => {
  const path = home("voll");
  writeFileSync(join(path, "SOUL.md"), "# Büro\n\nHält den Laden in Ordnung.\n\nYou work in /home/alice/projekt; use absolute paths.\n");
  writeFileSync(join(path, "MEMORY.md"), "# Memory\n\n2026-01-02: der Laden ist offen.\n");

  const append = botPromptAppend(path);
  assert.match(append, /Hält den Laden in Ordnung\./);
  assert.match(append, /\/home\/alice\/projekt/);
  assert.match(append, /2026-01-02: der Laden ist offen\./);
  assert.match(append, /one fact per line, dated YYYY-MM-DD, no secrets/i);
  assert.match(append, new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("a missing home is not a bot home", () => {
  assert.equal(botPromptAppend(join(ROOT, "gibt-es-nicht")), null);
});

test("an empty home and empty files do not throw", () => {
  const path = home("leer");
  assert.equal(typeof botPromptAppend(path), "string");

  writeFileSync(join(path, "SOUL.md"), "");
  writeFileSync(join(path, "MEMORY.md"), "");
  assert.equal(typeof botPromptAppend(path), "string");
});

test("a missing MEMORY.md still yields the personality and the rules", () => {
  const path = home("nur-soul");
  writeFileSync(join(path, "SOUL.md"), "Sprich kurz.");
  const append = botPromptAppend(path);
  assert.match(append, /Sprich kurz\./);
  assert.match(append, /MEMORY\.md/);
  assert.equal(existsSync(join(path, "MEMORY.md")), false);
});
