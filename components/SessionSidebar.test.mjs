import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("./SessionSidebar.tsx", import.meta.url), "utf8");
const sessionItemSource = source.slice(source.indexOf("function SessionItem("));
const botsSource = await readFile(new URL("./BotsSection.tsx", import.meta.url), "utf8");
const appShellSource = await readFile(new URL("./AppShell.tsx", import.meta.url), "utf8");
const updateSource = await readFile(new URL("./OmpUpdateIndicator.tsx", import.meta.url), "utf8");
const globalsCss = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

test("the Delete entry always asks for confirmation", () => {
  // Seit Delete im Zeilenmenue steht, gibt es keinen Shift-Klick mehr, der die
  // Rueckfrage ueberspringt: der Eintrag setzt nur den Bestaetigungszustand,
  // und `performDelete` haengt allein am Bestaetigungsknopf.
  assert.match(sessionItemSource, /onSelect=\{\(\) => setConfirmDelete\(true\)\}/);
  assert.doesNotMatch(sessionItemSource, /shiftKey/);
  assert.match(
    sessionItemSource,
    /const handleDeleteConfirm = useCallback\(\(e: React\.MouseEvent\) => \{\s*e\.stopPropagation\(\);\s*void performDelete\(\);/,
  );
});

test("session rows are keyboard-operable and register no deletion shortcut", () => {
  assert.match(sessionItemSource, /role="button"/);
  assert.match(sessionItemSource, /tabIndex=\{0\}/);
  assert.match(sessionItemSource, /aria-current=\{isSelected \? "true" : undefined\}/);
  assert.match(sessionItemSource, /e\.key === "Enter" \|\| e\.key === " "/);
  assert.match(sessionItemSource, /onKeyDown=\{confirmDelete \|\| renaming \? undefined : handleRowKeyDown\}/);
  // Escape belongs to the delete confirmation and the rename input; the row
  // must not grow a Delete/Backspace shortcut.
  assert.doesNotMatch(sessionItemSource, /e\.key === "Delete"|e\.key === "Backspace"/);
});

test("polls running sessions only while the tab is visible", () => {
  assert.doesNotMatch(source, /new EventSource\("\/api\/agent\/running\/events"\)/);
  assert.match(source, /fetch\("\/api\/agent\/running"/);
  assert.match(source, /document\.visibilityState !== "visible"/);
  assert.match(source, /document\.addEventListener\("visibilitychange", onVisibilityChange\)/);
});

test("keeps subagents out of the left session sidebar", () => {
  assert.doesNotMatch(source, /SubagentRail|SubagentPanel|subagents/);
});

test("includes project activity counts in accessible labels", () => {
  assert.match(
    source,
    /aria-label=\{`\$\{t\("sidebar\.agentRunning"\)\} \(\$\{activity\.running\}\)`\}/,
  );
  assert.match(
    source,
    /aria-label=\{`\$\{t\("sidebar\.newSessionActivity"\)\} \(\$\{activity\.unread\}\)`\}/,
  );
});

test("does not persist an unchanged fallback title ending in whitespace", () => {
  assert.match(
    sessionItemSource,
    /const name = renameValue\.trim\(\);[\s\S]*?if \(renameValue === title \|\| name === \(session\.name \?\? ""\)\) return;/,
  );
});
test("offers the downstream context-menu hook only on a normal session row", () => {
  assert.match(sessionItemSource, /const handleContextMenu[\s\S]*?dispatchSessionRowContextMenu\(\{/);
  assert.match(
    sessionItemSource,
    /onContextMenu=\{confirmDelete \|\| renaming \? undefined : handleContextMenu\}/,
  );
});
test("manual and lifecycle refreshes bypass the server session-list cache", () => {
  assert.match(source, /force \? "\/api\/sessions\?force=1" : "\/api\/sessions"/);
  assert.match(source, /cache: "no-store"/);
  assert.match(source, /loadSessions\(isFirst, !isFirst\)/);
  assert.match(source, /onClick=\{\(\) => loadSessions\(false, true\)\}/);
  assert.match(source, /loadSessions\(false, true\);[\s\S]*?onBackgroundTaskDone/);
});

test("does not expose disk-backed actions for transient sessions", () => {
  assert.match(sessionItemSource, /if \(session\.transient\) return;/);
  // Das Menue traegt die drei Aktionen und steht nur an nicht-transienten
  // Zeilen; ohne Hover-Bedingung, damit es auf dem Telefon erreichbar ist.
  assert.match(sessionItemSource, /\{!session\.transient && \(\s*<DropdownMenu>/);
  assert.doesNotMatch(sessionItemSource, /hovered \|\| isMobile/);
});

test("Werkhalle S5: eine Liste ohne Virtuoso, Hoehenkaps und alten Filter", () => {
  assert.doesNotMatch(source, /virtuoso|Virtuoso/i);
  assert.doesNotMatch(source, /maxHeight: "40%"/);
  assert.doesNotMatch(source, /sidebar\.searchProjectsAndSessions/);
  assert.doesNotMatch(source, /className="sidebar-search"[^a-z-]/);
  assert.match(source, /className="c-pane-sessions"/);
  assert.equal((source.match(/className="c-pane-sessions"/g) ?? []).length, 1, "es gibt mehr als einen Sitzungs-Scroll");
  assert.match(source, /<BotsSection[\s\S]*?stickyHeader/);
  assert.match(source, /sidebar-plate-strip/);
  assert.match(source, /<OmpUpdateIndicator \/>/);
  assert.match(source, /sidebar\.searchButton/);
  assert.match(source, /sidebar\.paletteLabel/);
  assert.match(source, /sidebar\.workspaceSwitch/);
  assert.match(source, /sidebar\.worktreeCreate/);
});

test("Werkhalle S5: BotsSection ohne Hoehenkaps und ohne eigenen Scroll", () => {
  assert.doesNotMatch(botsSource, /maxHeight: "40%"/);
  assert.doesNotMatch(botsSource, /overflowY: "auto"/);
  assert.match(botsSource, /sidebar-plate-strip/);
  assert.match(botsSource, /minHeight: 44/);
});

test("Werkhalle S7: OmpUpdateIndicator 32px im Sidebar-Footer, nicht mehr in AppShell", () => {
  assert.match(updateSource, /className="os-btn os-btn-outline os-btn-sm"/);
  assert.match(updateSource, /width: "100%"/);
  assert.doesNotMatch(appShellSource, /OmpUpdateIndicator/);
  assert.match(source, /sidebar-footer-stack/);
  assert.match(source, /<OmpUpdateIndicator \/>/);
  assert.match(globalsCss, /\.sidebar-footer-stack\s*\{[^}]*flex-shrink: 0/s);
});

test("Noctalia-Selektion: Projekt- und Sitzungszeilen tragen keine linke Akzentkante", () => {
  const blockFor = (selector) => {
    const start = globalsCss.indexOf(selector);
    assert.notEqual(start, -1, `${selector} fehlt in globals.css`);
    const open = globalsCss.indexOf("{", start);
    const close = globalsCss.indexOf("}", open);
    assert.notEqual(open, -1, `${selector} hat keinen Regelblock`);
    return globalsCss.slice(open + 1, close);
  };

  for (const selector of [
    ".c-project-head.is-selected",
    '.p-row[aria-selected="true"]',
    '.p-content-row[aria-selected="true"]',
  ]) {
    const body = blockFor(selector);
    assert.doesNotMatch(
      body,
      /border-left(?:-color)?\s*:/,
      `${selector} traegt noch eine linke Akzentkante`,
    );
    assert.match(body, /background:\s*var\(--nt-primary-container\)/, `${selector} nutzt die tonale Akzentflaeche`);
  }
});
