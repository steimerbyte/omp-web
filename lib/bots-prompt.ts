import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Was eine Bot-Sitzung zusaetzlich in den System-Prompt bekommt.
 *
 * Der Prompt wird **angehaengt**, nicht ersetzt: `applyResolvedSystemPromptInputs`
 * in `lib/rpc-manager.ts` bleibt die einzige Stelle, an der Prompts gesetzt
 * werden, und `SYSTEM.md`/`APPEND_SYSTEM.md` der Sitzung stehen weiterhin davor.
 *
 * Gelesen werden genau die zwei Dateien, die das Home ausmachen: `SOUL.md`
 * (Persoenlichkeit) und `MEMORY.md` (Gedaechtnis). Die Datei wird als Text
 * eingebettet statt in eine zweite Beschreibung uebersetzt — was der Nutzer
 * dort schreibt, ist der Prompt. Fehlende Dateien sind kein Fehler; ein leeres
 * Home ist ein gueltiger Zustand.
 */

/** Die Regel, die auch im Kopf von `MEMORY.md` steht. */
const MEMORY_RULES =
  "Keep durable facts in MEMORY.md: one fact per line, dated YYYY-MM-DD, no secrets. "
  + "Read it before you start and update it when something lasting changes.";

/** Der Inhalt einer Datei, `null` wenn sie fehlt; Lesefehler zaehlen wie "fehlt". */
function readOptional(path: string): string | null {
  try {
    return existsSync(path) ? readFileSync(path, "utf8").trim() : null;
  } catch {
    return null;
  }
}

/**
 * Der Anhang fuer eine Sitzung im Home `homePath`, oder `null`, wenn der Ordner
 * kein Bot-Home ist (er fehlt).
 *
 * Der Vertrag ist absichtlich schmal: nur das Home, keine Identitaet. Wer eine
 * Sitzung startet, hat den Bot schon ueber seinen `cwd` gefunden
 * (`botByHome`), und der Prompt braucht nicht mehr als die Dateien.
 */
export function botPromptAppend(homePath: string): string | null {
  if (!existsSync(homePath)) return null;
  const soul = readOptional(join(homePath, "SOUL.md"));
  const memory = readOptional(join(homePath, "MEMORY.md"));

  return [
    "# Bot home",
    "",
    `This conversation is your own; its home is ${homePath}. Keep the files you create for this bot there.`,
    "",
    MEMORY_RULES,
    "",
    "## SOUL.md",
    "",
    soul ?? "(missing — the personality file was removed)",
    "",
    "## MEMORY.md",
    "",
    memory ?? "(empty — nothing remembered yet)",
    "",
  ].join("\n");
}
