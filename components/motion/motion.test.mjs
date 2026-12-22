import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ANIMATION_STORAGE_KEY,
  DEFAULT_ANIMATION_MODE,
  isAnimationMode,
  motionConfigFor,
  parseAnimationMode,
  readStoredAnimationMode,
} from "./animation-mode.ts";
import { useSweepProps } from "./hooks.ts";
import {
  DURATION_ALERT,
  DURATION_ENTER,
  DURATION_ENTER_PANEL,
  DURATION_EXIT,
  DURATION_HOVER,
  DURATION_SIDEBAR_ENTER,
  DURATION_SIDEBAR_EXIT,
  DURATION_SIDEBAR_HOVER,
  EASE_EMPHASIZED,
  EASE_EXIT,
  EASE_INSTRUMENT,
  EASE_STANDARD,
} from "./animations.ts";

/**
 * These exercise the store rules, not the class names or the markup. Whether a
 * shimmer actually moves is only observable in a browser; whether the mode is
 * read, validated and mapped correctly is decided here.
 */

/**
 * Source with its comments removed.
 *
 * Several assertions below are about what the code does not write, and the
 * comment above that code is where the reason is documented — including, for
 * the shimmer, the very property the assertion forbids. Matching against the
 * prose would fail the fix for describing it correctly.
 */
const stripComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/**
 * The body of a rule, found by its braces.
 *
 * Slicing to the first `}` stops inside the first keyframe, because every
 * keyframe is itself a nested `{ }` — the same reason `readWashKeyframes`
 * counts the braces instead of cutting at the first one.
 */
