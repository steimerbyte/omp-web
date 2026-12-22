import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Why a CSS-text test is admissible here, and what it is allowed to say.
 *
 * The defect is a layout defect, and jsdom computes no geometry — it cannot
 * reproduce a row that outgrew its box, so no mount-and-measure test exists for
 * it. What CAN be asserted in jsdom is the declaration that causes it. The repo
 * already reads stylesheets as text and asserts rules with `assert.match` in
 * five places (`SearchableSelect.placement.test.mjs`, `MobilePwaLayout.test.mjs`,
 * `SubagentPanel.test.mjs`, `motion/motion.test.mjs`, `login/login-motion.test.mjs`),
 * so this file follows that convention rather than inventing one.
 *
 * The line between an admissible test and a weak one is this: assert the
 * property the defect turns on, not a string. `.window` is `display: grid`
 * whose only row was left implicit, so the row sized itself to its CONTENT
 * (`auto`) while the box was bounded by `height`, and `overflow: hidden` cut
 * the difference away — 141px on a 390x844 phone (28 buttons below the window's
 * bottom edge, `elementFromPoint` returning the backdrop), 53px at 1440x900.
 *
 * The defect is not the absence of one exact declaration. It is that the row
 * was free to outgrow the box. So `assertBoundedRow` accepts ANY track list
 * that is pinned to the container and rejects every form that reproduces the
 * bug — including the near miss `minmax(auto, 1fr)`, which is `auto` with a
 * friendly-looking wrapper and behaves exactly like the implicit row.
 *
 * Measured 2026-10-21 on a production build, Chromium 1237, Models section open:
 *   before  grid-template-rows 967px   against clientHeight 826px  (390x844)
 *          grid-template-rows 910.5px against clientHeight 858px  (1440x900)
 *   after   826px and 858px, 0 buttons below the bottom edge, the window itself
 *          no longer scrolls, `.nav` measures 730 against 871 and scrolls.
 */

const css = readFileSync(new URL("./SettingsConfig.module.css", import.meta.url), "utf8");
const globals = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

/** The declarations of a block that a selector opens, brace-matched. */
function blockBody(source, selector) {
  const start = source.indexOf(selector);
  assert.notEqual(start, -1, `${selector} nicht gefunden`);
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) return source.slice(open + 1, i);
  }
  assert.fail(`${selector} ist nicht geschlossen`);
}

