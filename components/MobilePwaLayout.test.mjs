import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const layoutSource = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
const cssSource = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
const appShellSource = await readFile(new URL("./AppShell.tsx", import.meta.url), "utf8");
const chatWindowSource = await readFile(new URL("./ChatWindow.tsx", import.meta.url), "utf8");
const chatInputSource = await readFile(new URL("./ChatInput.tsx", import.meta.url), "utf8");
const viewportHookSource = await readFile(new URL("../hooks/useViewportHeight.ts", import.meta.url), "utf8");
const sessionSidebarSource = await readFile(new URL("./SessionSidebar.tsx", import.meta.url), "utf8");
const botsSource = await readFile(new URL("./BotsSection.tsx", import.meta.url), "utf8");

test("configures iOS standalone mode to use the full screen", () => {
  assert.match(layoutSource, /statusBarStyle: "default"/);
  assert.match(layoutSource, /viewportFit: "cover"/);
  assert.match(layoutSource, /interactiveWidget: "resizes-content"/);
});

test("tracks the visual viewport while the software keyboard is open", () => {
  assert.match(appShellSource, /useViewportHeight\(\)/);
  assert.match(appShellSource, /paddingTop: "env\(safe-area-inset-top\)"/);
  assert.match(appShellSource, /paddingBottom: "env\(safe-area-inset-bottom\)"/);
  assert.match(appShellSource, /paddingLeft: "env\(safe-area-inset-left\)"/);
  assert.match(appShellSource, /paddingRight: "env\(safe-area-inset-right\)"/);
  assert.match(appShellSource, /"calc\(var\(--mobile-topbar-height\) \+ env\(safe-area-inset-top\)\)"/);
  assert.match(appShellSource, /\/\* Right panel tab bar \*\/[\s\S]*?height: `calc\(\$\{topBarIconButtonSize\}px \+ env\(safe-area-inset-top\)\)`/);
  assert.match(appShellSource, /height: "var\(--app-viewport-height, 100dvh\)"/);
  assert.match(appShellSource, /right: "env\(safe-area-inset-right\)"/);
  assert.match(viewportHookSource, /window\.visualViewport/);
  assert.match(viewportHookSource, /window\.requestAnimationFrame\(update\)/);
  assert.match(viewportHookSource, /window\.addEventListener\("resize", scheduleUpdate\)/);
  assert.match(viewportHookSource, /window\.addEventListener\("focusout", scheduleUpdate\)/);
  assert.match(viewportHookSource, /--app-viewport-height/);
  assert.match(viewportHookSource, /window\.scrollTo\(0, 0\)/);
  assert.match(cssSource, /height: var\(--app-viewport-height, 100dvh\)/);
  assert.match(cssSource, /left: env\(safe-area-inset-left\)/);
  assert.match(chatWindowSource, /paddingBottom: "env\(safe-area-inset-bottom\)"/);
});

