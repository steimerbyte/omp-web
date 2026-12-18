import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Settings } from "@oh-my-pi/pi-coding-agent";
import { getAvailableWebThemes, getWebThemeConfig, getWebThemePalette } from "./omp-theme.ts";

/**
 * Die Palette ist die einzige Stelle, an der ein Theme in CSS-Variablen
 * uebersetzt wird. Pruefbar sind die Kontrastschwellen (6:1 fuer gedaempften,
 * 5:1 fuer dim-Text, AA 4.5:1 auf allen Flaechen der beiden Default-Paletten),
 * die Akzent-Hover-Mischung und die Uebereinstimmung der App-Paletten mit
 * app/globals.css.
 */

const HEX = /^#[0-9a-f]{6}$/i;

function luminance(hex) {
  const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a, b) {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

test("the titanium palette meets the documented contrast floors", async () => {
  const palette = await getWebThemePalette("titanium");

  assert.equal(palette.name, "titanium");
  assert.equal(palette.colorScheme, "dark");
  const variables = palette.variables;

  assert.equal(variables["--assistant-bg"], variables["--bg"]);
  assert.match(variables["--bg"], HEX);
  assert.match(variables["--bg-panel"], HEX);
  assert.match(variables["--text"], HEX);
  assert.match(variables["--text-muted"], HEX);
  assert.match(variables["--text-dim"], HEX);

  // The two documented floors, on both surfaces the text sits on.
  for (const surface of ["--bg", "--bg-panel"]) {
    assert.ok(
      contrast(variables["--text-muted"], variables[surface]) >= 6,
      `--text-muted on ${surface}: ${contrast(variables["--text-muted"], variables[surface]).toFixed(2)}`,
    );
    assert.ok(
      contrast(variables["--text-dim"], variables[surface]) >= 5,
      `--text-dim on ${surface}: ${contrast(variables["--text-dim"], variables[surface]).toFixed(2)}`,
    );
  }

  // `--accent-hover` is `accent` mixed 16% toward `text`: distinct from both,
  // and each channel stays inside the interval between them.
  assert.match(variables["--accent-hover"], HEX);
  assert.notEqual(variables["--accent-hover"], variables["--accent"]);
  for (const [offset, length] of [[1, 2], [3, 2], [5, 2]]) {
    const hover = Number.parseInt(variables["--accent-hover"].slice(offset, offset + length), 16);
    const accent = Number.parseInt(variables["--accent"].slice(offset, offset + length), 16);
    const text = Number.parseInt(variables["--text"].slice(offset, offset + length), 16);
    assert.ok(hover >= Math.min(accent, text) && hover <= Math.max(accent, text));
  }
});

test("the default dark and light palettes clear AA on every surface", async () => {
  const surfaces = ["--bg", "--bg-panel", "--bg-selected", "--bg-hover", "--user-bg", "--tool-bg", "--bg-subtle"];
  const texts = ["--text", "--text-muted", "--text-dim"];

  // --accent-fg is not carried by the palette; the stylesheet block for the
  // scheme supplies it when the palette is applied inline.
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const darkStart = css.indexOf("html.dark {");
  assert.ok(darkStart > 0, "app/globals.css has no `html.dark {` block");
  const accentFg = {
    light: /--accent-fg:\s*([^;]+);/.exec(css.slice(0, darkStart))?.[1].trim(),
    dark: /--accent-fg:\s*([^;]+);/.exec(css.slice(darkStart))?.[1].trim(),
  };

  for (const name of ["titanium", "light"]) {
    const palette = await getWebThemePalette(name);
    const variables = palette.variables;

    for (const surface of surfaces) {
      assert.match(variables[surface], HEX, `${name} ${surface}`);
      for (const text of texts) {
        const ratio = contrast(variables[text], variables[surface]);
        assert.ok(
          ratio >= 4.5,
          `${name}: ${text} (${variables[text]}) on ${surface} (${variables[surface]}) is ${ratio.toFixed(2)}:1, needs 4.5:1`,
        );
      }
    }

    const pairs = [
      ["--danger", "--bg"],
      ["--danger", "--bg-panel"],
      ["--danger", "--bg-subtle"],
      ["--warning", "--bg-panel"],
      ["--success", "--bg-panel"],
      ["--accent", "--bg"],
      ["--accent", "--bg-panel"],
      ["--accent", "--bg-subtle"],
      ["--omp-md-heading", "--bg-panel"],
      ["--omp-md-link", "--bg"],
      ["--omp-md-code", "--bg-panel"],
      ["--bg", "--danger"], // delete-confirm label on the danger fill
    ];
    for (const [foreground, background] of pairs) {
      const ratio = contrast(variables[foreground], variables[background]);
      assert.ok(
        ratio >= 4.5,
        `${name}: ${foreground} (${variables[foreground]}) on ${background} (${variables[background]}) is ${ratio.toFixed(2)}:1, needs 4.5:1`,
      );
    }

    const fallback = accentFg[palette.colorScheme];
    assert.match(fallback, HEX, `${name}: --accent-fg fallback`);
    const accentRatio = contrast(variables["--accent"], fallback);
    assert.ok(
      accentRatio >= 4.5,
      `${name}: --accent (${variables["--accent"]}) under --accent-fg (${fallback}) is ${accentRatio.toFixed(2)}:1, needs 4.5:1`,
    );
  }
});

test("a light theme reports its scheme and keeps the text fallback dark", async () => {
  const palette = await getWebThemePalette("alabaster");

  assert.equal(palette.colorScheme, "light");
  assert.match(palette.variables["--text"], HEX);
  // A light page background is brighter than the dark default; the fallback
  // must not leak into it.
  assert.ok(luminance(palette.variables["--bg"]) > luminance("#111318"));
});

test("every advertised theme renders a complete palette (including the fallbacks)", async () => {
  const themes = await getAvailableWebThemes();
  assert.ok(themes.length > 100, `expected the full theme set, saw ${themes.length}`);

  // Two known entries, one per scheme, pin the mapping direction.
  const byName = new Map(themes.map((theme) => [theme.name, theme.colorScheme]));
  assert.equal(byName.get("titanium"), "dark");
  assert.equal(byName.get("alabaster"), "light");

  const keys = Object.keys((await getWebThemePalette("titanium")).variables).sort();
  // Themes with sparse color records (the built-in `dark`/`light` stubs) are
  // the ones that exercise `firstColor`'s transparent/fallback chain. Only
  // built-ins: custom themes live in `~/.omp` and differ per machine.
  for (const name of ["dark", "light"]) {
    const palette = await getWebThemePalette(name);
    assert.equal(palette.name, name);
    assert.deepEqual(Object.keys(palette.variables).sort(), keys, name);
    for (const [key, value] of Object.entries(palette.variables)) {
      assert.equal(typeof value, "string", `${name} ${key}`);
      assert.ok(value.length > 0, `${name} ${key} is empty`);
    }
  }
});

test("the config names the dark/light pair and carries both palettes", async () => {
  const config = await getWebThemeConfig(Settings.isolated({}));

  assert.deepEqual(config.names, { dark: "titanium", light: "light" });
  assert.equal(config.palettes.dark.name, "titanium");
  assert.equal(config.palettes.light.name, "light");
  assert.equal(config.palettes.dark.colorScheme, "dark");
  assert.equal(config.palettes.light.colorScheme, "light");
  assert.notDeepEqual(config.palettes.dark.variables, config.palettes.light.variables);
});

test("the app palettes are advertised and match app/globals.css", async () => {
  const themes = await getAvailableWebThemes();
  const byName = new Map(themes.map((theme) => [theme.name, theme.colorScheme]));
  assert.equal(byName.get("noctalia"), "dark");
  assert.equal(byName.get("noctalia-light"), "light");

  // The app palettes exist twice: here for the picker and `/api/theme`, and in
  // the stylesheet for the login page, which paints before `/api/theme` is
  // asked. One test compares them, so a changed token cannot diverge silently.
  // Comments are stripped first: a prose mention such as `--bg:` inside a
  // comment after `html.dark {` otherwise counts as a second declaration.
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const darkStart = css.indexOf("html.dark {");
  assert.ok(darkStart > 0, "app/globals.css has no `html.dark {` block");
  const blocks = { light: css.slice(0, darkStart), dark: css.slice(darkStart) };

  for (const name of ["noctalia", "noctalia-light"]) {
    const palette = await getWebThemePalette(name);
    assert.ok(Object.keys(palette.variables).length > 15, `${name} is sparse`);
    for (const [key, value] of Object.entries(palette.variables)) {
      const matches = [...blocks[palette.colorScheme].matchAll(new RegExp(`(?<![-\\w])${key}\\s*:\\s*([^;]+);`, "g"))];
      assert.equal(matches.length, 1, `${key} must stand exactly once in the ${palette.colorScheme} block`);
      assert.equal(value, matches[0][1].trim(), `${name} ${key}`);
    }
  }
});
