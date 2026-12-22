import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Why this test computes instead of grepping.
 *
 * The colour literals that used to sit in the sidebar, the explorer, the file
 * window and the composer are gone, and their replacements are theme tokens.
 * Whether a token is readable is arithmetic, not a string: `--text-dim` was
 * `#949aa4` (2.8:1 on `--bg`) and became `#6b7280` (4.8:1). A grep for the old
 * hex would go green the moment someone hand-writes a *different* pale grey,
 * which is exactly the failure this file exists to catch. So the values are
 * parsed out of `app/globals.css` and measured against WCAG 2.x relative
 * luminance.
 *
 * The thresholds are the ones the audit names: 4.5:1 for text, 3:1 for
 * graphical objects. Noctalia Shell separates the interactive fill (`--accent`)
 * from the text-safe accent (`--accent-text`) and uses one gold focus ring;
 * every pair below clears its floor in both modes.
 */

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

/**
 * Declarations of the block a selector opens, brace-matched. The first match
 * wins: the palette is the first `:root` and the first `html.dark` in the file,
 * the later `:root` blocks map shadcn's names onto these values.
 */
function blockBody(selector) {
  const start = css.search(new RegExp(`^\\s*${selector}\\s*\\{`, "m"));
  assert.ok(start >= 0, `app/globals.css has no \`${selector} {\` block`);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`unbalanced braces in \`${selector} {\``);
}

function variables(selector) {
  const vars = new Map();
  for (const [, name, value] of blockBody(selector).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    vars.set(name, value.trim());
  }
  assert.ok(vars.has("--text-dim"), `no --text-dim in \`${selector} {\``);
  return vars;
}

const THEMES = {
  light: variables(":root"),
  dark: variables("html\\.dark"),
};

