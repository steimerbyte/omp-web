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
 * sieht es. Die Werte selbst sind der Vertrag: 12 px für Bedienelemente,
 * 16 px für Panels, 120 ms für Hover und Zustandswechsel (Noctalia Shell).
 *
 * Die Ausnahmen, die die Tokens bewusst NICHT abdecken, bleiben Zahlen in den
 * Komponenten und werden hier nie gelesen — deshalb koennen sie nicht als
 * Fehlschlag auftauchen: 44-px-Touch-Ziele, 1 fuer Haarlinien, 50 % fuer
 * runde Punkte, 20 px oben fuer Bottom-Sheets und 999 fuer Pillen.
 */
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

/** Der erste Theme-Block endet dort, wo `html.dark` beginnt. */
const split = css.indexOf("html.dark {");
assert.ok(split > 0, "app/globals.css hat keinen `html.dark {`-Block");
const THEMES = { light: css.slice(0, split), dark: css.slice(split) };

const TOKENS = {
  "--radius-control": { unit: "px", value: 12 },
  "--radius-panel": { unit: "px", value: 16 },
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
  "--duration-sidebar-exit": "140ms",
  "--ease-instrument": "cubic-bezier(0.16, 1, 0.3, 1)",
};

// Theme-dependent mark and plate tokens (Noctalia: plate is the accent fill).
const THEME_TOKENS = {
  light: {
    "--mark-ink": "#CDC6B4",
    "--mark-cross": "var(--mark-ink)",
    "--mark-tick": "var(--mark-ink)",
    "--plate": "var(--accent)",
    "--plate-ink": "var(--accent-fg)",
    "--plate-hover": "var(--accent-hover)",
  },
  dark: {
    "--mark-ink": "#4B4739",
    "--mark-cross": "var(--mark-ink)",
    "--mark-tick": "var(--mark-ink)",
    "--plate": "var(--accent)",
    "--plate-ink": "var(--accent-fg)",
    "--plate-hover": "var(--accent-hover)",
  },
};

// Core Noctalia values, mirrored by lib/omp-theme.ts's APP_THEMES.
const NOCTALIA_TOKENS = {
  light: {
    "--bg": "#FFF9EE",
    "--bg-panel": "#F4EDDF",
    "--bg-hover": "#EEE7DA",
    "--bg-selected": "#E9E2D4",
    "--border": "#D9D2C1",
    "--border-strong": "#CDC6B4",
    "--text": "#1E1B13",
    "--text-muted": "#4B4739",
    "--text-dim": "#625C4C",
    "--accent": "#6E5D0E",
    "--accent-fg": "#FFFFFF",
    "--accent-hover": "#544600",
    "--accent-text": "#544600",
    "--accent-soft": "#FAE287",
    "--on-error": "#FFFFFF",
    "--focus": "#544600",
    "--focus-soft": "#FAE287",
  },
  dark: {
    "--bg": "#16130B",
    "--bg-panel": "#221F17",
    "--bg-hover": "#2D2A21",
    "--bg-selected": "#38352B",
    "--border": "#433F32",
    "--border-strong": "#4B4739",
    "--text": "#E9E2D4",
    "--text-muted": "#CDC6B4",
    "--text-dim": "#A8A290",
    "--accent": "#DCC66E",
    "--accent-fg": "#3A3000",
    "--accent-hover": "#F4D657",
    "--accent-text": "#DCC66E",
    "--accent-soft": "#544600",
    "--on-error": "#690005",
    "--focus": "#F4D657",
    "--focus-soft": "#3B330C",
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
  // Noctalia: controls are 12 px, panels 16 px; the roles stay distinct.
  assert.notEqual(
    read(THEMES.light, "--radius-panel"),
    read(THEMES.light, "--radius-control"),
    "Noctalia verlangt 12 px Control und 16 px Panel",
  );
});

test("Noctalia-Farben, Fokus und Typografie stehen in beiden Theme-Bloecken", () => {
  for (const [theme, tokens] of Object.entries(NOCTALIA_TOKENS)) {
    for (const [name, value] of Object.entries(tokens)) {
      assert.equal(read(THEMES[theme], name), value, `${theme}: ${name} hat einen anderen Wert`);
    }
  }
  const stack = '"Inter", "Adwaita Sans", "Noto Sans", system-ui, sans-serif';
  assert.equal([...css.matchAll(/--font-serif\s*:/g)].length, 0, "--font-serif darf nicht mehr deklariert sein");
  assert.doesNotMatch(css, /P052|Stack Sans Notch/, "alte Serif-/Display-Schriften sind entfernt");
  for (const name of ["--font-body", "--font-display"]) {
    const matches = [...css.matchAll(new RegExp(`${name}\\s*:\\s*([^;]+);`, "g"))];
    assert.equal(matches.length, 1, `${name} muss genau einmal deklariert sein`);
    assert.equal(matches[0][1].trim(), stack, `${name} nutzt den Inter-Stack`);
  }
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