const cssRuleBody = (text, selector) => {
  const at = text.indexOf(selector);
  if (at === -1) return null;
  const open = text.indexOf("{", at);
  if (open === -1) return null;
  let depth = 0;
  let close = open;
  for (; close < text.length; close += 1) {
    if (text[close] === "{") depth += 1;
    else if (text[close] === "}") {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  return text.slice(open + 1, close);
};

/**
 * The body of every block of an at-rule.
 *
 * The file grows, and a search by position picks the first occurrence: a
 * second reduced-motion block above the shimmer's made an assertion read a
 * different rule and fail against a rule that was correct. The blocks are
 * counted by their braces instead, so where they stand in the file does not
 * decide what is read.
 */
const atRuleBodies = (css, atRule) => {
  const bodies = [];
  let index = css.indexOf(atRule);
  while (index !== -1) {
    const body = cssRuleBody(css.slice(index), "{");
    if (body === null) break;
    bodies.push(body);
    index = css.indexOf(atRule, index + atRule.length);
  }
  return bodies;
};

test("Der Server-Snapshot ist der Default, damit Server und erster Client-Render übereinstimmen", () => {
  // The provider hands `getServerSnapshot` this value. If it ever stopped being
  // the default, the first client render would differ from the server HTML and
  // React would report a hydration mismatch.
  assert.equal(DEFAULT_ANIMATION_MODE, "full");
});

test("Die drei Modi sind die einzigen gültigen Werte", () => {
  for (const mode of ["full", "reduced", "off"]) {
    assert.equal(isAnimationMode(mode), true, mode);
  }
  for (const bogus of ["", "FULL", "none", null, undefined, 1, {}, "off "]) {
    assert.equal(isAnimationMode(bogus), false, String(bogus));
  }
});

test("Ein ungültiger gespeicherter Wert fällt auf full zurück, ohne einen leeren Modus zu erzeugen", () => {
  assert.equal(parseAnimationMode("nonsense"), "full");
  assert.equal(parseAnimationMode(""), "full");
  assert.equal(parseAnimationMode(null), "full");
  // A valid value is kept, including the ones that are easy to confuse.
  assert.equal(parseAnimationMode("reduced"), "reduced");
  assert.equal(parseAnimationMode("off"), "off");
});

test("Nur 'off' schaltet MotionConfig auf always; reduced und full folgen dem System", () => {
  assert.equal(motionConfigFor("off"), "always");
  // `reduced` deliberately shares "user" with `full`: the difference between
  // them is the operating system reading prefers-reduced-motion, not a second
  // MotionConfig value.
  assert.equal(motionConfigFor("reduced"), "user");
  assert.equal(motionConfigFor("full"), "user");
});

test("Der gespeicherte Modus wird aus localStorage gelesen und über das Datumsattribut sichtbar gemacht", () => {
  const store = new Map([[ANIMATION_STORAGE_KEY, "reduced"]]);
  const attributes = new Map();
  globalThis.window = {
    localStorage: { getItem: (key) => store.get(key) ?? null },
  };
  globalThis.document = {
    documentElement: {
      dataset: {
        set ompAnimations(value) {
          attributes.set("ompAnimations", value);
        },
        get ompAnimations() {
          return attributes.get("ompAnimations");
        },
      },
    },
  };

  const mode = readStoredAnimationMode();
  assert.equal(mode, "reduced");

  // The provider publishes the same value onto the root element, which is what
  // the CSS escape hatch keys off.
  document.documentElement.dataset.ompAnimations = mode;
  assert.equal(document.documentElement.dataset.ompAnimations, "reduced");

  delete globalThis.window;
  delete globalThis.document;
});

test("Ein blockierter localStorage-Zugriff liefert den Default statt zu werfen", () => {
  globalThis.window = {
    localStorage: {
      getItem() {
        throw new Error("storage disabled");
      },
    },
  };
  assert.equal(readStoredAnimationMode(), "full");
  delete globalThis.window;
});

test("Ohne Fenster (Server-Render) liefert der Lesevorgang den Default", () => {
  assert.equal(readStoredAnimationMode(), "full");
});

/*
 * The two failures below were only visible in a browser. The first one was a
 * `background` shorthand inside `Skeleton` overwriting the `backgroundImage`
 * the shimmer installs, which deleted the gradient outright — the loading
 * state rendered as a flat block and looked like no animation at all. The
 * second is that `MotionConfig` never reaches gesture animations.
 */

test("Skeleton setzt die Flaeche über backgroundColor, nicht über den background-Shorthand", () => {
  const source = readFileSync(new URL("./Skeleton.tsx", import.meta.url), "utf8");
  // The shorthand resets background-image, which is exactly the wash.
  assert.doesNotMatch(source, /background:\s*"var\(--/);
  assert.match(source, /backgroundColor:\s*"var\(--bg-hover\)"/);
});

test("Pressable und Spin prüfen den Modus selbst, weil reducedMotion Gesten nicht erfasst", () => {
  // motion evaluates shouldReduceMotion only when resolving an `animate`
  // target and for layout animations; a gesture runs straight through
  // animateSingleValue and never sees it. Measured: with the setting on "Off"
  // a whileTap still scaled the button.
  for (const file of ["Pressable.tsx", "Enter.tsx"]) {
    const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.match(source, /useAnimationPreference\(\)/, file);
    assert.match(source, /mode === "off"/, file);
  }
});

test("Jede aufpoppende Flaeche spielt den Wash, nicht nur die Ladeflaechen", () => {
  // A panel that only rises and un-blurs says "it appeared"; the sweep says
  // "it arrived". Both halves are required.
  for (const file of ["Reveal.tsx", "Enter.tsx"]) {
    const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.match(source, /useSweepProps\(\)/, file);
    assert.match(source, /\.\.\.sweep\.animate/, file);
    assert.match(source, /\.\.\.sweep\.transition/, file);
    assert.match(source, /\.\.\.sweep\.style/, file);
  }
  // Enter carries it for the popovers and ModalPanel for the dialogs.
  const enter = readFileSync(new URL("./Enter.tsx", import.meta.url), "utf8");
  assert.equal((enter.match(/useSweepProps\(\)/g) ?? []).length, 2);
});

test("Wash-Hooks sind memoised, sonst startet der Wash bei jedem Render neu", () => {
  // Motion restarts an animation whenever `animate` is a new object. Building
  // the keyframes inside the hook body instead of in a `useMemo` made a
  // re-rendering panel replay the one-shot wash on every single render, so it
  // never got past its first few percent and the band sat parked across the
  // Explorer window for as long as it stayed open.
  const source = readFileSync(new URL("./hooks.ts", import.meta.url), "utf8");
  for (const hook of ["useSweepProps", "useShimmerProps"]) {
    const body = source.slice(source.indexOf(`export function ${hook}`));
    // Stop at the next top-level export so a later hook cannot pass the test
    // that an earlier one should have failed.
    const end = body.indexOf("\nexport function", 10);
    const fn = end === -1 ? body : body.slice(0, end);
    assert.match(fn, /useMemo\(/, `${hook} ohne useMemo`);
    assert.match(fn, /\[mode\]/, `${hook} ohne Abhaengigkeit`);
  }
  // And neither may build the keyframes outside the memo.
  const sweep = source.slice(source.indexOf("export function useSweepProps"));
  assert.doesNotMatch(sweep, /^  return \{\n    animate:/m, "Keyframes ausserhalb des Memo");
});

test("Kein motion-Element spreadet animate ueber sein eigenes animate", () => {
  // Spreading `animate` replaces the object instead of merging into it. The
  // panel's own `opacity: 1` was dropped that way, the element kept its
  // `initial` opacity of 0, and every popover, dialog and login form rendered
  // as a blank page. Only `style` and `className` may be spread.
  for (const file of ["Reveal.tsx", "Enter.tsx", "Shimmer.tsx", "Skeleton.tsx", "Pressable.tsx"]) {
    const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /^\s*\{\.\.\.\w+\.motion\}\s*$/m, file);
    assert.doesNotMatch(source, /^\s*\{\.\.\.\w+\.animate\}\s*$/m, file);
  }
  // The hook must not hand out a ready-made `animate` key at all.
  const hooks = readFileSync(new URL("./hooks.ts", import.meta.url), "utf8");
  const sweep = hooks.slice(hooks.indexOf("export function useSweepProps"));
  assert.doesNotMatch(sweep, /motion:\s*\{/, "useSweepProps");
  // And the wash needs its own length, so it carries a value-specific
  // transition rather than hijacking the entrance timing.
  assert.match(sweep, /transition:\s*\{\s*backgroundPosition:/, "wertsspezifische Transition");
});

/*
 * The endless shimmer used to be a motion `animate` on `backgroundPosition` plus
 * a gradient written separately into the element's inline `style`. Those halves
 * had separate lifetimes, and a lilac band survived wherever the animation
 * stopped while the element stayed mounted. Measured in the browser on the
 * AppShell "Opening workspace" surface:
 *
 *   - "Off" chosen before the mount:  background-position froze at `0% 0%`,
 *     animationName `none`, inline background-image still the gradient.
 *   - "Off" toggled from the settings dialog mid-shimmer: froze at `-9% 0%`,
 *     same inline gradient, same `animationName: none`.
 *
 * Both were the reported symptom. Hypothesis B — a caller whose loading
 * condition never turns false — was measured and refuted: every shimmer host
 * cleared its gradient completely once its load finished (0 elements with a
 * gradient), including the Skills skeleton and the AppShell cwd validation.
 *
 * These assertions hold the structural invariant that makes the class of
 * defect impossible: the shimmer paints no gradient of its own, so there is no
 * inline style left behind that could outlive its motion. The rule that owns
 * the gradient also owns the animation, and the mode that stands still removes
 * both together.
 */

test("Der Shimmer malt keinen Gradienten in sich selbst, sonst ueberlebt er die Animation", () => {
  const hooks = readFileSync(new URL("./hooks.ts", import.meta.url), "utf8");
  const body = stripComments(hooks.slice(hooks.indexOf("export function useShimmerProps")));
  const fn = body.slice(0, body.indexOf("\nexport function", 10));
  // The whole returned surface: no `backgroundImage`, no `backgroundSize`, and
  // no motion keyframes to drive a position that something else has to clear.
  assert.doesNotMatch(fn, /backgroundImage/, "useShimmerProps schreibt backgroundImage");
  assert.doesNotMatch(fn, /backgroundSize/, "useShimmerProps schreibt backgroundSize");
  assert.doesNotMatch(fn, /animate:/, "useShimmerProps hat Keyframes");
  assert.doesNotMatch(fn, /repeat:\s*Infinity/, "useShimmerProps hat eine Endlos-Transition");
  // What it does return is a class name, empty when animations are off.
  assert.match(fn, /className:/, "useShimmerProps liefert keine className");
  assert.match(fn, /mode === "off" \? "" : "omp-shimmer"/, "kein Wash im Modus off");

  // And the component that spreads it must not reintroduce the split. The
  // check runs over the code with the comments stripped: the doc comment
  // discusses `background-position` because that is what the bug was.
  const shimmer = stripComments(readFileSync(new URL("./Shimmer.tsx", import.meta.url), "utf8"));
  assert.doesNotMatch(shimmer, /backgroundImage/, "Shimmer.tsx");
  assert.doesNotMatch(shimmer, /background-position/, "Shimmer.tsx");
  // A plain div: the wash needs no motion element, and not having one means no
  // imperative writer can park a position on it.
  assert.doesNotMatch(shimmer, /motion\.div/, "Shimmer.tsx ist kein motion.div mehr");
});

test("Reduced Motion kuerzt auch die CSS-eigenen Transitions und Animationen", () => {
  // The same contract as `html[data-omp-animations="off"]`: an OS preference
  // has to reach what MotionConfig does not own (skip link, panel splitters,
  // workspace buttons). The shimmer keeps its stronger stand-down rules.
  const css = stripComments(readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8"));
  const blocks = atRuleBodies(css, "@media (prefers-reduced-motion: reduce)");
  const owners = blocks.filter((block) => cssRuleBody(block, ".omp-shimmer {") !== null);
  assert.equal(owners.length, 1, "erwartet genau einen Reduced-Motion-Block mit .omp-shimmer");
  const catchAll = /(?:^|\})\s*\*\s*,\s*\*::before\s*,\s*\*::after\s*\{([^}]*)\}/.exec(owners[0]);
  assert.ok(catchAll, "der globale Reduced-Motion-Catch-all fehlt");
  assert.match(catchAll[1], /animation-duration:\s*1ms\s*!important/);
  assert.match(catchAll[1], /animation-iteration-count:\s*1\s*!important/);
  assert.match(catchAll[1], /transition-duration:\s*1ms\s*!important/);
  const dot = cssRuleBody(owners[0], ".omp-thinking-dot.is-live {");
  assert.ok(dot, "die Reduced-Motion-Regel fuer den Thinking-Dot fehlt");
  assert.match(dot, /animation-duration:\s*1ms\s*;/);
  assert.match(dot, /animation-iteration-count:\s*1\s*;/);
});

test("Gradient und Animation gehoeren in dieselbe CSS-Regel", () => {
  // One rule for both halves. Split across a class and an inline style they can
  // be torn apart again, which is exactly the defect this replaced.
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
  const rule = css.slice(css.indexOf(".omp-shimmer {"));
  const body = rule.slice(0, rule.indexOf("\n}"));
  assert.ok(body.length > 0, ".omp-shimmer fehlt in globals.css");
  assert.match(body, /background-image:\s*linear-gradient/, "kein Gradient in der Regel");
  assert.match(body, /animation:\s*omp-shimmer-wash/, "keine Animation in der Regel");
  assert.match(css, /@keyframes omp-shimmer-wash/, "Keyframes fehlen");

  // Standing still has to take the gradient with it. The global `off` block
  // above only shortens animations, which on its own would freeze the band in
  // place — the exact failure being fixed.
  const off = css.slice(css.indexOf('html[data-omp-animations="off"] .omp-shimmer'));
  assert.ok(off.length > 0, "keine off-Regel fuer .omp-shimmer");
  assert.match(off.slice(0, off.indexOf("}")), /background-image:\s*none/, "Gradient bleibt im Modus off");

  // Same for an OS that asks for reduced motion: no loop and no band, because
  // a motionless gradient is what this whole change is about.
  //
  // Every reduced-motion block that mentions the shimmer has to stand it down
  // completely — the rule that owns the gradient owns the animation, and the
  // block that stops the animation has to take the gradient with it.
  //
  // The blocks are counted by their braces and not by their place in the file.
  // The file carries more than one, and the one that owns the shimmer is not
  // the first one: a search by position read a different rule and failed
  // against a rule that was correct. Counting every block is also stricter
  // than before, because a second, broken block further down can no longer
  // hide behind the first, good one.
  const reducedBlocks = atRuleBodies(
    stripComments(css),
    "@media (prefers-reduced-motion: reduce)",
  );
  const shimmerRules = reducedBlocks
    .map((block) => cssRuleBody(block, ".omp-shimmer"))
    .filter((body) => body !== null);
  assert.ok(shimmerRules.length > 0, "keine reduced-motion-Regel fuer .omp-shimmer");
  for (const rule of shimmerRules) {
    assert.match(rule, /animation:\s*none/, "Animation laeuft bei reduced motion weiter");
    assert.match(rule, /background-image:\s*none/, "Gradient bleibt bei reduced motion stehen");
  }
});

/*
 * The wash has to run out: one pass across the surface, the band gone, and only
 * then the next pass. It never did, and the reason was not the loop — it was
 * `background-repeat`, which the rule never set and which therefore defaulted to
 * `repeat`.
 *
 * The band is a single tile of `background-size: 200% 100%`, i.e. twice the
 * element's width, and the gradient is transparent only over its own outer 10%
 * at each end. In percentage points of element width that paints [20, 180] of
 * each tile and leaves a transparent gap of 2 x 0.10 x 200pp = 40pp before the
 * next tile's paint begins, while the element's own window is 100pp wide. A
 * 100pp window cannot fit inside a 40pp gap, so under `repeat` the neighbours
 * always close in behind the band and fill what it vacates.
 *
 * Worth separating, because it is easy to conflate: the band leaving its *own*
 * tile is not the same as the element clearing. `background-position: P%` moves
 * the tile by P% x (container - image) = -Ppp, so a pixel at x sits at tile
 * coordinate (x + P). At P = 200% the window shows tile coordinates [200, 300],
 * entirely past the painted [20, 180] — that tile contributes nothing at all,
 * and the element is only painted there because of its neighbour. Travelling
 * further therefore could not have produced an empty element; only the repeat
 * could be removed.
 *
 * The helpers below composite the gradient across the element the way CSS does,
 * so the assertions are about the invariant rather than about this prose.
 * Modelled over the old 200% -> -200% travel with `repeat`, the minimum *peak*
 * alpha was 0.1913 against a 0.46 band, reached at P = -50% where the window
 * straddles a tile boundary. That is a dim position, not a cleared one — the
 * distinction the test is careful to preserve.
 */
const TILE_WIDTHS = 2;
const GRADIENT_STOPS = [
  [0.0, 0.0], [0.1, 0.0], [0.46, 0.46], [0.5, 0.15], [0.54, 0.46], [0.9, 0.0], [1.0, 0.0],
];

/** Alpha of the band at gradient fraction `q`, linearly between the stops. */
function bandAlpha(q) {
  let prev = GRADIENT_STOPS[0];
  for (const stop of GRADIENT_STOPS) {
    if (q <= stop[0]) {
      const [q0, a0] = prev;
      const [q1, a1] = stop;
      return q1 === q0 ? a1 : a0 + ((q - q0) / (q1 - q0)) * (a1 - a0);
    }
    prev = stop;
  }
  return 0;
}

/**
 * Peak painted alpha of the element at `positionPercent`, compositing the tile
 * and — when the rule allows it — its neighbours the way `background-repeat`
 * would.
 *
 * The `tiles` loop below is not decoration, it is the whole point, and getting
 * it wrong is easy in a way that produces *plausible false zeroes*.
 *
 * If you evaluate only tile 0 — the obvious first implementation, one gradient,
 * no neighbour loop — then any window that has slid off the end of that one
 * tile reads as empty, because there is nothing left in the array to paint it.
 * Measured over the old 200% -> -200% travel that yields 61 apparently-clear
 * positions in -110% .. -80%, which is exactly backwards: the element is *most*
 * painted there, because the neighbouring tile is what covers it. Spot-checking
 * the edge of that alleged clear band gives a true peak of 0.4599 at P = -110%,
 * not 0.
 *
 * A modulo-folded lookup (`(x - offset) % T` into a single table) has the same
 * class of problem in reverse — it never sees the seam, so it under-reports
 * paint — which is why both the neighbours and the offset sign below are spelled
 * out rather than folded up.
 *
 * That artifact is what makes this rule worth writing down rather than
 * rediscovering: it reads as proof that the repeat is harmless, and it is
 * exactly the opposite of the truth.
 */
function peakPaintedAlpha(positionPercent, { repeat, samples = 2001 }) {
  const offset = (positionPercent / 100) * (1 - TILE_WIDTHS);
  let peak = 0;
  for (let i = 0; i < samples; i += 1) {
    // Pixel centres across the element; q is the gradient fraction for tile 0.
    const q = ((i + 0.5) / samples - offset) / TILE_WIDTHS;
    const tiles = repeat ? [-3, -2, -1, 0, 1, 2, 3] : [0];
    for (const k of tiles) peak = Math.max(peak, bandAlpha(q - k));
  }
  return peak;
}

/** The keyframe percentages and positions of the wash, read back from globals.css. */
function readWashKeyframes() {
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
  const block = css.slice(css.indexOf("@keyframes omp-shimmer-wash"));
  // Brace-match the block. Slicing to the first `}` would stop inside the first
  // keyframe, because every keyframe is itself a nested `{ }`.
  const open = block.indexOf("{");
  let depth = 0;
  let close = open;
  for (; close < block.length; close += 1) {
    if (block[close] === "{") depth += 1;
    else if (block[close] === "}") depth -= 1;
    if (depth === 0) break;
  }
  const body = block.slice(open + 1, close);
  return [...body.matchAll(/([\d.]+)%\s*\{\s*background-position:\s*(-?[\d.]+)%/g)]
    .map(([, percent, position]) => ({ percent: Number(percent), position: Number(position) }));
}

// The 30s deadline is a CPU-availability guard, not a correctness crutch: the
// test's own work is ~30ms, but the 213-file run measured 6.2s wall while the
// machine was 44x dilated, past the 5s default.
test("Ohne no-repeat rueckt die Nachbarkachel nach und fuellt, was das Band verlässt", { timeout: 30_000 }, () => {
  // Two separate claims, kept apart on purpose.
  //
  // (1) Under `repeat` the old travel never became fully empty. `background-
  // position: P%` moves the tile by P% x (container - image) = -Ppp, so a pixel
  // at x sits at tile coordinate (x + P); the painted span is [20, 180] of each
  // tile, the gaps between tiles are 40pp wide, and the element's window is
  // 100pp. A 100pp window cannot fit in a 40pp gap, so the neighbours always
  // close in behind the band.
  //
  // (2) The band leaving its own tile is not the same as the element clearing.
  // At P = 200% the window shows tile coordinates [200, 300] — entirely past the
  // painted [20, 180], so that tile contributes nothing. What still paints the
  // element there is the *neighbour*. This is the distinction the fix rests on,
  // and it is why the fix is a `background-repeat` rather than a wider range.
  // 201 positions over the 400pp travel (2pp steps) and 801 samples per
  // position. The proof is the geometry above; this scan is the check, and the
  // coarse grid keeps it at tens of milliseconds instead of seconds — the test
  // timed out at the 5s default when the rest of the suite was running.
  // Measured with this grid: min peak alpha 0.1913 (margin 0.0013 above the
  // 0.19 bound, 0.0087 below the 0.20 bound), no clear position, no-repeat 0.
  const POSITION_STEPS = 200;
  const SAMPLE_COUNT = 801;
  const positionAt = (i) => 200 - (400 * i) / POSITION_STEPS;
  const sample = (repeat) => {
    let worst = Infinity;
    for (let i = 0; i <= POSITION_STEPS; i += 1) {
      worst = Math.min(worst, peakPaintedAlpha(positionAt(i), { repeat, samples: SAMPLE_COUNT }));
    }
    return worst;
  };

  // Tolerance, not equality: a computed float, and the point is the magnitude.
  // This is the darkest *peak* along the old travel, not a cleared position —
  // it sits at P = -50%, where the window straddles a tile boundary and the
  // band's near half plus the neighbour's far half still cover the element.
  const withRepeat = sample(true);
  assert.ok(withRepeat > 0.19 && withRepeat < 0.20, `minimale Peak-Alpha im alten Lauf (${withRepeat})`);

  // No single position under `repeat` reaches peak 0: the old wash had no rest
  // anywhere in it, which is what "circled forever" meant.
  let anyClear = false;
  for (let i = 0; i <= POSITION_STEPS; i += 1) {
    if (peakPaintedAlpha(positionAt(i), { repeat: true, samples: SAMPLE_COUNT }) === 0) anyClear = true;
  }
  assert.equal(anyClear, false, "unter repeat gab es im alten Lauf eine klare Position");

  // With the repeat removed the same travel does clear, which shows the repeat
  // was the sole cause and not the gradient's own transparent ends.
  assert.equal(sample(false), 0, "mit no-repeat muss dasselbe Travel auslaufen");

  // And the neighbouring tile is demonstrably what was doing the painting at
  // the old extremes: that tile alone is empty there, the repeat is not.
  for (const position of [200, -200, 190, -90]) {
    assert.equal(peakPaintedAlpha(position, { repeat: false }), 0, `Position ${position}% ist nicht leer`);
    assert.ok(peakPaintedAlpha(position, { repeat: true }) > 0, `Position ${position}% bleibt unter repeat leer`);
  }
});

test("Der Wash laeuft aus: am Ende der Bewegung ist nichts mehr gemalt, bevor der naechste beginnt", () => {
  const keyframes = readWashKeyframes();
  assert.ok(keyframes.length >= 3, "die Keyframes brauchen einen Start, ein Lauf-Ende und den Parkplatz");

  const first = keyframes[0];
  const last = keyframes[keyframes.length - 1];
  const restStart = keyframes[keyframes.length - 2];

  // Both ends of the travel must sit on an element the band does not touch at
  // all. This is the acceptance criterion stated as pixels rather than as prose.
  assert.equal(peakPaintedAlpha(first.position, { repeat: false }), 0, "Start des Wash malt noch etwas");
  assert.equal(peakPaintedAlpha(restStart.position, { repeat: false }), 0, "Ende des Wash malt noch etwas");

  // And there has to be a rest, not just a jump back: the last two keyframes
  // share a position, so the band parks on an empty element for the tail of the
  // cycle instead of circling. Without this the wash is a pass that never ends.
  assert.equal(restStart.position, last.position, "der Wash parkt nicht, er springt zurueck");
  assert.ok(last.percent > restStart.percent, "die Pause braucht Laenge im Zyklus");
  assert.ok(
    last.percent - restStart.percent >= 10 && last.percent - restStart.percent <= 40,
    `die Pause liegt bei ${last.percent - restStart.percent}% und damit ausserhalb 10-40%`,
  );

  // The wrap has to be invisible too: the position it jumps back to is the
  // start, and that start is already empty.
  assert.equal(first.position, keyframes[0].position);
  assert.equal(peakPaintedAlpha(first.position, { repeat: false }), 0);

  // Between the two ends the band must actually be visible, otherwise the rule
  // passes every check above by never drawing anything.
  const travelled = [];
  for (let i = 0; i <= 100; i += 1) {
    const t = i / 100;
    travelled.push(first.position + (restStart.position - first.position) * t);
  }
  const brightest = Math.max(...travelled.map((p) => peakPaintedAlpha(p, { repeat: false })));
  assert.ok(brightest > 0.4, `der Wash zeichnet unterwegs zu wenig (${brightest})`);

  // Symmetric in and out: a wash that fades in slowly and leaves abruptly reads
  // as a wipe, not as a pass. Measured as peak alpha against the reversed run.
  const profile = travelled.map((p) => peakPaintedAlpha(p, { repeat: false }));
  const asymmetry = Math.max(...profile.map((v, i) => Math.abs(v - profile[profile.length - 1 - i])));
  assert.ok(asymmetry < 0.01, `Ein- und Auslaufen sind nicht symmetrisch (${asymmetry})`);

  // The fade must be a fade and not a cut at the last moment: the tail decays
  // gradually down to zero over the end of the travel.
  const tail = profile.slice(-25);
  assert.ok(tail[tail.length - 1] === 0, "der Wash endet nicht auf transparent");
  assert.ok(
    tail.some((v) => v > 0 && v < 0.2),
    "der Wash blendet nicht aus, sondern faellt am Ende hart ab",
  );
});

test("Die Dauer des Wash kommt weiterhin nur aus SHIMMER_DURATION", () => {
  // The 75% keyframe is a share of the cycle, not a second duration in the
  // rule. A literal seconds value here would be the number drifting in two
  // places, which is what the custom property exists to prevent.
  const css = stripComments(readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8"));
  const rule = css.slice(css.indexOf(".omp-shimmer {"));
  const body = rule.slice(0, rule.indexOf("\n}"));

  assert.match(body, /var\(--omp-shimmer-duration/, "die Dauer kommt nicht aus der Custom Property");
  // The only seconds in the rule are inside the var() fallback, which is the
  // documented stand-in for the constant, not an independent duration.
  const literals = [...body.matchAll(/(?<![\w-])(\d*\.?\d+)s\b/g)].map((m) => m[1]);
  for (const literal of literals) {
    const around = body.slice(Math.max(0, body.indexOf(literal) - 40), body.indexOf(literal) + 10);
    assert.match(around, /var\(--omp-shimmer-duration/, `feste Dauer ${literal}s ausserhalb des var()`);
  }

  // The rule must actually carry the repeat fix, which is the load-bearing line.
  assert.match(body, /background-repeat:\s*no-repeat/, "das Tile wiederholt sich wieder und das Band laeuft nie aus");
});

test("Skeleton hat nur noch einen Pfad, damit Groesse und Fuellung nicht auseinanderlaufen", () => {
  // The mode branch rendered a bare div when animations were off and a Shimmer
  // otherwise. Two paths that must agree about the box; the class makes it one.
  const source = readFileSync(new URL("./Skeleton.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /mode === "off"/, "Skeleton verzweigt noch selbst");
  assert.doesNotMatch(source, /useAnimationPreference/, "Skeleton liest den Modus selbst");
  // The placeholder is hidden from assistive tech in both states, not only on
  // the branch that used to render no wash.
  assert.match(source, /aria-hidden/, "Skeleton markiert seinen Platzhalter nicht");
});

test("Nur ein echter Wartezustand bekommt den Endlos-Wash", () => {
  // The shimmer fix makes the wash well-behaved; it does not make it
  // appropriate everywhere. `TerminalViewer` rendered its status badge through
  // `Shimmer` for `exited` and `error` as well as `connecting`, and those two
  // are final: the process is gone or the stream failed, neither will change,
  // and neither should be the one panel in the surface that loops forever.
  const source = stripComments(readFileSync(new URL("../TerminalViewer.tsx", import.meta.url), "utf8"));

  // The badge is still shown for all three states.
  assert.match(source, /status === "connecting"/, "connecting-Zustand fehlt");
  assert.match(source, /status === "error"/, "error-Zustand fehlt");
  assert.match(source, /status === "exited"/, "exited-Zustand fehlt");
  // But the `Shimmer` wash is guarded by `connecting` alone.
  const shimmerBranch = source.slice(source.indexOf('{status === "connecting" && ('));
  assert.ok(shimmerBranch.length > 0, "kein Shimmer-Zweig");
  assert.match(shimmerBranch.slice(0, 200), /<Shimmer/, "Zweig ohne Shimmer");
  // And the finished states fall through to a plain element.
  assert.match(shimmerBranch, /<\/Shimmer>/, "Shimmer-Zweig nicht geschlossen");
  // The wording is on both halves, so neither badge ends up empty.
  assert.match(source, /connecting…/, "connecting-Text fehlt");
  assert.match(source, /errorMessage \?\? "error"/, "Endtext fehlt");
});

/*
 * `useSweepProps` had both halves of the defect class the shimmer had already
 * been repaired for in 0733402, and neither the shimmer's tests nor the CSS
 * rule's tests could see it: the sweep is not a CSS class, so nothing about the
 * `.omp-shimmer` rule constrains it.
 *
 *   - The gradient and its size stayed in the inline `style` while motion drove
 *     `background-position` alone. A `repeat: 0` transition *finishes* — motion
 *     simply stops writing — so the element keeps the gradient together with the
 *     last position it was given. That is the "lila Band, das nicht weggeht" on
 *     all 11 callers, including the login card and the AppShell surfaces.
 *   - `backgroundRepeat` was neither in the `WashStyle` type nor in the object,
 *     so it defaulted to `repeat`, and under `repeat` the neighbouring tile
 *     paints what the departing band vacates.
 *
 * The assertions below are about geometry, not about the spelling of the fix.
 * They render the hook for real through `react-dom/server` and read the
 * returned `style` and `animate` back out, then composite that gradient over
 * that travel the way a browser would. Nothing here matches the source, so the
 * fix can be written any way that produces the same painted pixels; what it
 * cannot survive is producing them *differently*.
 */

/**
 * The sweep's own gradient stops, at the strength `useSweepProps` builds it.
 *
 * These mirror `washImage(70)`: transparent at 10%, `color-mix(accent 70%)` at
 * 46% and 54%, `color-mix(text 23%)` at 50% — `Math.round(70 / 3)` — and
 * transparent again at 90%. A `color-mix` against `transparent` is a plain
 * alpha of that percentage, so the stop's alpha is the number itself.
 */
const SWEEP_STOPS = [
  [0.0, 0.0], [0.1, 0.0], [0.46, 0.7], [0.5, 0.23], [0.54, 0.7], [0.9, 0.0], [1.0, 0.0],
];

/** Alpha of the sweep band at gradient fraction `q`, linearly between the stops. */
function sweepAlpha(q) {
  let prev = SWEEP_STOPS[0];
  for (const stop of SWEEP_STOPS) {
    if (q <= stop[0]) {
      const [q0, a0] = prev;
      const [q1, a1] = stop;
      return q1 === q0 ? a1 : a0 + ((q - q0) / (q1 - q0)) * (a1 - a0);
    }
    prev = stop;
  }
  return 0;
}

/** The sweep's tile width in element widths, read from its `background-size`. */
function tileWidthsOf(backgroundSize) {
  const width = /(-?[\d.]+)%/.exec(backgroundSize);
  assert.ok(width, `background-size unlesbar: ${backgroundSize}`);
  return Number(width[1]) / 100;
}

/**
 * What a position paints on the element: the peak alpha and the share of the
 * element's width that carries any paint at all.
 *
 * `background-position: P%` moves the tile by P% x (container - image), so a
 * pixel at x sits at tile coordinate (x - offset) / tileWidths, where
 * `offset = (P / 100) * (1 - tileWidths)` is negative for a wide tile. Under
 * `repeat` the neighbouring tiles are composited in, which is the whole point:
 * measuring tile 0 alone would report the positions past its edge as clear and
 * make the repeat look harmless. See `peakPaintedAlpha` above for the same trap
 * measured on the shimmer's tile.
 */
function paintAt(positionPercent, { tileWidths, repeat, samples = 2001 }) {
  const offset = (positionPercent / 100) * (1 - tileWidths);
  const tiles = repeat ? [-3, -2, -1, 0, 1, 2, 3] : [0];
  let peak = 0;
  let painted = 0;
  for (let i = 0; i < samples; i += 1) {
    const q = ((i + 0.5) / samples - offset) / tileWidths;
    let alpha = 0;
    for (const k of tiles) alpha = Math.max(alpha, sweepAlpha(q - k));
    if (alpha > 0) painted += 1;
    peak = Math.max(peak, alpha);
  }
  return { peak, paintedFraction: painted / samples };
}

/**
 * The hook's own output, rendered for real.
 *
 * `useSweepProps` is a React hook, so calling it directly throws; rendering a
 * component that uses it and reading the props back out of the markup exercises
 * the actual returned `style` and `animate`, including whatever the memo
 * produces, instead of a hand-copied approximation of it.
 */
function renderSweepProps() {
  let captured = null;
  function Probe() {
    captured = useSweepProps();
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  assert.ok(captured, "useSweepProps lieferte nichts");
  return captured;
}

const sweepStyle = () => renderSweepProps().style;
const sweepTravel = () => {
  const { backgroundPosition } = renderSweepProps().animate;
  assert.ok(Array.isArray(backgroundPosition), "der Sweep hat keine Keyframes");
  return backgroundPosition.map((value) => Number.parseFloat(value));
};

test("Der Sweep liefert no-repeat, sonst faellt er auf den reparierten Fehler zurueck", () => {
  const style = sweepStyle();
  // Rendered as a real CSS declaration, so the shorthand form or a
  // `backgroundRepeat: "repeat"` both fail here.
  assert.equal(style.backgroundRepeat, "no-repeat");
  // And it survives the trip through React's serialiser, which is where a
  // misspelled or camelCased-only key would silently vanish.
  const markup = renderToStaticMarkup(
    createElement("div", {
      style: {
        backgroundImage: style.backgroundImage,
        backgroundSize: style.backgroundSize,
        backgroundRepeat: style.backgroundRepeat,
      },
    }),
  );
  assert.match(markup, /background-repeat:no-repeat/, `im Markup fehlt die Deklaration: ${markup}`);
});

test("Die Endposition des Sweeps malt unter repeat weiter und unter no-repeat exakt nichts", () => {
  const style = sweepStyle();
  const tileWidths = tileWidthsOf(style.backgroundSize);
  const [from, to] = sweepTravel();

  // The resting position is the one that persists: motion stops writing
  // `background-position` when a `repeat: 0` transition finishes, so the
  // gradient and the final position both stay on a mounted panel. Measured on
  // the sweep's own tile at the end of its travel, `-90%`: 86% of the element
  // still carries paint at peak 0.7000, i.e. the full-strength band, parked
  // there for as long as the panel is mounted. That is the reported symptom.
  const atEndRepeat = paintAt(to, { tileWidths, repeat: true });
  assert.ok(atEndRepeat.paintedFraction > 0.8, `das Ende malt unter repeat zu wenig (${atEndRepeat.paintedFraction})`);
  assert.ok(atEndRepeat.peak > 0.69, `Peak-Alpha am Ende unter repeat (${atEndRepeat.peak})`);

  // With the repeat removed the same position paints nothing at all — not a
  // dim version, nothing: zero pixels, zero alpha. Both numbers, because "peak
  // 0 but 40% painted" is a different bug and the report has to exclude it.
  const atEndNoRepeat = paintAt(to, { tileWidths, repeat: false });
  assert.equal(atEndNoRepeat.peak, 0, `das Ende malt unter no-repeat noch (${atEndNoRepeat.peak})`);
  assert.equal(atEndNoRepeat.paintedFraction, 0, `das Ende malt unter no-repeat noch ${atEndNoRepeat.paintedFraction} der Flaeche`);

  // The start of the run has the same obligation, since the element carries it
  // for the whole entrance before motion writes anything of its own.
  const atStart = paintAt(from, { tileWidths, repeat: false });
  assert.equal(atStart.peak, 0, `der Start des Sweeps malt noch (${atStart.peak})`);
  assert.equal(atStart.paintedFraction, 0, `der Start malt noch ${atStart.paintedFraction} der Flaeche`);

  // Both ends are painted under `repeat` — which is why the fix cannot be "just
  // stop early instead", and why the travel range is a second half of the fix
  // rather than an alternative to it.
  for (const position of [from, to]) {
    assert.ok(
      paintAt(position, { tileWidths, repeat: true }).peak > 0.69,
      `Position ${position}% bleibt unter repeat unauffaellig (${paintAt(position, { tileWidths, repeat: true }).peak})`,
    );
  }
});

test("Der Sweep braucht kein no-repeat, um auszulaufen, wenn die Endposition nichts malt", () => {
  // Isolates the repeat from the travel, so a future retune of the keyframe
  // range cannot quietly reintroduce the requirement or quietly lose the fix.
  //
  // The check is per position, not per range: it sweeps both ends of the run and
  // asserts the endpoints are empty under `no-repeat` *and* were not empty
  // under `repeat` at the same positions. If someone retunes the range into the
  // painted window, the first half of that conjunction fails and the test says
  // which half.
  const style = sweepStyle();
  const tileWidths = tileWidthsOf(style.backgroundSize);
  const [from, to] = sweepTravel();

  assert.equal(style.backgroundRepeat, "no-repeat", "ohne no-repeat laeuft der Sweep nicht aus");
  assert.ok(from > 0 && to < 0, `die Reise laeuft nicht von rechts nach links (${from}% -> ${to}%)`);
  for (const position of [from, to]) {
    assert.equal(paintAt(position, { tileWidths, repeat: false }).peak, 0, `Position ${position}% malt unter no-repeat`);
    assert.equal(paintAt(position, { tileWidths, repeat: false }).paintedFraction, 0, `Position ${position}% malt unter no-repeat`);
  }
});

test("Der Sweep malt unterwegs, sonst laeuft er mit leerem Element durch", () => {
  // A sweep that never draws satisfies every assertion above. It has to be a
  // pass across the surface, and it has to be the same band the endless wash
  // uses, so the peak matches the shimmer's own stops.
  const style = sweepStyle();
  const tileWidths = tileWidthsOf(style.backgroundSize);
  const [from, to] = sweepTravel();

  let peak = 0;
  let brightest = 0;
  let visibleSamples = 0;
  const steps = 400;
  for (let i = 0; i <= steps; i += 1) {
    // Linear travel, not the eased one: the easing shapes the rhythm, not
    // whether anything is painted, and this keeps the assertion independent of
    // the duration constant.
    const position = from + ((to - from) * i) / steps;
    const { peak: p } = paintAt(position, { tileWidths, repeat: false, samples: 401 });
    peak = Math.max(peak, p);
    if (p > 0.4) visibleSamples += 1;
    brightest = Math.max(brightest, p);
  }

  assert.ok(brightest > 0.65, `der Sweep zeichnet unterwegs zu wenig (${brightest})`);
  // Not a flash: the band has to be over the element for a real stretch, not
  // only at the midpoint.
  assert.ok(visibleSamples / (steps + 1) > 0.15, `das Band ist nur auf ${visibleSamples}/${steps + 1} Positionen sichtbar`);

  // The same strength as the endless wash, so the one-shot does not read as a
  // different, dimmer effect than the shimmer it is a one-shot version of.
  assert.match(style.backgroundImage, /var\(--accent\) 70%/, "die Staerke des Sweeps hat sich geaendert");
  assert.match(style.backgroundImage, /var\(--text\) 23%/, "der Text-Kern des Sweeps hat sich geaendert");
  // And it is transparent at both ends, which is what lets the panel show
  // through instead of being clipped by its own wash.
  assert.match(style.backgroundImage, /^linear-gradient\(90deg, transparent 10%/, "der Sweep ist an beiden Enden nicht transparent");
  assert.match(style.backgroundImage, /transparent 90%\)$/, "der Sweep ist am Ende nicht transparent");
});

test("Der Sweep ist endlich und braucht keine Pause wie der Endlos-Wash", () => {
  // The endless wash rests between runs because it loops: the wrap from the
  // parked position back to the start is only invisible because both ends are
  // empty. The sweep runs once, so a rest inside it would be time in which
  // nothing happens, and the measured visible pass would shrink for nothing.
  //
  // What it must carry instead is `repeat: 0` — an endless sweep would park a
  // band on every panel that stays mounted, which is the original defect again.
  const { transition, animate } = renderSweepProps();
  const backgroundPosition = transition.backgroundPosition;
  assert.ok(backgroundPosition, "der Sweep traegt keine eigene Transition");
  assert.equal(backgroundPosition.repeat, 0, "der Sweep wiederholt sich");
  // And it stays a value-specific transition, so it does not hijack the 240ms
  // entrance it is merged into. See `SweepKeys`.
  assert.ok(backgroundPosition.duration > 0, "der Sweep hat keine eigene Dauer");
  assert.ok(
    backgroundPosition.duration >= 0.5,
    `die Sweep-Dauer (${backgroundPosition.duration}s) ist kuerzer als die Panel-Einblendung`,
  );
  assert.equal(animate.backgroundPosition.length, 2, "der Sweep hat keine Lauf-Ende-Paare");
});
/*
 * Die Tokens sind die eine Quelle, aber CSS kann kein TS importieren — die
 * Werte stehen deshalb zweimal da, in `animations.ts` in Sekunden und in
 * `app/globals.css` in Millisekunden. Diese Tests rechnen beide Seiten
 * gegeneinander, statt die Doppelung zu behaupten. Und sie pruefen, dass keine
 * der geteilten CSS-Dateien sich ihre eigene Taktung erfindet: jede Zahl, die
 * dort nicht aus einem `var(--duration-*)` kommt, ist ein zweiter Takt.
 */

// `--duration-hover` steht in beiden Theme-Bloecken (dort haelt
// `lib/theme-tokens.test.mjs` sie); die uebrigen Bewegungstokens stehen einmal.
const MOTION_TOKENS = [
  ["--duration-enter", DURATION_ENTER],
  ["--duration-enter-panel", DURATION_ENTER_PANEL],
  ["--duration-exit", DURATION_EXIT],
  ["--duration-alert", DURATION_ALERT],
  ["--duration-sidebar-hover", DURATION_SIDEBAR_HOVER],
  ["--duration-sidebar-enter", DURATION_SIDEBAR_ENTER],
  ["--duration-sidebar-exit", DURATION_SIDEBAR_EXIT],
];

const ALL_DURATIONS = [["--duration-hover", DURATION_HOVER], ...MOTION_TOKENS];

const EASING_TOKENS = [
  ["--ease-standard", EASE_STANDARD],
  ["--ease-emphasized", EASE_EMPHASIZED],
  ["--ease-exit", EASE_EXIT],
  ["--ease-instrument", EASE_INSTRUMENT],
];

const sharedCss = stripComments(readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8"));

test("Jede Dauer in animations.ts hat dieselbe Zahl als CSS-Variable", () => {
  for (const [name, seconds] of ALL_DURATIONS) {
    const matches = [...sharedCss.matchAll(new RegExp(`${name}\\s*:\\s*([^;]+);`, "g"))];
    assert.ok(matches.length >= 1, `${name} fehlt in globals.css`);
    for (const match of matches) {
      assert.equal(
        match[1].trim(),
        `${Math.round(seconds * 1000)}ms`,
        `${name} driftet gegen animations.ts (${seconds}s)`,
      );
    }
  }
  // Die neuen Tokens stehen genau einmal, damit es keine zweite Zahl gibt.
  for (const [name] of MOTION_TOKENS) {
    assert.equal(
      [...sharedCss.matchAll(new RegExp(`${name}\\s*:`, "g"))].length,
      1,
      `${name} steht mehrfach in globals.css`,
    );
  }
});

test("Jede Kurve in animations.ts hat dieselbe cubic-bezier-Schreibweise in CSS", () => {
  for (const [name, curve] of EASING_TOKENS) {
    const matches = [...sharedCss.matchAll(new RegExp(`${name}\\s*:\\s*([^;]+);`, "g"))];
    assert.equal(matches.length, 1, `${name} steht ${matches.length}x in globals.css`);
    assert.equal(
      matches[0][1].replace(/\s+/g, " ").trim(),
      `cubic-bezier(${curve.join(", ")})`,
      `${name} driftet gegen animations.ts`,
    );
  }
});

test("Die Bewegungstokens stehen einmal, nicht je Theme", () => {
  // Sie haengen nicht am Theme. Zwei Kopien waeren zwei Werte, die
  // auseinanderlaufen koennen — und `html.dark` erbt sie ohnehin.
  const dark = sharedCss.slice(sharedCss.indexOf("html.dark {"));
  for (const [name] of [...MOTION_TOKENS, ...EASING_TOKENS]) {
    assert.equal(
      [...dark.matchAll(new RegExp(`${name}\\s*:`, "g"))].length,
      0,
      `${name} steht auch im dunklen Block`,
    );
  }
});

test("Keine geteilte CSS-Datei erfindet eine eigene Dauer oder Kurve", () => {
  const files = [
    "../../app/globals.css",
    "../../app/login/login.module.css",
    "../../app/recover/recover.module.css",
    "../SettingsConfig.module.css",
    "../FileBrowserDialog.module.css",
  ];
  for (const file of files) {
    const css = stripComments(readFileSync(new URL(file, import.meta.url), "utf8"));
    // Eine `transition:`-Deklaration mit einer nackten Zeitangabe ist ein
    // zweiter Takt neben den Tokens.
    assert.doesNotMatch(css, /\btransition:[^;{}]*\d\s*m?s\b/, `${file}: feste Dauer in transition`);
    assert.doesNotMatch(css, /\btransition:[^;{}]*cubic-bezier/, `${file}: eigene Kurve in transition`);
    // `animation:` darf eine Dauer tragen (die Scanline ist eine Komposition,
    // kein Uebergang), aber keine selbstgeschriebene Kurve.
    assert.doesNotMatch(css, /\banimation:[^;{}]*cubic-bezier/, `${file}: eigene Kurve in animation`);
  }
});

test("Kein Primitive animiert eine Layout-Eigenschaft", () => {
  // Ausschliesslich `transform` (x/y/scale/rotate), `opacity` und `filter`.
  // `height`/`width`/`top`/`left` wuerden pro Frame ein Reflow ausloesen — und
  // in einem `initial`-Objekt waere das kein Detail, sondern der Fehler.
  const LAYOUT = /\b(?:height|width|top|left|right|bottom|margin|padding|inset)\s*:/;
  for (const file of ["Reveal.tsx", "Enter.tsx", "Pressable.tsx"]) {
    const source = stripComments(readFileSync(new URL(`./${file}`, import.meta.url), "utf8"));
    for (const marker of ["initial={{", "animate={{"]) {
      let index = source.indexOf(marker);
      while (index !== -1) {
        // Bis zur schliessenden Klammer des Objekts; die Objekte hier sind
        // flach, ein `}` beendet sie.
        const object = source.slice(index + marker.length, source.indexOf("}", index + marker.length));
        assert.doesNotMatch(object, LAYOUT, `${file}: ${marker.slice(0, -3)} animiert Layout`);
        index = source.indexOf(marker, index + 1);
      }
    }
  }
});

test("Kein Primitive tippt seine Dauer ab, statt das Token zu importieren", () => {
  for (const file of ["Reveal.tsx", "Enter.tsx", "Pressable.tsx"]) {
    const source = stripComments(readFileSync(new URL(`./${file}`, import.meta.url), "utf8"));
    assert.doesNotMatch(source, /\bduration:\s*0?\.\d+/, `${file}: feste Dauer`);
    assert.doesNotMatch(source, /\bease:\s*"/, `${file}: Kurve als String statt Token`);
  }
  // Der Druck ist eine Feder, kein 120-ms-Tween.
  const pressable = stripComments(readFileSync(new URL("./Pressable.tsx", import.meta.url), "utf8"));
  assert.match(pressable, /SPRING_PRESS/);
  // Und der Dialog-Hintergrund darf sich keine eigene Kurve mehr nehmen.
  const enter = stripComments(readFileSync(new URL("./Enter.tsx", import.meta.url), "utf8"));
  assert.equal((enter.match(/EASE_/g) ?? []).length >= 2, true, "Enter: Kurven kommen nicht aus dem Token");
});

test("Keine Komponente tippt eine Uebergangszeit ab", () => {
  // Die Tokens sind nur dann die eine Quelle, wenn keine .tsx-Datei daneben
  // wieder eine eigene Zahl schreibt. Vorher standen 13 Stellen in
  // `AppShell.tsx`, 8 in `MessageView.tsx` und je eine in sieben weiteren
  // Dateien — vier davon bei 0.1 s, also unter der 120-ms-Schwelle des
  // Hover-Tokens. Geprueft wird nur die Dauer im inline `transition:`; Namen
  // wie `transition: none` und `var(--duration-*)` bleiben erlaubt.
  const roots = ["../../components", "../../app"];
  for (const root of roots) {
    const files = readdirSync(new URL(root, import.meta.url), { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(".tsx") || name.endsWith(".ts"));
    for (const name of files) {
      const source = stripComments(readFileSync(new URL(`${root}/${name}`, import.meta.url), "utf8"));
      assert.doesNotMatch(
        source,
        /transition:\s*[`"'][^`"']*\d+(?:\.\d+)?m?s\b/,
        `${name}: feste Dauer in einem inline transition`,
      );
      assert.doesNotMatch(
        source,
        /transition:\s*[`"'][^`"']*cubic-bezier/,
        `${name}: eigene Kurve in einem inline transition`,
      );
    }
  }
});

test("Der Kalender-Wafer bewegt sich nur ueber Tokens und steht bei reduzierter Bewegung still", () => {
  const css = stripComments(readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8"));
  const wafer = cssRuleBody(css, ".cal-wafer {");
  assert.ok(wafer, ".cal-wafer fehlt in globals.css");
  assert.match(wafer, /position:\s*absolute/);
  assert.match(wafer, /pointer-events:\s*none/);
  assert.match(wafer, /opacity:\s*0/, "der Wafer startet sichtbar, obwohl der heutige Tag fehlen kann");
  assert.match(wafer, /translate:\s*calc\(var\(--cal-wafer-x, 0px\) - 50%\)/, "der Wafer wird nicht auf seine eigene Mitte bezogen");
  const transition = cssRuleBody(css, '.cal-wafer[data-cal-wafer-ready="true"]');
  assert.ok(transition, "die Transition des Wafers fehlt");
  assert.doesNotMatch(transition, /cubic-bezier|\d+m?s\b/, "feste Dauer oder Kurve am Kalender-Wafer");
  assert.match(transition, /translate\s+var\(--duration-enter\)\s+var\(--ease-emphasized\)/);

  // Bei reduzierter Bewegung stehen sowohl die Positions-Transition als auch
  // das Atmen des inneren .os-wafer still.
  const reducedBlocks = atRuleBodies(css, "@media (prefers-reduced-motion: reduce)");
  const waferReduced = reducedBlocks
    .map((block) => cssRuleBody(block, '.cal-wafer[data-cal-wafer-ready="true"]'))
    .filter((body) => body !== null);
  assert.ok(waferReduced.length > 0, "keine reduced-motion-Regel fuer den Kalender-Wafer");
  for (const rule of waferReduced) assert.match(rule, /transition:\s*none/);
  const glowReduced = reducedBlocks
    .map((block) => cssRuleBody(block, ".os-wafer"))
    .filter((body) => body !== null);
  assert.ok(glowReduced.length > 0, "keine reduced-motion-Regel fuer .os-wafer");
  for (const rule of glowReduced) assert.match(rule, /animation:\s*none/);
});

test("Der Sweep laeuft auf der Standardkurve", () => {
  // Nicht der Quelltext, sondern die zurueckgegebene Transition: der Hook
  // rendert wirklich, und was er liefert, ist der Vertrag.
  const { transition } = renderSweepProps();
  assert.deepEqual([...transition.backgroundPosition.ease], [...EASE_STANDARD]);
});
