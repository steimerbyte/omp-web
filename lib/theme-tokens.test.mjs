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
 * 12 px für Panels, 100 ms für Hover und Zustandswechsel (Noctalia Shell).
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
  "--radius-control": { unit: "px", value: 6 },
  "--radius-panel": { unit: "px", value: 12 },
  "--duration-hover": { unit: "ms", value: 100 },
};

// Root-only shell tokens: theme-independent and therefore only in :root.
const ROOT_TOKENS = {
  "--rail-w": "72px",
  "--sidebar-plate-h": "32px",
  "--mobile-topbar-height": "89px",
  "--sidebar-scrim": "var(--scrim)",
  "--sidebar-popover-shadow": "var(--shadow-2)",
  "--nt-popup-shadow": "0 2px 12px rgba(0, 0, 0, 0.55)",
  "--nt-radius-sm": "3px",
  "--nt-radius-md": "6px",
  "--nt-radius-lg": "9px",
  "--nt-radius-xl": "12px",
  "--nt-duration-fast": "100ms",
  "--nt-duration-normal": "200ms",
  "--nt-duration-slow": "400ms",
  "--nt-ease-out-cubic": "cubic-bezier(0.333333, 1, 0.666667, 1)",
  "--control-sm": "32px",
  "--control-height": "38px",
  "--control-lg": "44px",
  "--font-button": '"Adwaita Sans", "Inter", "Noto Sans", system-ui, sans-serif',
  "--duration-sidebar-hover": "100ms",
  "--duration-sidebar-enter": "220ms",
  "--duration-sidebar-exit": "140ms",
  "--ease-standard": "cubic-bezier(0.333333, 1, 0.666667, 1)",
  "--ease-instrument": "cubic-bezier(0.333333, 1, 0.666667, 1)",
};

// Theme-dependent mark and plate tokens (Noctalia: plate is Primary + hover).
const THEME_TOKENS = {
  light: {
    "--mark-ink": "#CDC6B4",
    "--mark-cross": "var(--mark-ink)",
    "--mark-tick": "var(--mark-ink)",
    "--plate": "var(--nt-primary)",
    "--plate-ink": "var(--nt-on-primary)",
    "--plate-hover": "var(--nt-hover)",
  },
  dark: {
    "--mark-ink": "#4B4739",
    "--mark-cross": "var(--mark-ink)",
    "--mark-tick": "var(--mark-ink)",
    "--plate": "var(--nt-primary)",
    "--plate-ink": "var(--nt-on-primary)",
    "--plate-hover": "var(--nt-hover)",
  },
};

