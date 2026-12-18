import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Warum dieser Test das Stylesheet liest und keine Komponenten.
 *
 * Geometrie hat keinen Kontrast-Test: ein Radius ist ueber seine Rolle richtig
 * oder falsch, nicht ueber eine Rechnung. Festhalten laesst sich aber, dass die
 * drei Tokens genau zweimal stehen — einmal je Theme-Block — und in beiden
 * denselben Wert tragen. Fehlt eine der beiden Deklarationen, faellt der Wert
 * still auf den Browser-Default (`border-radius: 0`) zurueck, und niemand
 * sieht es. Die Werte selbst sind der Vertrag: 6 px für Bedienelemente,
 * 12 px für Panels, 100 ms für Hover und Zustandswechsel (Noctalias
 * Radius- und Motion-Skala).
 *
 * Die Ausnahmen, die die Tokens bewusst NICHT abdecken, bleiben Zahlen in den
 * Komponenten und werden hier nie gelesen — deshalb koennen sie nicht als
 * Fehlschlag auftauchen: 4 fuer die 24/28-px-Zeilen von Baum und Dateiliste,
 * 1 fuer Haarlinien, 0 fuer buendige Kanten, 14 und 999 fuer Composer-Leiste
 * und Pillen.
 */
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

/** Der erste Theme-Block endet dort, wo `html.dark` beginnt. */
const split = css.indexOf("html.dark {");
assert.ok(split > 0, "app/globals.css hat keinen `html.dark {`-Block");
const THEMES = { light: css.slice(0, split), dark: css.slice(split) };

const TOKENS = {
  "--radius-control": { unit: "px", value: 0 },
  "--radius-panel": { unit: "px", value: 0 },
  "--duration-hover": { unit: "ms", value: 100 },
};

// Sidebar-Tokens der Richtung C: theme-unabhaengig und deshalb nur im Root.
const ROOT_TOKENS = {
  "--rail-w": "72px",
  "--sidebar-plate-h": "32px",
  "--sidebar-scrim": "color-mix(in srgb, #000 40%, transparent)",
  "--sidebar-popover-shadow": "0 12px 32px -12px #000c",
  "--duration-sidebar-hover": "200ms",
  "--duration-sidebar-enter": "300ms",
  "--duration-sidebar-exit": "150ms",
  "--ease-instrument": "cubic-bezier(0.16, 1, 0.3, 1)",
};

// Theme-abhaengige Marken- und Platten-Tokens (DESIGN 8.1, D14).
const THEME_TOKENS = {
  light: {
    "--mark-ink": "#6f6862",
    "--mark-cross": "var(--mark-ink)",
    "--mark-tick": "var(--mark-ink)",
    "--plate": "var(--text)",
    "--plate-ink": "var(--bg)",
    "--plate-hover": "color-mix(in srgb, var(--text) 88%, var(--bg))",
  },
  dark: {
    "--mark-ink": "#ffffff",
    "--mark-cross": "color-mix(in srgb, #fff 65%, transparent)",
    "--mark-tick": "color-mix(in srgb, #fff 50%, transparent)",
    "--plate": "#ffffff",
    "--plate-ink": "#08090b",
    "--plate-hover": "#e6e8ec",
  },
};

function read(half, name) {
  const matches = [...half.matchAll(new RegExp(`${name}\\s*:\\s*([^;]+);`, "g"))];
  assert.equal(matches.length, 1, `${name} muss genau einmal im Block stehen, steht ${matches.length}x`);
  return matches[0][1].trim();
}

for (const [theme, half] of Object.entries(THEMES)) {
  test(`${theme}: die drei Geometrie-Tokens stehen im Theme-Block`, () => {
    for (const [name, { unit, value }] of Object.entries(TOKENS)) {
      assert.equal(read(half, name), `${value}${unit}`, `${theme}: ${name} hat einen anderen Wert`);
    }
  });
}

test("beide Theme-Bloecke tragen dieselbe Geometrie", () => {
  for (const name of Object.keys(TOKENS)) {
    assert.equal(read(THEMES.light, name), read(THEMES.dark, name), `${name} driftet zwischen den Themes`);
  }
  // OpenScale: Radius 0 auf allen Bedienelementen und Panels. Die beiden
  // Tokens bleiben als Rollen erhalten (components referenzieren sie), tragen
  // aber bewusst denselben Wert 0.
  assert.equal(
    read(THEMES.light, "--radius-panel"),
    read(THEMES.light, "--radius-control"),
    "OpenScale verlangt Radius 0 auf Control und Panel",
  );
});

test("die Sidebar-Tokens stehen einmal im Root und werden nicht im Dark-Block wiederholt", () => {
  for (const [name, value] of Object.entries(ROOT_TOKENS)) {
    assert.equal(read(THEMES.light, name), value, `${name} hat einen anderen Wert`);
    const darkMatches = [...THEMES.dark.matchAll(new RegExp(`${name}\\s*:`, "g"))];
    assert.equal(darkMatches.length, 0, `${name} steht auch im dunklen Block`);
  }
});

test("die Marken- und Platten-Tokens tragen je Theme ihren Wert", () => {
  for (const [theme, tokens] of Object.entries(THEME_TOKENS)) {
    for (const [name, value] of Object.entries(tokens)) {
      assert.equal(read(THEMES[theme], name), value, `${theme}: ${name} hat einen anderen Wert`);
    }
  }
});

test("--sidebar-w ist keine Produktionsquelle", () => {
  assert.doesNotMatch(css, /--sidebar-w\s*:/, "--sidebar-w ist nur im Mock definiert");
});