/** A hex colour of a custom property inside a block, as [r, g, b]. */
function colourOf(block, property) {
  const m = block.match(new RegExp(`${property}\\s*:\\s*#([0-9a-f]{6})\\s*;`, "i"));
  assert.ok(m, `${property} nicht gefunden`);
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The channel value of a linear sRGB colour, per WCAG 2.1. */
function channel(value) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** The relative luminance of a colour, per WCAG 2.1. */
function luminance([r, g, b]) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** The contrast ratio of two opaque colours, per WCAG 2.1. */
function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** The colour a text of `colour` at `alpha` leaves on a background. */
function composited(colour, background, alpha) {
  return colour.map((c, i) => c * alpha + background[i] * (1 - alpha));
}

/**
 * The body of one rule with comments removed, so a comment block can never
 * satisfy an assertion — the comment above documents the very defect under test
 * and mentions `grid-template-rows` and `minmax(0, 1fr)` in the same breath.
 */
function ruleBody(source, selector) {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = withoutComments.match(new RegExp(`(?:^|[},])\\s*${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(m, `${selector} nicht in SettingsConfig.module.css gefunden`);
  return m[1];
}

/** The declared value of one property inside a rule body, or undefined. */
function declaration(body, property) {
  const m = body.match(new RegExp(`(?:^|;)\\s*${property}\\s*:([^;]+)`));
  return m ? m[1].trim() : undefined;
}

/**
 * A row track is BOUNDED when the container's height decides its size. It is
 * UNBOUNDED — the defect — when the content decides it.
 *
 * Rejected, each of these a way to ship the original bug again:
 *   absent      the row is implicit, and implicit means `auto`
 *   `auto`      sized by content
 *   `967px`     a fixed length: taller content overflows it just the same
 *   `min-content` / `max-content`
 *   `minmax(auto, 1fr)`   `auto` as the minimum — the wrapper does not help
 *   `minmax(180px, 1fr)`  a floor above zero still lets it outgrow a short box
 *
 * Accepted: a fraction track, with a floor of zero or none.
 */
function assertBoundedRow(rowValue, context) {
  assert.notEqual(rowValue, undefined,
    `${context}: grid-template-rows fehlt. Ohne die Angabe ist die Zeile ` +
    `implizit, und eine implizite Zeile ist \`auto\` — sie misst sich am ` +
    `Inhalt und wächst über die per height begrenzte Box hinaus.`);
  const value = rowValue.replace(/\s+/g, "");

  assert.ok(!/^(auto|none)$/.test(value),
    `${context}: grid-template-rows: ${rowValue} lässt die Zeile vom Inhalt ` +
    `abhängen statt von der Box — das ist genau der Defekt.`);
  assert.ok(!/^\d/.test(value) && !/px|em|rem|vh|vw|%/.test(value),
    `${context}: grid-template-rows: ${rowValue} ist eine feste oder relative ` +
    `Länge. Eine feste Zeile läuft bei genug Inhalt genauso über wie eine ` +
    `auto-Zeile.`);
  assert.ok(!/min-content|max-content/.test(value),
    `${context}: grid-template-rows: ${rowValue} hängt von einem Intrinsikwert ab.`);

  // A `minmax()` floor is the sharpest edge: minmax(auto, 1fr) and
  // minmax(180px, 1fr) both keep the track free to outgrow a short box.
  const minmax = value.match(/^minmax\(([^,]+),(.+)\)$/);
  if (minmax) {
    const floor = minmax[1];
    assert.ok(/^0(px|%)?$|^0$/.test(floor),
      `${context}: grid-template-rows: ${rowValue} setzt eine Untergrenze von ` +
      `"${floor}". Nur eine Untergrenze von 0 verhindert, dass die Zeile ihre ` +
      `Box überragt; minmax(auto, 1fr) reproduziert den Defekt.`);
  }
  assert.match(value, /\dfr|\bfr\b/,
    `${context}: grid-template-rows: ${rowValue} enthält keine ` +
    `fraktionelle Spur, die sich am Rest der Box ausrichtet.`);
}

test("the settings window binds its grid row to the window height", () => {
  assert.match(ruleBody(css, ".window"), /display:\s*grid/,
    ".window muss ein Grid-Container sein — ohne grid entfällt die Zeile ganz.");

  // The rail is the settings panel's own layout, not the window shell's: the
  // accounts confirm dialog wears `.window` alone and must not inherit a
  // navigation column. Its text used to wrap into that 82 px track.
  const body = ruleBody(css, ".withRail");

  // The cause, and the only assertion that carries it.
  assertBoundedRow(declaration(body, "grid-template-rows"), ".withRail");

  // Two columns, the second taking the rest of the row and allowed to shrink.
  // Deliberately NOT the 238px: that width is design. If someone re-sizes the
  // sidebar, nothing here should fail.
  const columns = declaration(body, "grid-template-columns");
  assert.ok(columns, ".withRail braucht grid-template-columns.");
  const tracks = columns.split(/\s+(?![^(]*\))/);
  assert.equal(tracks.length, 2,
    `.window erwartet zwei Spalten, gefunden: ${tracks.length} (${columns})`);
  assert.match(tracks[1], /minmax\(\s*0\s*,\s*1fr\s*\)/,
    `die zweite Spalte muss minmax(0, 1fr) sein, damit sie unter ihre ` +
    `Inhaltsbreite schrumpfen kann; gefunden: ${tracks[1]}`);
});

test("the disabled nav labels are no dimmer than the panel's other disabled controls", () => {
  // The number the comment in the stylesheet names, pinned.
  assert.equal(
    declaration(ruleBody(css, ".navButton:disabled"), "opacity"),
    ".55",
    "die abgeschalteten Eintraege brauchen eine Deckkraft von .55 — bei .36 " +
    "sind genau ihre Beschriftungen das unlesbarste im Panel",
  );

  // The outcome, not a magic number: the contrast a disabled nav label reaches
  // against the panel background, compared with the contrast the faintest
  // other disabled control of the same panel reaches. The nav labels used to
  // be the dimmest thing in the panel — 0.36 where the switches and the reload
  // notice use 0.55 and the primary button 0.5 — and the composited colour
  // said so: 1.62:1 against 2.00:1 in the light theme, measured in Chromium
  // 152 on 2026-10-23. The floor comes from the panel's own rules, so it
  // moves with them instead of being a number I invented.
  const navOpacity = Number.parseFloat(
    declaration(ruleBody(css, ".navButton:disabled"), "opacity"),
  );
  const others = [...css.matchAll(/([^{}\s]+:disabled)\s*\{([^}]*)\}/g)]
    .filter(([, selector]) => selector !== ".navButton:disabled")
    .map(([, , body]) => Number.parseFloat(declaration(body, "opacity")))
    .filter((value) => Number.isFinite(value));
  assert.ok(others.length > 0,
    "das Panel braucht mindestens eine weitere deaktivierte Regel als Vergleich");
  const floor = Math.min(...others);

  for (const [name, block] of [
    ["hell", blockBody(globals, ":root {")],
    ["dunkel", blockBody(globals, "html.dark {")],
  ]) {
    const text = colourOf(block, "--text-muted");
    const background = colourOf(block, "--bg-panel");
    const reached = contrast(composited(text, background, navOpacity), background);
    const floorReached = contrast(composited(text, background, floor), background);
    assert.ok(
      reached >= floorReached,
      `im Thema ${name} erreicht die deaktivierte Beschriftung ${reached.toFixed(2)}:1, ` +
      `die blasseste andere deaktivierte Kontrolle des Panels aber ` +
      `${floorReached.toFixed(2)}:1 — die Beschriftungen der Navigation dürfen ` +
      `nicht das blasseste im Panel sein`,
    );
  }
});

test("the nav labels are drawn in a weight that reaches their own colour", () => {
  // Measured in Chromium 152 on 2026-10-23 on the rendered label "Themes" in
  // the running panel: the darkest pixel of the label against the panel
  // background, next to the colour the label asks for (--text-muted,
  // rgb(108,108,108)).
  //
  //   12 px / 500   rgb(141,141,141)   the label never reaches its own colour
  //   12 px / 600   rgb(108,108,108)   exactly --text-muted
  //
  // The stem of a monospace glyph is thinner than a pixel at weight 500: the
  // browser spreads it over two pixels and blends it into a lighter grey,
  // which is the hairline that made "Themes" read as "Themed". At weight 600
  // the stem is a full pixel wide, and the label is drawn in exactly the
  // colour it asks for.
  //
  // This is the repair of a defect: the element was drawn in a lighter
  // colour than its own colour declaration, and it was never cut off.
  const body = ruleBody(css, ".navButton");
  assert.equal(
    declaration(body, "font"),
    "600 12px/1 var(--font-mono)",
    "die Navigationsbeschriftung braucht Gewicht 600 — bei 500 wird sie in " +
    "einer helleren Farbe gezeichnet als der eigenen Farbangabe, und das " +
    "letzte Zeichen der Monospace-Schrift faellt zwischen den Haarlinien " +
    "zusammen, sodass das Wort wie ein anderes liest",
  );
});

test("the narrow-viewport override cannot widen the row again", () => {
  // The 760px block re-declares .window (width, height, columns, radius). It
  // does not set grid-template-rows at all today, so the bounded row from the
  // base rule carries over. The invariant is NOT "it must stay silent" — if a
  // future author repeats the rule explicitly and correctly, that is fine. The
  // invariant is: if it sets the row, the row it sets must be bounded.
  const start = css.indexOf("@media (max-width: 760px)");
  assert.notEqual(start, -1, "@media (max-width: 760px) fehlt");
  const block = css.slice(start);

  let mobileWindow = null;
  // `{` gehoert zu den Grenzen: `.window` kann die erste Regel im Block sein,
  // seit der Fix vor `bare`-Fenstern kein eigenes `.backdrop`-Padding mehr setzt.
  for (const m of block.matchAll(/(?:^|[{},])\s*\.withRail\s*\{([^}]*)\}/g)) {
    mobileWindow = m[1];  // last wins, as in CSS
  }
  assert.ok(mobileWindow, ".withRail wird im Mobile-Block nicht ueberschrieben");

  const row = declaration(mobileWindow, "grid-template-rows");
  if (row === undefined) {
    // Nothing set: the base rule's bounded row still applies. That is the
    // state we ship in, and it is correct.
    return;
  }
  assertBoundedRow(row, ".withRail @media (max-width: 760px)");
});
/**
 * The panel must leave 2.5 % per side, not touch the screen — and must keep
 * its 1180 px cap on a wide screen.
 *
 * A window on 100 % of an axis puts its controls against the edge of the
 * display. On the phone that edge belongs to the status bar, to the gesture
 * area and to the thumb; a button flush with it is not reliably hit. The
 * operator asked for a 5 % reduction per axis, i.e. what is left over on both
 * sides together — 2.5 % each.
 *
 * The cap is the other half of the requirement: the desktop window was
 * 1180 px and is not supposed to grow into 95 % of a 1440 px screen (that is
 * 1368 px — wider, not smaller). Shipping the rule as plain `width: 95%` is
 * the defect the second branch catches.
 *
 * One class, not two: `.window` is worn by the settings panel and by the
 * accounts confirm dialog, and both are meant to be the same size. The
 * `viewportInset` helper that kept the confirm out is gone — a leftover would
 * be dead code and a second source for the same number.
 *
 * `dvh` and not `vh`: the address bar of a mobile browser reduces the visible
 * height, and the panel has to be sized against what is actually visible.
 * Width stays in `%` and not `vw`, because `vw` counts the scrollbar.
 *
 * jsdom computes no geometry, so the declaration is pinned where it lives and
 * the two widths are evaluated against it. A revert to 100 %, a lost cap, a
 * re-added helper class or a re-widened mobile block all fail here.
 */
