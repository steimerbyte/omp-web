import assert from "node:assert/strict";
import test from "node:test";
import * as linkedom from "linkedom";
import React, { act } from "react";
import { createJiti } from "jiti";

/**
 * Der Composer-Footer darf umbrechen, ohne seine Reihenfolge zu verlieren:
 * links Bild, Datei, Modell; rechts Thinking, Rolle, Komprimieren, Signalton,
 * Kontext. Mobil bleibt die Stapelung (Feld zuletzt) und alle Aktionen sind
 * mindestens 44x44 px gross.
 */

const dom = linkedom.parseHTML(`<!doctype html><html><body></body></html>`);
const win = dom.window;
const fakeNavigator = { userAgent: "test", languages: ["en-US"], language: "en-US", platform: "linux" };

globalThis.window = new Proxy(win, {
  get(target, prop) {
    if (prop === "navigator") return fakeNavigator;
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
globalThis.document = win.document;
globalThis.navigator = fakeNavigator;

const storage = new Map();
const localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => { storage.set(key, String(value)); },
  removeItem: (key) => { storage.delete(key); },
  clear: () => { storage.clear(); },
};
globalThis.localStorage = localStorage;
win.localStorage = localStorage;

win.HTMLElement.prototype.focus = function focus() {};
win.HTMLTextAreaElement.prototype.setSelectionRange = function setSelectionRange(start, end) {
  this.selectionStart = start;
  this.selectionEnd = end;
};
win.requestAnimationFrame = (callback) => { callback(0); return 0; };
globalThis.requestAnimationFrame = win.requestAnimationFrame;

let mobile = false;
win.matchMedia = (query) => ({
  matches: mobile && query === "(max-width: 640px)",
  media: query,
  addEventListener() {},
  removeEventListener() {},
});

globalThis.fetch = async (url) => {
  if (String(url).includes("/api/quick-phrases")) {
    return {
      ok: true,
      json: async () => ({
        exists: true,
        phrases: [
          { label: "Fix tests", text: "Fix the failing tests" },
          { label: "Explain", text: "Explain this change" },
          { label: "Review", text: "Review the diff" },
        ],
      }),
    };
  }
  return { ok: true, json: async () => ({}) };
};

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { ChatInput } = await jiti.import("./ChatInput.tsx");
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { createRoot } = await import("react-dom/client");

const mounted = [];

async function mountInput(overrides = {}) {
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push(root);
  const props = {
    onSend() {},
    onAbort() {},
    isStreaming: false,
    model: { provider: "vendor", modelId: "vendor/alpha" },
    modelList: [{ id: "vendor/alpha", name: "Alpha", provider: "vendor" }],
    modelNames: { "vendor/alpha": "Alpha" },
    onModelChange() {},
    modelRoles: [],
    thinkingLevel: "auto",
    onThinkingLevelChange() {},
    toolPreset: "default",
    onToolPresetChange() {},
    onCompact() {},
    soundEnabled: true,
    onSoundToggle() {},
    contextUsage: { percent: 42, contextWindow: 200_000, tokens: 84_000 },
    ...overrides,
  };
  await act(async () => {
    root.render(React.createElement(I18nProvider, null, React.createElement(ChatInput, props)));
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  return container;
}

test.afterEach(async () => {
  for (const root of mounted.splice(0)) await act(async () => { root.unmount(); });
  mobile = false;
});

function findAncestor(from, predicate) {
  let node = from;
  while (node && !predicate(node)) node = node.parentElement;
  assert.ok(node, "kein passender Vorfahr gefunden");
  return node;
}

function reactProps(element) {
  const key = Object.keys(element).find((name) => name.startsWith("__reactProps"));
  return key ? element[key] : null;
}

function orderedRowOf(from) {
  let node = from;
  while (node && !node.style?.order) node = node.parentElement;
  return node ?? null;
}

function css(el, camel, kebab) {
  return el.style[camel] || el.style.getPropertyValue(kebab);
}

function footerOf(container) {
  const attach = container.querySelector('[data-testid="composer-attach-file"]');
  assert.ok(attach, "der Datei-Knopf fehlt");
  if (mobile) return orderedRowOf(attach);
  return findAncestor(attach, (node) => node.style.display === "flex" && node.style.flexWrap === "wrap" && node.style.marginTop === "8px");
}

function controlsOf(container) {
  const image = container.querySelector('button[aria-label="Attach image"]');
  const file = container.querySelector('[data-testid="composer-attach-file"]');
  const model = container.querySelector('button[title*="Change model"]');
  const thinking = container.querySelector('button[aria-label="Change reasoning level"]');
  const tool = container.querySelector('button[aria-label="Change tool preset"]');
  const compact = container.querySelector('button[aria-label="Compact context"]');
  const sound = container.querySelector('button[aria-label="Disable completion sound"]');
  const meter = container.querySelector('[role="status"]');
  return { image, file, model, thinking, tool, compact, sound, meter };
}

test("Desktop bricht den Footer um und behält die Reihenfolge links/rechts", async () => {
  const container = await mountInput();
  const footer = footerOf(container);
  const controls = controlsOf(container);
  for (const [name, el] of Object.entries(controls)) assert.ok(el, `${name}-Steuerung fehlt`);

  assert.equal(footer.style.display, "flex");
  assert.equal(footer.style.flexWrap, "wrap", "der Footer darf umbrechen");
  assert.equal(footer.style.alignItems, "center");
  assert.equal(footer.style.marginTop, "8px");
  assert.equal(css(footer, "rowGap", "row-gap"), "var(--s-xs)");
  assert.equal(css(footer, "columnGap", "column-gap"), "var(--s-sm)");

  const left = controls.file.parentElement;
  assert.equal(left.style.flexWrap, "wrap", "die linke Gruppe bricht ebenfalls um");
  assert.equal(css(left, "columnGap", "column-gap"), "var(--s-xs)");
  assert.equal(css(left, "rowGap", "row-gap"), "var(--s-xs)");

  const right = findAncestor(controls.thinking, (node) => node.style.marginLeft === "auto");
  assert.equal(right.style.flexWrap, "wrap", "die rechte Gruppe bricht um");
  assert.equal(right.style.justifyContent, "flex-end");
  assert.equal(css(right, "rowGap", "row-gap"), "var(--s-xs)");
  assert.equal(css(right, "columnGap", "column-gap"), "var(--s-sm)");

  // Reihenfolge: links Bild, Datei, Modell; rechts Thinking, Rolle,
  // Komprimieren, Signalton; der Kontextmesser bleibt letztes Footer-Kind.
  const order = ["image", "file", "model", "thinking", "tool", "compact", "sound", "meter"];
  const elements = [...footer.querySelectorAll("button, [role='status']")];
  let lastIndex = -1;
  for (const name of order) {
    const index = elements.indexOf(controls[name]);
    assert.ok(index > lastIndex, `${name} steht nicht in der erwarteten Reihenfolge`);
    lastIndex = index;
  }
  assert.equal(footer.lastElementChild, controls.meter, "der Kontextmesser steht zuletzt");
  assert.equal(controls.meter.nextElementSibling, null);

  const phrases = container.querySelector('[data-testid="composer-quick-phrases"]');
  assert.ok(phrases, "Quick-Phrases fehlen");
  assert.equal(phrases.style.flexWrap, "wrap");
  assert.notEqual(phrases.style.overflowX, "auto");

  const textarea = container.querySelector("textarea");
  const anchor = footer.parentElement;
  assert.equal(anchor.style.display, "", "Desktop bleibt ein Block");
  assert.equal(textarea.parentElement.parentElement.style.order, "", "keine order auf dem Desktop");
  assert.equal(footer.parentElement.style.order, "", "keine order auf der Composer-Wurzel");
  assert.equal(orderedRowOf(controls.file), null, "keine order an der Leisten-Zeile");
});

test("mobil bleiben Stapelung, 44-px-Ziele und umbrechende Quick-Phrases erhalten", async () => {
  mobile = true;
  const container = await mountInput();
  const footer = footerOf(container);
  const controls = controlsOf(container);
  for (const [name, el] of Object.entries(controls)) assert.ok(el, `${name}-Steuerung fehlt`);

  const textarea = container.querySelector("textarea");
  const field = textarea.parentElement;
  const stack = field.parentElement.parentElement;

  assert.equal(stack.style.display, "flex");
  assert.equal(stack.style.flexDirection, "column");
  assert.equal(field.parentElement.style.order, "2", "das Textfeld bleibt zuletzt");
  assert.equal(footer.style.order, "1");
  assert.equal(footer.style.marginBottom, "8px");
  assert.equal(footer.style.marginTop, "", "kein doppelter Abstand mob");
  assert.equal(footer.style.display, "grid");

  // Die globalen 44-px-Regeln decken die Anhang-Knoepfe ab; sie stehen im DOM
  // nur mit ihrer Basisgroesse und muessen die Klasse dafuer tragen.
  assert.ok(controls.image.classList.contains("composer-attach-button"), "Bild-Knopf nutzt die globale 44-px-Regel");
  assert.ok(controls.file.classList.contains("composer-attach-button"), "Datei-Knopf nutzt die globale 44-px-Regel");

  const more = container.querySelector('button[aria-label="More controls"]');
  assert.ok(more, "der Weitere-Steuerelemente-Knopf fehlt");
  assert.equal(more.style.width, "44px");
  assert.equal(more.style.height, "44px");

  assert.equal(controls.model.style.height, "44px");
  assert.equal(controls.thinking.style.height, "44px");
  assert.equal(controls.tool.style.height, "44px");
  assert.equal(controls.compact.style.height, "44px");
  assert.equal(controls.sound.style.width, "44px");
  assert.equal(controls.sound.style.height, "44px");

  const send = [...container.querySelectorAll("button")].find((button) => button.textContent.trim() === "Send");
  assert.ok(send, "der Senden-Knopf fehlt");
  assert.equal(send.style.height, "44px");

  const phrases = container.querySelector('[data-testid="composer-quick-phrases"]');
  assert.ok(phrases, "Quick-Phrases fehlen");
  assert.equal(phrases.style.flexWrap, "wrap");
  assert.notEqual(phrases.style.overflowX, "auto");
  const phraseButtons = [...phrases.querySelectorAll("button")];
  assert.ok(phraseButtons.length > 0, "Quick-Phrase-Knoepfe fehlen");
  for (const button of phraseButtons) {
    assert.equal(button.style.minHeight, "", "Höhe kommt aus .os-btn-sm und dem Touch-Fallback");
    assert.equal(button.style.padding, "", "Padding kommt aus der Noctalia-Größe");
    assert.ok(button.className.includes("max-[900px]:min-h-[44px]"), "Fallback unter 900 px bleibt erhalten");
    assert.ok(button.classList.contains("os-btn"), "Quick-Phrase nutzt die Noctalia-Button-Basis");
    assert.ok(button.classList.contains("os-btn-outline"), "Quick-Phrase ist ein Outline-Button");
    assert.ok(button.classList.contains("os-btn-sm"), "Quick-Phrase ist ein kleiner Button");
    assert.equal(button.style.fontFamily, "", "keine Inline-Typografie");
    assert.equal(button.style.fontSize, "", "keine Inline-Typografie");
    assert.equal(button.style.fontWeight, "", "keine Inline-Typografie");
    assert.equal(button.style.letterSpacing, "", "keine Inline-Typografie");
    assert.equal(button.style.lineHeight, "", "keine Inline-Typografie");
    assert.equal(button.style.textTransform, "", "keine Inline-Typografie");
    assert.equal(button.style.background, "", "kein Inline-Hover-Hintergrund");
    assert.equal(button.style.borderColor, "", "kein Inline-Hover-Rahmen");
    const handlers = reactProps(button);
    assert.equal(handlers?.onMouseEnter, undefined, "Hover kommt aus den Noctalia-Klassen");
    assert.equal(handlers?.onMouseLeave, undefined);
    assert.ok(handlers?.onClick, "Quick-Phrase-Knopf reagiert auf Klick");
    await act(async () => {
      handlers.onClick({ currentTarget: button });
    });
  }
  for (const phrase of ["Fix the failing tests", "Explain this change", "Review the diff"]) {
    assert.ok(textarea.value.includes(phrase), `Quick-Phrase "${phrase}" wird eingefügt`);
  }

  assert.ok(controls.meter, "der Kontextmesser fehlt mobil");
  assert.equal(controls.meter.parentElement.style.minHeight, "44px");
});