function channel(byte) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  assert.ok(match, `not an opaque hex colour: ${hex}`);
  const n = Number.parseInt(match[1], 16);
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 0xff) + 0.0722 * channel(n & 0xff);
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** 10 % accent over the panel, the way color-mix() composites it (sRGB, round). */
function mixHex(foreground, background, amount) {
  const fg = /^#([0-9a-f]{6})$/i.exec(foreground);
  const bg = /^#([0-9a-f]{6})$/i.exec(background);
  assert.ok(fg && bg, `not opaque hex colours: ${foreground} / ${background}`);
  const channels = [16, 8, 0].map((shift) => {
    const a = Number.parseInt(fg[1], 16) >> shift & 0xff;
    const b = Number.parseInt(bg[1], 16) >> shift & 0xff;
    return Math.round(a * amount + b * (1 - amount)).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

const TEXT = 4.5;
const SYMBOL = 3;

/** [foreground, background, floor] — every pair is used in the four surfaces. */
const PAIRS = [
  // Text at 11–13 px.
  ["--text-dim", "--bg", TEXT],
  ["--text-dim", "--bg-panel", TEXT],
  ["--text-muted", "--bg", TEXT],
  // A30: meta text in the sidebar/palette sits on panel, hover and selected rows.
  ["--text-muted", "--bg-panel", TEXT],
  ["--text-muted", "--bg-hover", TEXT],
  ["--text-muted", "--bg-selected", TEXT],
  ["--text-muted", "--bg-subtle", TEXT],
  ["--danger", "--bg", TEXT], // error lines in the sidebar/explorer/composer
  // A29: danger stays the icon/edge colour on panel and hover (graphical floor).
  ["--danger", "--bg-panel", SYMBOL],
  ["--danger", "--bg-hover", SYMBOL],
  ["--danger-text", "--bg", TEXT],
  ["--danger-text", "--bg-panel", TEXT],
  ["--bg", "--danger", TEXT], // the delete-confirm label on the red fill
  ["--on-error", "--danger", TEXT], // explicit on-error ink on the error fill
  ["--on-error", "--chip-red-bar", TEXT],
  ["--text-dim", "--bg-selected", TEXT],
  // The tree's git status letters, 11 px on the panel.
  ["--git-modified", "--bg-panel", TEXT],
  ["--git-added", "--bg-panel", TEXT],
  ["--git-deleted", "--bg-panel", TEXT],
  ["--git-renamed", "--bg-panel", TEXT],
  // Text-safe accent roles: links, active labels, heading/code roles.
  ["--accent-text", "--bg", TEXT],
  ["--accent-text", "--bg-panel", TEXT],
  ["--accent-text", "--bg-hover", TEXT],
  ["--accent-text", "--bg-selected", TEXT],
  ["--accent-text", "--accent-soft", TEXT],
  ["--omp-md-heading", "--bg-panel", TEXT],
  ["--omp-md-link", "--bg", TEXT],
  ["--omp-md-code", "--bg-panel", TEXT],
  // Graphical objects: icon strokes, dots, the selected-row edge, focus ring.
  ["--success", "--bg", TEXT],
  ["--success", "--bg-panel", TEXT],
  ["--accent", "--bg", SYMBOL],
  ["--accent", "--bg-panel", SYMBOL],
  ["--accent-hover", "--bg", SYMBOL],
  ["--warning", "--bg", TEXT],
  ["--warning", "--bg-panel", TEXT],
  ["--violet", "--bg-panel", TEXT],
  ["--focus", "--bg", SYMBOL],
  ["--focus", "--bg-panel", SYMBOL],
  ["--focus", "--focus-soft", SYMBOL],
  ["--bg", "--accent", TEXT],
  // Text on the accent fill: Noctalia's `--accent-fg`, including hover.
  ["--accent-fg", "--accent", TEXT],
  ["--accent-fg", "--accent-hover", TEXT],
  // Chip ink on its own fill.
  ["--chip-accent-ink", "--chip-accent-bg", TEXT],
  ["--chip-sage-ink", "--chip-sage-bg", TEXT],
  ["--chip-amber-ink", "--chip-amber-bg", TEXT],
  ["--chip-indigo-ink", "--chip-indigo-bg", TEXT],
  ["--chip-red-ink", "--chip-red-bg", TEXT],
];

test("the contrast helper matches the WCAG reference pairs", () => {
  assert.equal(Math.round(contrast("#ffffff", "#000000") * 100) / 100, 21);
  // WCAG 2.x's own worked example: #777777 on white is 4.48:1.
  assert.equal(Math.round(contrast("#777777", "#ffffff") * 100) / 100, 4.48);
});

/** Noctalia Shell palette roles: every ink on its fill, plus focus rings. */
const NOCTALIA_ROLE_PAIRS = [
  ["--nt-on-primary", "--nt-primary", TEXT],
  ["--nt-on-primary-container", "--nt-primary-container", TEXT],
  ["--nt-on-secondary", "--nt-secondary", TEXT],
  ["--nt-on-secondary-container", "--nt-secondary-container", TEXT],
  ["--nt-on-tertiary", "--nt-tertiary", TEXT],
  ["--nt-on-tertiary-container", "--nt-tertiary-container", TEXT],
  ["--nt-on-error", "--nt-error", TEXT],
  ["--nt-on-error-container", "--nt-error-container", TEXT],
  ["--nt-on-surface", "--nt-surface", TEXT],
  ["--nt-on-surface", "--nt-surface-container", TEXT],
  ["--nt-on-surface", "--nt-surface-container-high", TEXT],
  ["--nt-on-surface", "--nt-surface-container-highest", TEXT],
  ["--nt-on-surface-variant", "--nt-surface", TEXT],
  ["--nt-on-surface-variant", "--nt-surface-container", TEXT],
  ["--nt-on-surface-variant", "--nt-surface-container-high", TEXT],
  ["--nt-on-surface-variant", "--nt-surface-container-highest", TEXT],
  ["--nt-on-hover", "--nt-hover", TEXT],
  ["--nt-primary", "--nt-surface", TEXT],
  ["--nt-primary", "--nt-surface-container", TEXT],
  ["--nt-error", "--nt-surface", TEXT],
  ["--nt-error", "--nt-surface-container", TEXT],
  ["--nt-secondary", "--nt-surface", SYMBOL],
  ["--nt-secondary", "--nt-surface-container", SYMBOL],
  ["--nt-secondary", "--nt-surface-container-highest", SYMBOL],
];

for (const [theme, vars] of Object.entries(THEMES)) {
  test(`${theme}: text and icon pairs keep their contrast floor`, () => {
    for (const [fg, bg, floor] of PAIRS) {
      const fgValue = vars.get(fg);
      const bgValue = vars.get(bg);
      assert.ok(fgValue && bgValue, `${theme}: ${fg} or ${bg} is not defined`);
      const ratio = contrast(fgValue, bgValue);
      assert.ok(
        ratio >= floor,
        `${theme}: ${fg} (${fgValue}) on ${bg} (${bgValue}) is ${ratio.toFixed(2)}:1, needs ${floor}:1`,
      );
    }
  });

  test(`${theme}: Noctalia role inks and focus rings keep their contrast floor`, () => {
    for (const [fg, bg, floor] of NOCTALIA_ROLE_PAIRS) {
      const fgValue = vars.get(fg);
      const bgValue = vars.get(bg);
      assert.ok(fgValue && bgValue, `${theme}: ${fg} or ${bg} is not defined`);
      const ratio = contrast(fgValue, bgValue);
      assert.ok(
        ratio >= floor,
        `${theme}: ${fg} (${fgValue}) on ${bg} (${bgValue}) is ${ratio.toFixed(2)}:1, needs ${floor}:1`,
      );
    }
  });

  test(`${theme}: A27 active rail label and icon keep their contrast floor`, () => {
    const mix = mixHex(vars.get("--accent"), vars.get("--bg-panel"), 0.1);
    // Noctalia: the active rail uses Primary/OnPrimary (checked in the role
    // pairs above); the 10% blend check stays as a safety net for legacy
    // surfaces, and the icon keeps --accent as its symbolic floor.
    const label = vars.get("--accent-text");
    const labelRatio = contrast(label, mix);
    assert.ok(
      labelRatio >= TEXT,
      `${theme}: active rail label ${label} on 10% accent mix ${mix} is ${labelRatio.toFixed(2)}:1, needs ${TEXT}:1`,
    );
    const iconRatio = contrast(vars.get("--accent"), mix);
    assert.ok(
      iconRatio >= SYMBOL,
      `${theme}: active rail icon ${vars.get("--accent")} on 10% accent mix ${mix} is ${iconRatio.toFixed(2)}:1, needs ${SYMBOL}:1`,
    );
  });
}