test("the settings window leaves 2.5 % per side and keeps its 1180 px cap", () => {
  const body = ruleBody(css, ".window");

  const height = declaration(body, "height");
  assert.equal(height, "95dvh",
    `.window: height muss 95dvh sein — dvh rechnet mit der sichtbaren Hoehe ` +
    `(Adressleiste), nicht mit der statischen; gefunden: ${height}`);

  const width = declaration(body, "width");
  const capped = width?.match(/^min\(\s*(\d+(?:\.\d+)?)px\s*,\s*(\d+(?:\.\d+)?)%\s*\)$/);
  assert.ok(capped,
    `.window: width muss die Form min(<px>, <%)> haben — nur sie haelt den ` +
    `Desktop-Deckel und die 95 % mobil in einer Zeile; gefunden: ${width}`);
  const cap = Number(capped[1]);
  const fraction = Number(capped[2]) / 100;

  assert.equal(cap, 1180,
    `der Desktop-Deckel muss 1180 px bleiben; gefunden: ${cap}px`);
  assert.equal(fraction, 0.95,
    `mobil sind es 2,5 % Rand je Seite (95 %); gefunden: ${capped[2]}%`);

  // The two branches, evaluated against the declaration.
  const phone = Math.min(cap, 390 * fraction);
  assert.ok(Math.abs(phone - 390 * 0.95) < 0.01,
    `bei 390 px muss der Deckel wirkungslos sein (95 % = 370,5 px); ` +
    `die Regel liefert ${phone.toFixed(2)}px`);
  const desktop = Math.min(cap, 1440 * fraction);
  assert.equal(desktop, 1180,
    `bei 1440 px muss der Deckel greifen (1180 px); die Regel liefert ${desktop}px — ` +
    `95 % waeren 1368 px, also breiter als das Fenster vorher`);

  // The one class is the whole story now.
  assert.ok(!css.includes("viewportInset"),
    "die Hilfsklasse `viewportInset` gibt es nicht mehr — ihre Aufgabe ist in " +
    "`.window` aufgegangen, eine Wiederkehr waere eine zweite Quelle fuer dieselbe Zahl");
  const settingsSource = readFileSync(new URL("./SettingsConfig.tsx", import.meta.url), "utf8");
  assert.match(settingsSource, /className=\{`\$\{styles\.window\} \$\{styles\.withRail\}`\}/,
    "SettingsConfig muss dem Fenster `styles.window` und die Navigationsspalte " +
    "`styles.withRail` geben —");
  const usersSource = readFileSync(new URL("./UsersConfig.tsx", import.meta.url), "utf8");
  assert.match(usersSource, /className=\{styles\.window\}/,
    "UsersConfig muss dem Bestaetigungs-Fenster genau `styles.window` geben — " +
    "kein `withRail`, sonst umbricht sein Text in der 82-px-Navigationsspalte");

  // The narrow-viewport block must not reintroduce a size of its own: with
  // equal specificity and a later position it would silently win at ≤ 760 px.
  const mobileStart = css.indexOf("@media (max-width: 760px)");
  assert.notEqual(mobileStart, -1, "@media (max-width: 760px) fehlt");
  let mobileWindow = null;
  for (const m of css.slice(mobileStart).matchAll(/(?:^|[{},])\s*\.window\s*\{([^}]*)\}/g)) {
    mobileWindow = m[1];  // last wins, as in CSS
  }
  assert.ok(mobileWindow, ".window wird im Mobile-Block nicht mehr angepasst");
  for (const property of ["width", "height"]) {
    assert.equal(declaration(mobileWindow, property), undefined,
      `der 760px-Block darf kein \`${property}\` auf .window setzen — die ` +
      `95 % der Basisregel wuerden sonst bei gleicher Spezifitaet ueberschrieben`);
  }
});

