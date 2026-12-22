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
 * 12 px für Panels, 120 ms für Hover und Zustandswechsel (Atelier v2).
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
  "--radius-control": { unit: "px", value: 6 },
  "--radius-panel": { unit: "px", value: 12 },
  "--duration-hover": { unit: "ms", value: 120 },
};

// Root-only shell tokens: theme-independent and therefore only in :root.
const ROOT_TOKENS = {
  "--rail-w": "72px",
  "--sidebar-plate-h": "32px",
  "--mobile-topbar-height": "89px",
  "--sidebar-scrim": "var(--scrim)",
  "--sidebar-popover-shadow": "var(--shadow-2)",
  "--duration-sidebar-hover": "120ms",
  "--duration-sidebar-enter": "220ms",
  "--duration-sidebar-exit": "120ms",
  "--ease-instrument": "cubic-bezier(0.16, 1, 0.3, 1)",
};

// Theme-dependent mark and plate tokens (Atelier: plate is the accent fill).
const THEME_TOKENS = {
  light: {
    "--mark-ink": "#B3A590",
    "--mark-cross": "var(--mark-ink)",
    "--mark-tick": "var(--mark-ink)",
    "--plate": "var(--accent)",
    "--plate-ink": "var(--accent-fg)",
    "--plate-hover": "var(--accent-hover)",
  },
  dark: {
    "--mark-ink": "#574C40",
    "--mark-cross": "var(--mark-ink)",
    "--mark-tick": "var(--mark-ink)",
    "--plate": "var(--accent)",
    "--plate-ink": "var(--accent-fg)",
    "--plate-hover": "var(--accent-hover)",
  },
};

// Core Atelier values, mirrored by lib/omp-theme.ts's APP_THEMES.
const ATELIER_TOKENS = {
  light: {
    "--bg": "#FAF6EE",
    "--bg-panel": "#FFFDF8",
    "--bg-hover": "#F3EDE2",
    "--bg-selected": "#EAE2D4",
    "--border": "#D8CEBD",
    "--border-strong": "#B3A590",
    "--text": "#241F19",
    "--text-muted": "#6B5F51",
    "--text-dim": "#6B5F51",
    "--accent": "#9E421C",
    "--accent-fg": "#FFFDF8",
    "--accent-hover": "#853515",
    "--accent-text": "#8A3A17",
    "--accent-soft": "#F6E4D6",
    "--focus": "#1F5C8A",
    "--focus-soft": "#D9E6F0",
  },
  dark: {
    "--bg": "#1B1916",
    "--bg-panel": "#24211D",
    "--bg-hover": "#2C2722",
    "--bg-selected": "#36302A",
    "--border": "#3B342D",
    "--border-strong": "#574C40",
    "--text": "#EFE7DA",
    "--text-muted": "#AFA292",
    "--text-dim": "#AFA292",
    "--accent": "#E5966A",
    "--accent-fg": "#241F19",
    "--accent-hover": "#F0A778",
    "--accent-text": "#EFAE87",
    "--accent-soft": "#3D2A1E",
    "--focus": "#F2B78C",
    "--focus-soft": "#4A382A",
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
  // Atelier: controls are 6 px, panels 12 px; the roles stay distinct.
  assert.notEqual(
    read(THEMES.light, "--radius-panel"),
    read(THEMES.light, "--radius-control"),
    "Atelier verlangt 6 px Control und 12 px Panel",
  );
});

test("Atelier-Farben, Fokus und Serif stehen in beiden Theme-Bloecken", () => {
  for (const [theme, tokens] of Object.entries(ATELIER_TOKENS)) {
    for (const [name, value] of Object.entries(tokens)) {
      assert.equal(read(THEMES[theme], name), value, `${theme}: ${name} hat einen anderen Wert`);
    }
  }
  const serif = [...css.matchAll(/--font-serif\s*:\s*([^;]+);/g)];
  assert.equal(serif.length, 1, "--font-serif muss genau einmal deklariert sein");
  assert.equal(serif[0][1].trim(), '"P052", "Palatino Linotype", Palatino, "URW Palladio L", "Noto Serif", Georgia, serif');
  assert.match(css, /--font-display:\s*var\(--font-serif\);/);
});

test("der globale Fokusring und die Textauswahl lesen --focus und --accent", () => {
  assert.match(css, /@layer base\s*\{[\s\S]*?:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus\)/);
  assert.match(css, /@layer base\s*\{[\s\S]*?input:focus-visible[\s\S]*?outline-offset:\s*1px/);
  assert.match(css, /::selection\s*\{[^}]*background:\s*var\(--accent\)[^}]*color:\s*var\(--accent-fg\)/);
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