// Core Noctalia values, mirrored by lib/omp-theme.ts's APP_THEMES.
const NOCTALIA_TOKENS = {
  light: {
    // Noctalia palette roles (lib/ui/palette.h).
    "--nt-primary": "#6E5D0E",
    "--nt-on-primary": "#FFFFFF",
    "--nt-primary-container": "#FAE287",
    "--nt-on-primary-container": "#544600",
    "--nt-secondary": "#675E40",
    "--nt-on-secondary": "#FFFFFF",
    "--nt-secondary-container": "#EFE2BC",
    "--nt-on-secondary-container": "#4E462A",
    "--nt-tertiary": "#44664E",
    "--nt-on-tertiary": "#FFFFFF",
    "--nt-tertiary-container": "#C5ECCD",
    "--nt-on-tertiary-container": "#2C4E37",
    "--nt-error": "#BA1A1A",
    "--nt-on-error": "#FFFFFF",
    "--nt-error-container": "#FFDAD6",
    "--nt-on-error-container": "#93000A",
    "--nt-surface": "#FFF9EE",
    "--nt-on-surface": "#1E1B13",
    "--nt-on-surface-variant": "#4B4739",
    "--nt-surface-container-low": "#FAF3E5",
    "--nt-surface-container": "#F4EDDF",
    "--nt-surface-container-high": "#EEE7DA",
    "--nt-surface-container-highest": "#E9E2D4",
    "--nt-outline-variant": "#CDC6B4",
    "--nt-outline": "#7C7767",
    "--nt-shadow": "#000000",
    "--nt-scrim": "#000000",
    "--nt-hover": "#C5ECCD",
    "--nt-on-hover": "#2C4E37",
    // Legacy aliases.
    "--bg": "#FFF9EE",
    "--bg-panel": "#F4EDDF",
    "--bg-hover": "#EEE7DA",
    "--bg-selected": "#E9E2D4",
    "--border": "#CDC6B4",
    "--border-strong": "#7C7767",
    "--text": "#1E1B13",
    "--text-muted": "#4B4739",
    "--text-dim": "#625C4C",
    "--accent": "#6E5D0E",
    "--accent-fg": "#FFFFFF",
    "--accent-hover": "#544600",
    "--accent-text": "#544600",
    "--accent-soft": "#FAE287",
    "--on-error": "#FFFFFF",
    "--focus": "#675E40",
    "--focus-soft": "#EFE2BC",
  },
  dark: {
    // Noctalia palette roles (lib/ui/palette.h).
    "--nt-primary": "#DCC66E",
    "--nt-on-primary": "#3A3000",
    "--nt-primary-container": "#544600",
    "--nt-on-primary-container": "#FAE287",
    "--nt-secondary": "#D2C6A1",
    "--nt-on-secondary": "#373016",
    "--nt-secondary-container": "#4E462A",
    "--nt-on-secondary-container": "#EFE2BC",
    "--nt-tertiary": "#AAD0B2",
    "--nt-on-tertiary": "#153722",
    "--nt-tertiary-container": "#2C4E37",
    "--nt-on-tertiary-container": "#C5ECCD",
    "--nt-error": "#FFB4AB",
    "--nt-on-error": "#690005",
    "--nt-error-container": "#93000A",
    "--nt-on-error-container": "#FFDAD6",
    "--nt-surface": "#16130B",
    "--nt-on-surface": "#E9E2D4",
    "--nt-on-surface-variant": "#CDC6B4",
    "--nt-surface-container-low": "#1E1B13",
    "--nt-surface-container": "#221F17",
    "--nt-surface-container-high": "#2D2A21",
    "--nt-surface-container-highest": "#38352B",
    "--nt-outline-variant": "#4B4739",
    "--nt-outline": "#969080",
    "--nt-shadow": "#000000",
    "--nt-scrim": "#000000",
    "--nt-hover": "#2C4E37",
    "--nt-on-hover": "#C5ECCD",
    // Legacy aliases.
    "--bg": "#16130B",
    "--bg-panel": "#221F17",
    "--bg-hover": "#2D2A21",
    "--bg-selected": "#38352B",
    "--border": "#4B4739",
    "--border-strong": "#969080",
    "--text": "#E9E2D4",
    "--text-muted": "#CDC6B4",
    "--text-dim": "#A8A290",
    "--accent": "#DCC66E",
    "--accent-fg": "#3A3000",
    "--accent-hover": "#F4D657",
    "--accent-text": "#FAE287",
    "--accent-soft": "#544600",
    "--on-error": "#690005",
    "--focus": "#D2C6A1",
    "--focus-soft": "#4E462A",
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
  // Noctalia: controls are 6 px (radiusMd), panels 12 px (radiusXl).
  assert.notEqual(
    read(THEMES.light, "--radius-panel"),
    read(THEMES.light, "--radius-control"),
    "Noctalia verlangt 6 px Control und 12 px Panel",
  );
});

test("Tailwind-Radien kommen aus den Noctalia-px-Tokens statt aus rem-Faktoren", () => {
  assert.match(css, /:root\s*\{[^}]*--radius:\s*var\(--nt-radius-md\);/);
  const themeInline = css.slice(css.indexOf("@theme inline"), css.indexOf("}", css.indexOf("@theme inline")));
  for (const [utility, token] of [
    ["--radius-sm", "--nt-radius-sm"],
    ["--radius-md", "--nt-radius-md"],
    ["--radius-lg", "--nt-radius-lg"],
    ["--radius-xl", "--nt-radius-xl"],
    ["--radius-2xl", "--nt-radius-xl"],
    ["--radius-3xl", "--nt-radius-xl"],
    ["--radius-4xl", "--nt-radius-xl"],
  ]) {
    assert.match(themeInline, new RegExp(`${utility}:\\s*var\\(${token}\\);`), `${utility} muss auf ${token} zeigen`);
  }
});

test("--shadow-2 und --nt-popup-shadow tragen Noctalia surface_shadow in beiden Themes", () => {
  const shadow = "0 2px 12px rgba(0, 0, 0, 0.55)";
  assert.equal(read(THEMES.light, "--shadow-2"), shadow);
  assert.equal(read(THEMES.dark, "--shadow-2"), shadow);
  assert.equal(read(THEMES.light, "--nt-popup-shadow"), shadow);
  assert.equal([...THEMES.dark.matchAll(/--nt-popup-shadow\s*:/g)].length, 0);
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
  assert.doesNotMatch(css, /box-shadow:\s*0 0 0 4px var\(--focus-soft\)/, "kein Fokus-Halo mehr");
});

test("die Noctalia-Button- und Input-Klassen nutzen die Rollen, nicht die Legacy-Hover", () => {
  assert.match(css, /\.os-input\s*\{[^}]*min-height:\s*38px[^}]*var\(--nt-surface-container\)/);
  assert.match(css, /\.os-input:focus,[\s\S]*?var\(--nt-secondary\)/);
  assert.doesNotMatch(css, /\.os-btn[^{]*\{[^}]*var\(--accent-hover\)/, "Buttons nutzen --nt-hover");
  assert.match(css, /\.os-btn-primary\s*\{[^}]*--btn-bg:\s*var\(--nt-primary\)/);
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