test("the Models tab adds its third column only through data-has-providers and resets to 96 px on mobile", () => {
  // Base `.withRail` stays 2-column; the attribute adds the provider column.
  const baseColumns = declaration(ruleBody(css, ".withRail"), "grid-template-columns");
  assert.equal(baseColumns.split(/\s+(?![^(]*\))/).length, 2,
    `.withRail bleibt ohne Attribut 2-spaltig; gefunden: ${baseColumns}`);
  const columns = declaration(ruleBody(css, '.withRail[data-has-providers="true"]'), "grid-template-columns");
  assert.equal(columns, "248px 212px minmax(0, 1fr)",
    "der Models-Tab braucht 248 px Nav | 212 px Provider | minmax(0,1fr) Inhalt");

  const mobileStart = css.indexOf("@media (max-width: 760px)");
  assert.notEqual(mobileStart, -1, "@media (max-width: 760px) fehlt");
  const touchStart = css.indexOf("@media (max-width: 768px)", mobileStart);
  const mobile = css.slice(mobileStart, touchStart === -1 ? undefined : touchStart);

  const mobileColumns = declaration(
    ruleBody(mobile, '.withRail[data-has-providers="true"]'),
    "grid-template-columns",
  );
  assert.equal(mobileColumns, "96px minmax(0, 1fr)",
    "die Attribut-Regel hat hoehere Spezifitaet als .withRail und muss im 760er-Block " +
    "explizit auf 96 px zurueckgesetzt werden");
  assert.equal(mobileColumns.split(/\s+(?![^(]*\))/).length, 2);
  assert.equal(declaration(ruleBody(mobile, ".providerColumn"), "display"), "none",
    "die Provider-Spalte samt Kopf muss auf dem Telefon display:none sein");

  const settingsSource = readFileSync(new URL("./SettingsConfig.tsx", import.meta.url), "utf8");
  assert.match(settingsSource, /data-has-providers=\{showProviders \? "true" : undefined\}/,
    "DialogContent muss das Attribut aus showProviders setzen");
  assert.match(settingsSource, /const showProviders = !query\.trim\(\) && section === "models";/,
    "data-has-providers darf nur im Models-Tab (nicht in der Suche) aktiv sein");
});

