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

  // Noctalia's dark hover lifts the accent; the label stays readable on both.
  assert.match(variables["--accent-hover"], HEX);
  assert.notEqual(variables["--accent-hover"], variables["--accent"]);
  assert.ok(luminance(variables["--accent-hover"]) > luminance(variables["--accent"]));
  assert.ok(contrast(variables["--accent-fg"], variables["--accent"]) >= 4.5);
  assert.ok(contrast(variables["--accent-fg"], variables["--accent-hover"]) >= 4.5);

  const light = await getWebThemePalette("light");
  assert.ok(luminance(light.variables["--accent-hover"]) < luminance(light.variables["--accent"]));
  assert.ok(contrast(light.variables["--accent-fg"], light.variables["--accent"]) >= 4.5);
  assert.ok(contrast(light.variables["--accent-fg"], light.variables["--accent-hover"]) >= 4.5);
});

test("the default dark and light palettes clear AA on every surface", async () => {
  const surfaces = ["--bg", "--bg-panel", "--bg-selected", "--bg-hover", "--user-bg", "--tool-bg", "--bg-subtle"];
  const texts = ["--text", "--text-muted", "--text-dim"];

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

    const accentFg = variables["--accent-fg"];
    assert.match(accentFg, HEX, `${name}: --accent-fg`);
    const accentRatio = contrast(variables["--accent"], accentFg);
    assert.ok(
      accentRatio >= 4.5,
      `${name}: --accent (${variables["--accent"]}) under --accent-fg (${accentFg}) is ${accentRatio.toFixed(2)}:1, needs 4.5:1`,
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

  // All four Noctalia app names carry the same complete token set.
  const keys = Object.keys((await getWebThemePalette("titanium")).variables).sort();
  for (const name of ["titanium", "light", "noctalia", "noctalia-light"]) {
    const palette = await getWebThemePalette(name);
    assert.equal(palette.name, name);
    assert.deepEqual(Object.keys(palette.variables).sort(), keys, name);
    for (const [key, value] of Object.entries(palette.variables)) {
      assert.equal(typeof value, "string", `${name} ${key}`);
      assert.ok(value.length > 0, `${name} ${key} is empty`);
    }
  }

  // Themes still served by the omp fallback mapper (the built-in `dark` stub
  // and a light theme) exercise `firstColor`'s transparent/fallback chain.
  const fallbackKeys = Object.keys((await getWebThemePalette("dark")).variables).sort();
  for (const name of ["dark", "alabaster"]) {
    const palette = await getWebThemePalette(name);
    assert.equal(palette.name, name);
    assert.deepEqual(Object.keys(palette.variables).sort(), fallbackKeys, name);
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
  assert.equal(config.palettes.dark.variables["--bg"], "#16130B");
  assert.equal(config.palettes.light.variables["--bg"], "#FFF9EE");
  assert.notDeepEqual(config.palettes.dark.variables, config.palettes.light.variables);
});

test("the app palettes are advertised and match app/globals.css", async () => {
  const themes = await getAvailableWebThemes();
  const byName = new Map(themes.map((theme) => [theme.name, theme.colorScheme]));
  assert.equal(byName.get("titanium"), "dark");
  assert.equal(byName.get("light"), "light");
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

  for (const name of ["titanium", "light", "noctalia", "noctalia-light"]) {
    const palette = await getWebThemePalette(name);
    assert.ok(Object.keys(palette.variables).length > 30, `${name} is sparse`);
    for (const [key, value] of Object.entries(palette.variables)) {
      const matches = [...blocks[palette.colorScheme].matchAll(new RegExp(`(?<![-\\w])${key}\\s*:\\s*([^;]+);`, "g"))];
      assert.equal(matches.length, 1, `${key} must stand exactly once in the ${palette.colorScheme} block`);
      assert.equal(value, matches[0][1].trim(), `${name} ${key}`);
    }
  }
});

test("the pre-hydration bootstrap ignores stale and versionless theme caches", () => {
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const scriptMatch = /__html:\s*`([\s\S]*?)`/.exec(layout);
  assert.ok(scriptMatch, "the SSR bootstrap script is missing from app/layout.tsx");
  const hook = readFileSync(new URL("../hooks/useTheme.ts", import.meta.url), "utf8");
  assert.match(hook, /THEME_CONFIG_VERSION\s*=\s*4\s*;/, "useTheme must version its cache with 4");

  const runBootstrap = (storage) => {
    const props = new Map();
    const classes = new Map();
    const root = {
      dataset: {},
      classList: {
        toggle(name, force) {
          classes.set(name, Boolean(force));
        },
      },
      style: {
        backgroundColor: "",
        colorScheme: "",
        setProperty(name, value) {
          props.set(name, value);
        },
      },
    };
    const document = { documentElement: root };
    const localStorage = { getItem: (key) => (key in storage ? storage[key] : null) };
    new Function("document", "localStorage", scriptMatch[1])(document, localStorage);
    return { root, props, classes };
  };

  const legacy = runBootstrap({
    "omp-theme": "dark",
    "omp-theme-config": JSON.stringify({
      names: { dark: "titanium", light: "light" },
      palettes: {
        dark: { name: "titanium", colorScheme: "dark", variables: { "--bg": "#08090B" } },
        light: { name: "light", colorScheme: "light", variables: { "--bg": "#DCDDEA" } },
      },
    }),
  });
  assert.equal(legacy.root.dataset.ompThemeMode, "dark");
  assert.equal(legacy.classes.get("dark"), true);
  assert.equal(legacy.props.has("--bg"), false, "a versionless cache must not paint over Noctalia");
  assert.equal(legacy.root.style.backgroundColor, "#16130B");

  for (const staleVersion of [2, 3]) {
    const stale = runBootstrap({
      "omp-theme": "dark",
      "omp-theme-config": JSON.stringify({
        version: staleVersion,
        names: { dark: "titanium", light: "light" },
        palettes: {
          dark: { name: "titanium", colorScheme: "dark", variables: { "--bg": "#111111" } },
          light: { name: "light", colorScheme: "light", variables: { "--bg": "#ABCDEF" } },
        },
      }),
    });
    assert.equal(stale.root.dataset.ompThemeMode, "dark");
    assert.equal(stale.classes.get("dark"), true);
    assert.equal(stale.props.has("--bg"), false, `a stale version-${staleVersion} cache must not paint over Noctalia v4`);
    assert.equal(stale.root.style.backgroundColor, "#16130B");
  }

  const current = runBootstrap({
    "omp-theme": "light",
    "omp-theme-config": JSON.stringify({
      version: 4,
      names: { dark: "titanium", light: "light" },
      palettes: {
        dark: { name: "titanium", colorScheme: "dark", variables: { "--bg": "#111111" } },
        light: { name: "light", colorScheme: "light", variables: { "--bg": "#ABCDEF" } },
      },
    }),
  });
  assert.equal(current.root.dataset.ompThemeMode, "light");
  assert.equal(current.classes.get("dark"), false);
  assert.equal(current.props.get("--bg"), "#ABCDEF");
  assert.equal(current.root.dataset.ompThemeName, "light");
  assert.equal(current.root.style.backgroundColor, "#ABCDEF");
});

test("imported palettes derive every Noctalia role with readable inks", async () => {
  const imported = await getWebThemePalette("alabaster");
  assert.equal(imported.colorScheme, "light");
  const variables = imported.variables;

  const roles = Object.keys(variables).filter((key) => key.startsWith("--nt-"));
  assert.equal(roles.length, 29, "all Noctalia palette roles must exist");
  for (const role of roles) {
    assert.match(variables[role], HEX, `alabaster ${role}`);
  }

  // Derived roles follow the imported palette, not the Noctalia default.
  assert.equal(variables["--nt-primary"], variables["--accent"]);
  assert.equal(variables["--nt-surface"], variables["--bg"]);
  assert.equal(variables["--nt-surface-container"], variables["--bg-panel"]);
  assert.equal(variables["--nt-surface-container-highest"], variables["--bg-selected"]);
  assert.equal(variables["--nt-on-surface"], variables["--text"]);
  assert.equal(variables["--nt-error"], variables["--danger"]);
  assert.equal(variables["--nt-hover"], variables["--bg-selected"]);

  // Every derived ink clears AA on its derived fill.
  const pairs = [
    ["--nt-on-primary", "--nt-primary"],
    ["--nt-on-primary-container", "--nt-primary-container"],
    ["--nt-on-secondary", "--nt-secondary"],
    ["--nt-on-secondary-container", "--nt-secondary-container"],
    ["--nt-on-tertiary", "--nt-tertiary"],
    ["--nt-on-tertiary-container", "--nt-tertiary-container"],
    ["--nt-on-error", "--nt-error"],
    ["--nt-on-error-container", "--nt-error-container"],
    ["--nt-on-surface", "--nt-surface"],
    ["--nt-on-surface-variant", "--nt-surface-container"],
    ["--nt-on-hover", "--nt-hover"],
  ];
  for (const [foreground, background] of pairs) {
    const ratio = contrast(variables[foreground], variables[background]);
    assert.ok(
      ratio >= 4.5,
      `alabaster ${foreground} on ${background} is ${ratio.toFixed(2)}:1, needs 4.5:1`,
    );
  }
});