test("mobile Topbar-Trigger sind 44x44 und die Topbar liegt ueber Backdrop und Drawer", () => {
  assert.match(appShellSource, /const MOBILE_TOP_BAR_ICON_BUTTON_SIZE = 44;/);
  const mobileTriggerSizes = appShellSource.match(
    /width: MOBILE_TOP_BAR_ICON_BUTTON_SIZE, height: MOBILE_TOP_BAR_ICON_BUTTON_SIZE/g,
  ) ?? [];
  assert.equal(mobileTriggerSizes.length, 2, "Grid- und Sidebar-Trigger nutzen die 44-px-Konstante");
  assert.match(appShellSource, /data-mobile-sidebar-trigger="true"/);
  assert.match(appShellSource, /aria-controls="session-sidebar"[\s\S]{0,120}aria-expanded=\{mobileSidebarOpen\}/);
  assert.match(appShellSource, /aria-label=\{mobileSidebarOpen \? translate\("sidebar\.hide"\) : translate\("sidebar\.show"\)\}/);
  assert.match(appShellSource, /onClick=\{handleSidebarToggle\}/, "der Topbar-Trigger toggelt den Drawer in beide Richtungen");
  assert.ok(
    appShellSource.indexOf('data-topbar-control="sidebar"') < appShellSource.indexOf('data-topbar-control="nav"'),
    "der Sidebar-Trigger steht als erstes Control vor dem Nav-Grid-Trigger",
  );
  assert.match(appShellSource, /data-app-topbar="true"/);
  assert.match(appShellSource, /style=\{\{ width: topBarIconButtonSize, flexShrink: 0 \}\}/, "der Freiraum folgt der Knopfgroesse (36 Desktop / 44 mobil)");
  assert.match(
    cssSource,
    /@media \(max-width: 640px\) \{[\s\S]*?\[data-app-topbar\] \{\s*z-index: 210;\s*\}/,
  );
  assert.match(cssSource, /--mobile-topbar-height: 89px;/);
  assert.match(
    cssSource,
    /\.sidebar-container \{[\s\S]*?top: calc\(var\(--mobile-topbar-height\) \+ env\(safe-area-inset-top\)\);[\s\S]*?width: min\(340px, 88vw\) !important;[\s\S]*?height: calc\(var\(--app-viewport-height, 100dvh\) - var\(--mobile-topbar-height\) - env\(safe-area-inset-top\)\);/,
  );
  assert.match(
    cssSource,
    /\.sidebar-overlay-backdrop \{[\s\S]*?top: calc\(var\(--mobile-topbar-height\) \+ env\(safe-area-inset-top\)\);[\s\S]*?z-index: 199;/,
  );
});

test("contains chat content and inputs within the mobile viewport", () => {
  assert.match(cssSource, /\.markdown-body \{[\s\S]*?min-width: 0;[\s\S]*?max-width: 100%;[\s\S]*?overflow-x: hidden;/);
  assert.match(cssSource, /\.markdown-code-block \{[\s\S]*?min-width: 0;[\s\S]*?max-width: 100%;/);
  assert.match(chatWindowSource, /overflow-x-hidden overflow-y-auto/);
  assert.match(chatInputSource, /flex: 1,\s*minWidth: 0,\s*width: "100%",/);
});

test("prevents iOS focus zoom from widening the layout", () => {
  assert.match(cssSource, /@media \(max-width: 640px\)[\s\S]*?textarea,[\s\S]*?input,[\s\S]*?select \{\s*font-size: 16px !important;/);
});

test("der Menueknopf einer Baumzeile bleibt bei offenem Menue anklickbar", () => {
  // Ein modal geoeffnetes Menue setzt `pointer-events: none` auf den `body`.
  // Ohne die eigene Regel trifft der Kompatibilitaets-Klick nach dem Tippen
  // den Schubfach-Backdrop, der auf `auto` steht — die Leiste schliesst und
  // das Menue fliegt mit (gemessen am 2026-11-14 auf 390x844).
  assert.match(
    cssSource,
    /\.tree-row-action \{[\s\S]{0,400}?pointer-events: auto;/,
    "der Zeilenknopf erbt sonst das `pointer-events: none` des modalen Menues",
  );
});

test("schmale Sidebar: Workspace-Kopf zweizeilig, Name und Branch-Chip lesbar", () => {
  const marker = cssSource.indexOf("/* Schmale Sidebar (Telefon und Overlay):");
  assert.ok(marker > 0, "der Schmal-Sidebar-Block fehlt in globals.css");
  const narrowCss = cssSource.slice(marker);
  assert.match(
    narrowCss,
    /\.sidebar-ws-head \{[^}]*display:\s*grid;[^}]*grid-template-areas:\s*"main plus close"\s*"branch branch branch";/s,
  );
  assert.match(narrowCss, /\.ws-actions \{\s*display:\s*contents;\s*\}/);
  assert.match(narrowCss, /\.branch-chip \{[^}]*grid-area:\s*branch;[^}]*justify-self:\s*start;/s);
  assert.match(narrowCss, /--sidebar-ws-head-h:\s*82px;/);
  assert.match(cssSource, /\.sidebar-ws-head \{[^}]*flex:\s*0 0 56px;[^}]*height:\s*56px;/s, "Desktop-Kopf bleibt 56 px");
});

test("C mobil: Splitter verschwindet, Tabs sind echte 44 px hoch", () => {
  const marker = cssSource.indexOf("/* C mobil: Tabs statt Split-Pane");
  assert.ok(marker > 0, "der mobile C-Block fehlt in globals.css");
  const mobileCss = cssSource.slice(marker);
  assert.match(mobileCss, /@media \(max-width: 640px\)\s*\{/);
  assert.match(mobileCss, /\.h-splitter\s*\{\s*display:\s*none;\s*\}/, "mobile darf keine Split-Trennlinie zeigen");
  assert.match(mobileCss, /\.explorer-c \.explorer-head\s*\{[^}]*height:\s*44px;/s, "mobil ist der Explorer-Kopf 44 px hoch");
  assert.match(mobileCss, /\.c-tabs\s*\{[^}]*display:\s*flex;[^}]*flex:\s*0 0 46px;[^}]*height:\s*44px;[^}]*box-sizing:\s*content-box;/s);
  assert.match(mobileCss, /\.c-tabs \[role="tab"\]\s*\{[^}]*height:\s*100%;/s);
  assert.doesNotMatch(
    mobileCss,
    /\.c-tabs \[role="tab"\]::after/,
    "die Pseudo-Trefferflaeche entfaellt, die Buttons sind selbst 44 px hoch",
  );
  assert.doesNotMatch(sessionSidebarSource, /maxHeight:\s*"40%"/);
  assert.doesNotMatch(botsSource, /maxHeight:\s*"40%"/);
});