test("the mobile settings rail scrolls every entry, pins close and uses 12 px labels", () => {
  const baseNav = ruleBody(css, ".nav");
  assert.match(baseNav, /overflow-y:\s*auto/, "die Nav muss alle 21 Eintraege scrollen koennen");
  assert.match(baseNav, /min-height:\s*0/, "die Nav braucht min-height:0, sonst sprengt sie die Rail");
  assert.match(baseNav, /flex:\s*1/, "die Nav nimmt den freien Platz zwischen Brand und Close-Rail");
  assert.match(ruleBody(css, ".closeRail"), /flex:\s*0 0 auto/,
    "die Close-Rail darf nicht schrumpfen und bleibt am unteren Rand fixiert");
  assert.match(ruleBody(css, ".sidebar"), /min-height:\s*0/);

  const mobileStart = css.indexOf("@media (max-width: 760px)");
  assert.notEqual(mobileStart, -1, "@media (max-width: 760px) fehlt");
  const touchStart = css.indexOf("@media (max-width: 768px)", mobileStart);
  const mobile = css.slice(mobileStart, touchStart === -1 ? undefined : touchStart);

  const mobileButton = ruleBody(mobile, ".navButton");
  const minHeight = Number.parseFloat(declaration(mobileButton, "min-height") ?? "");
  assert.ok(minHeight >= 44, `mobile Nav-Eintraege brauchen >=44 px Hoehe; gefunden: ${minHeight}`);
  const label = ruleBody(mobile, ".navButton span");
  assert.equal(declaration(label, "font-size"), "12px",
    "die mobilen Nav-Labels muessen 12 px statt 9 px sein");
  const close = ruleBody(mobile, ".closeButton");
  const closeMinHeight = Number.parseFloat(declaration(close, "min-height") ?? "");
  assert.ok(closeMinHeight >= 44, `der Schliessen-Knopf braucht >=44 px; gefunden: ${closeMinHeight}`);
});

test("the mobile Models tab swaps the provider column for a compact head and hides the roles intro", () => {
  const baseHead = ruleBody(css, ".modelsMobileHead");
  assert.equal(declaration(baseHead, "display"), "none",
    "die kompakte Modelle-Zeile darf auf dem Desktop nicht sichtbar sein");

  const mobileStart = css.indexOf("@media (max-width: 760px)");
  assert.notEqual(mobileStart, -1, "@media (max-width: 760px) fehlt");
  const touchStart = css.indexOf("@media (max-width: 768px)", mobileStart);
  const mobile = css.slice(mobileStart, touchStart === -1 ? undefined : touchStart);

  const mobileHead = ruleBody(mobile, ".modelsMobileHead");
  assert.equal(declaration(mobileHead, "display"), "flex",
    "mobil erscheint die kompakte Zeile mit Modellpfad an der Stelle der Provider-Spalte");
  assert.equal(declaration(ruleBody(mobile, ".content [data-models-intro]"), "display"), "none",
    "mobil beginnt der Models-Inhalt mit der Speichern-in-Zeile, nicht mit der Intro");
});
