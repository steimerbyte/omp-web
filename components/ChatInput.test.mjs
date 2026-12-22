import assert from "node:assert/strict";
import test from "node:test";
import * as linkedom from "linkedom";
import React, { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createJiti } from "jiti";

/**
 * A DOM for the one mounted test at the end of this file (the preset menu
 * after a lock). The static-markup tests above it render on the server and
 * never touch these globals; `useIsMobile` guards every window access behind
 * `window.matchMedia`, so a browser-like window changes nothing for them.
 * The setup mirrors `ChatInput.unit.test.mjs`.
 */
const dom = linkedom.parseHTML(`<!doctype html><html><body></body></html>`);
const fakeNavigator = { userAgent: "test", languages: ["en-US"], language: "en-US", platform: "linux" };
// linkedom rebuilds `window.navigator` on each access and its methods read
// state off `this`, so functions are bound and only navigator is replaced.
globalThis.window = new Proxy(dom.window, {
  get(target, prop) {
    if (prop === "navigator") return fakeNavigator;
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
globalThis.document = dom.document;
globalThis.navigator = fakeNavigator;

const storage = new Map();
const localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => { storage.set(key, String(value)); },
  removeItem: (key) => { storage.delete(key); },
  clear: () => { storage.clear(); },
};
globalThis.localStorage = localStorage;
dom.window.localStorage = localStorage;

globalThis.CSS = { supports: () => true, registerProperty: () => {} };
globalThis.fetch = async (url) => ({
  ok: true,
  json: async () => (String(url).includes("/api/quick-phrases") ? { phrases: [] } : {}),
});

const jiti = createJiti(import.meta.url, {
  jsx: { runtime: "automatic" },
  tsconfigPaths: true,
});
const { ChatInput, ModelErrorBanner, ModelScopeWarningBanner, canRestoreUserMessage, filterModelOptions, getUserMessageText, getUserMessageDraftImages } = await jiti.import("./ChatInput.tsx");
const { clearDraft, getDraft, mergeRestoredSubmissionDraft, mergeRestoredSubmissionText, rekeyDraft, setDraft } = await jiti.import("../lib/draft-store.ts");
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { createRoot } = await import("react-dom/client");

test("renders the upstream model error", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ModelErrorBanner, {
        error: "Invalid models.json schema:\nproviders.custom.models.0.id must not be empty",
      }),
    ),
  );

  assert.match(html, /role="alert"/);
  assert.match(html, /Model error/);
  assert.match(html, /providers\.custom\.models\.0\.id must not be empty/);
});

test("does not render an empty model error", () => {
  assert.equal(renderToStaticMarkup(React.createElement(I18nProvider, null, React.createElement(ModelErrorBanner, { error: null }))), "");
});

test("renders enabledModels scope warnings", () => {
  const html = renderToStaticMarkup(
    React.createElement(ModelScopeWarningBanner, {
      warnings: ['No models match pattern "ghost-gateway/*"'],
    }),
  );

  assert.match(html, /Model scope warning/);
  assert.match(html, /ghost-gateway/);
  assert.equal(renderToStaticMarkup(React.createElement(ModelScopeWarningBanner, { warnings: [] })), "");
});

test("keeps the model selector visible when a model error leaves no options", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ChatInput, {
        onSend() {},
        onAbort() {},
        onModelChange() {},
        isStreaming: false,
        modelError: "Invalid models.json schema",
        modelList: [],
        modelNames: {},
      }),
    ),
  );

  // Die Beschriftung faellt auf den Katalog zurueck, nicht auf Englisch im Markup.
  assert.match(html, />No available models</);
  assert.match(html, /title="No available models"/);
});

/**
 * Waehrend die Modellliste laedt, sitzt an ihrer Stelle ein Platzhalter.
 *
 * Der Waehler erschien bisher erst mit der ersten Liste, die untere Leiste
 * wuchs also mit, sobald sie ankam — und der Composer darueber rutschte mit.
 * Geprueft wird die reservierte Groesse des 40-px-Ausloesers, nicht die
 * Klasse des Platzhalters.
 */
test("the model picker reserves its 40-px slot while the list loads", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ChatInput, {
        onSend() {},
        onAbort() {},
        onModelChange() {},
        isStreaming: false,
        modelList: [],
        modelNames: {},
      }),
    ),
  );

  assert.doesNotMatch(html, /title="No available models"/, "vor der ersten Liste gibt es keinen irrefuehrenden Knopf");
  assert.match(html, /aria-hidden="true"[^>]*style="[^"]*height:\s*40px/, "ein 40-px-Platzhalter haelt die Zeile");
});

/**
 * Das `<button>` des Modell-Ausloesers, als Zeichenkette.
 *
 * Die Attribute stehen in Renderreihenfolge, nicht in der Reihenfolge des
 * Quelltexts — `disabled` kommt vor `title`. Ein Test, der beides in einer
 * bestimmten Ordnung erwartet, prueft die Serialisierung statt das Verhalten.
 * Deshalb wird das ganze Tag herausgeschnitten und darin gesucht.
 */
function modelTriggerTag(html) {
  const titleAt = html.search(/title="[^"]*(Change|Switching) model"/);
  assert.ok(titleAt > 0, "der Modell-Ausloeser ist gerendert");
  const start = html.lastIndexOf("<button", titleAt);
  const end = html.indexOf(">", titleAt);
  return html.slice(start, end + 1);
}

test("shows the optimistic model while a switch is pending and keeps the trigger usable", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ChatInput, {
        onSend() {},
        onAbort() {},
        onModelChange() {},
        isStreaming: false,
        model: { provider: "deepseek", modelId: "deepseek-v4-flash" },
        modelList: [{ provider: "deepseek", id: "deepseek-v4-flash", name: "DeepSeek V4 Flash" }],
        modelSwitching: true,
      }),
    ),
  );

  const tag = modelTriggerTag(html);
  assert.match(tag, /title="DeepSeek V4 Flash — Switching model"/, "der Titel nennt den Namen, nicht nur die Aktion");
  assert.match(tag, /aria-busy="true"/);
  assert.doesNotMatch(
    tag,
    /disabled=""/,
    "der Ausloeser bleibt waehrend eines Wechsels bedienbar — ein Klick wird gebucht, nicht verworfen",
  );
  assert.match(html, />DeepSeek V4 Flash</);
  assert.doesNotMatch(html, /animation:\s*spin/, "der Spinner kommt aus components/motion, nicht aus einem Inline-Keyframe");
});

test("a running turn does not lock the model trigger either", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ChatInput, {
        onSend() {},
        onAbort() {},
        onModelChange() {},
        isStreaming: true,
        model: { provider: "deepseek", modelId: "deepseek-v4-flash" },
        modelList: [{ provider: "deepseek", id: "deepseek-v4-flash", name: "DeepSeek V4 Flash" }],
      }),
    ),
  );

  assert.doesNotMatch(
    modelTriggerTag(html),
    /disabled=""/,
    "die SDK laesst den Wechsel waehrend eines Laufs ausdruecklich zu (agent-session.d.ts:1122-1130)",
  );
});

test("filters model options by name and id", () => {
  const options = [
    { provider: "ollama", modelId: "qwen3:latest", name: "Qwen 3" },
    { provider: "anthropic", modelId: "claude-sonnet-4-6", name: "Claude Sonnet 4.6" },
    { provider: "openai", modelId: "gpt-5.4", name: "GPT-5.4" },
  ];

  assert.deepEqual(filterModelOptions(options, "QWEN"), [options[0]]);
  assert.deepEqual(filterModelOptions(options, "claude-sonnet"), [options[1]]);
  assert.equal(filterModelOptions(options, "OpenAI").length, 0);
  assert.equal(filterModelOptions(options, "anthropic/claude").length, 0);
  assert.equal(filterModelOptions(options, "missing").length, 0);
  assert.equal(filterModelOptions(options, "  "), options);
});

test("restores text and base64 images when editing a user message", () => {
  const message = {
    role: "user",
    content: [
      { type: "text", text: "Review this image @src/example.ts " },
      { type: "image", source: { type: "base64", media_type: "image/png", data: "AQID" } },
    ],
  };

  assert.equal(getUserMessageText(message), "Review this image @src/example.ts ");
  assert.deepEqual(getUserMessageDraftImages(message), [
    { data: "AQID", mimeType: "image/png" },
  ]);
});

test("restores legacy flat image entries when editing a user message", () => {
  const message = {
    role: "user",
    content: [
      { type: "image", data: "AQID", mimeType: "image/jpeg" },
    ],
  };

  assert.deepEqual(getUserMessageDraftImages(message), [
    { data: "AQID", mimeType: "image/jpeg" },
  ]);
});

test("does not restore a historical message over a pending image attachment", () => {
  assert.equal(canRestoreUserMessage("", 0, 0), true);
  assert.equal(canRestoreUserMessage("", 1, 0), false);
  assert.equal(canRestoreUserMessage("", 0, 1), false);
  assert.equal(canRestoreUserMessage("draft", 0, 0), false);
});

test("restores a cleared submission using the queued React state", () => {
  let value = "failed submission";
  const updates = [
    () => "",
    (current) => mergeRestoredSubmissionText("failed submission", current),
  ];

  for (const update of updates) value = update(value);

  assert.equal(value, "failed submission");
  assert.equal(
    mergeRestoredSubmissionText("failed submission", "new draft"),
    "failed submission\n\nnew draft",
  );
  assert.equal(
    mergeRestoredSubmissionText("failed submission", "failed submission"),
    "failed submission\n\nfailed submission",
  );
});

test("keeps a failed first submission recoverable across a composer remount", () => {
  const image = { data: "AQID", mimeType: "image/png" };
  const restored = mergeRestoredSubmissionDraft(
    "failed submission",
    [image],
    "",
    [],
  );

  assert.deepEqual(restored, {
    value: "failed submission",
    images: [image],
  });
  assert.deepEqual(
    mergeRestoredSubmissionDraft("failed submission", [image], "new draft", []),
    {
      value: "failed submission\n\nnew draft",
      images: [image],
    },
  );
});

test("preserves duplicate image attachments when restoring a submission", () => {
  const image = { data: "AQID", mimeType: "image/png" };
  const restored = mergeRestoredSubmissionDraft("", [image, image], "", [image]);

  assert.deepEqual(restored.images, [image, image, image]);
});

test("moves a provisional new-session draft to the real session key", () => {
  const provisionalKey = "new:/tmp/rekey-test";
  const sessionKey = "session-rekey-test";
  clearDraft(provisionalKey);
  clearDraft(sessionKey);
  setDraft(provisionalKey, { value: "queued while preflight ran", images: [] });

  assert.deepEqual(rekeyDraft(provisionalKey, sessionKey), {
    value: "queued while preflight ran",
    images: [],
  });
  assert.equal(getDraft(provisionalKey), null);
  assert.deepEqual(getDraft(sessionKey), {
    value: "queued while preflight ran",
    images: [],
  });

  clearDraft(sessionKey);
});

test("rekey keeps a synchronously restored draft when React state is still empty", () => {
  const provisionalKey = "new:/tmp/rekey-race";
  const sessionKey = "session-rekey-race";
  clearDraft(provisionalKey);
  clearDraft(sessionKey);
  setDraft(provisionalKey, { value: "restored before state flush", images: [] });

  assert.deepEqual(
    rekeyDraft(provisionalKey, sessionKey, { value: "", images: [] }),
    { value: "restored before state flush", images: [] },
  );
  assert.equal(getDraft(provisionalKey), null);
  assert.deepEqual(getDraft(sessionKey), {
    value: "restored before state flush",
    images: [],
  });

  clearDraft(sessionKey);
});

test("renders compact errors above the input as a wrapping alert", () => {
  const error = "Compaction failed: OpenAI API error (403): <html>request forbidden</html>";
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ChatInput, {
        onSend() {},
        onAbort() {},
        onCompact() {},
        isStreaming: false,
        compactError: error,
      }),
    ),
  );

  assert.match(html, /role="alert"/);
  assert.match(html, /Compaction failed: OpenAI API error/);
  assert.match(html, /&lt;html&gt;request forbidden&lt;\/html&gt;/);
  assert.match(html, /white-space:pre-wrap/);
  assert.ok(html.indexOf('role="alert"') < html.indexOf("<textarea"));
});

test("shows context occupancy and warning state", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ChatInput, {
        onSend() {},
        onAbort() {},
        isStreaming: false,
        contextUsage: { tokens: 100_000, contextWindow: 128_000, percent: 78 },
      }),
    ),
  );

  assert.match(html, /role="status"/);
  assert.match(html, /data-context-level="warning"/);
  assert.match(html, /100k \/ 128k/);
  assert.match(html, /78%/);
  assert.match(html, /Context window is getting full/);
});
test("keeps the context indicator visible before usage is available", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ChatInput, {
        onSend() {},
        onAbort() {},
        isStreaming: false,
      }),
    ),
  );

  assert.match(html, /role="status"/);
  assert.match(html, /data-context-available="false"/);
  // Der Zaehler bleibt sichtbar, zeigt aber keine Platzhalter mehr:
  // unbekannte Werte werden weggelassen statt als "?" gerendert.
  assert.doesNotMatch(html, /\? \/ \?/);
  assert.doesNotMatch(html, />\?</);
});

/**
 * Der Preset-Ausloeser einer gemounteten Eingabe.
 *
 * Die `aria-label` wechselt mit der Sperre — "Change tool preset" im
 * Normalzustand, der Vibe-Name gesperrt —, deshalb wird ueber beide gesucht.
 */
function presetTrigger(container) {
  const button = [...container.querySelectorAll("button")].find((candidate) => {
    const label = candidate.getAttribute("aria-label") ?? "";
    return label === "Change tool preset" || label === "Vibe mode";
  });
  assert.ok(button, "der Preset-Ausloeser ist gerendert");
  return button;
}

/** Die Zeilen des geoeffneten Menues: die Zeile fuer das volle Preset. */
function presetMenuRows(container) {
  return [...container.querySelectorAll("button")]
    .filter((candidate) => (candidate.textContent ?? "").trim().startsWith("full")).length;
}

/**
 * Der React-Handler eines Knotens.
 *
 * linkedom und React DOM 19 stellen ein `dispatchEvent` auf einem Button
 * nicht gemeinsam zu (dem Ziel fehlt die Fiber), deshalb wird derselbe
 * Handler ueber die React-Props gerufen — wie in
 * `ChatInput.enter-gesture.test.mjs`.
 */
function reactOnClick(element) {
  const key = Object.keys(element).find((candidate) => candidate.startsWith("__reactProps"));
  assert.ok(key, "kein React-Props-Objekt am Ausloeser");
  return element[key].onClick;
}

/**
 * Ein Preset-Menue, das eine fremde Sitzung sperrt.
 *
 * Der Ausloeser wird waehrend der Sperre deaktiviert; waere das Menue nur
 * visuell ausgeblendet, stuende es nach dem Entsperren wieder offen, obwohl
 * niemand es geoeffnet hat. Geprueft wird deshalb der Zustand nach
 * auf → sperren → entsperren: keine Zeilen und kein Hover-Hintergrund.
 */
test("a preset lock closes the menu and unlocking does not bring it back", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const render = (vibeEnabled) => root.render(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ChatInput, {
        onSend() {},
        onAbort() {},
        onModelChange() {},
        modelList: [],
        modelNames: {},
        toolPreset: "default",
        onToolPresetChange() {},
        vibeEnabled,
      }),
    ),
  );

  await act(async () => { render(false); });
  assert.equal(presetMenuRows(container), 0, "das Menue ist anfangs zu");

  await act(async () => { reactOnClick(presetTrigger(container))({}); });
  assert.equal(presetMenuRows(container), 1, "ein Klick oeffnet das Menue");
  assert.ok(presetTrigger(container).classList.contains("is-active"), "der offene Ausloeser ist aktiv markiert");

  await act(async () => { render(true); });
  assert.equal(presetMenuRows(container), 0, "die Sperre schliesst das Menue");
  assert.notEqual(presetTrigger(container).getAttribute("disabled"), null, "der Ausloeser ist gesperrt");
  assert.ok(!presetTrigger(container).classList.contains("is-active"), "der gesperrte Ausloeser ist nicht aktiv");

  await act(async () => { render(false); });
  assert.equal(presetMenuRows(container), 0, "nach dem Entsperren bleibt das Menue zu");
  assert.ok(!presetTrigger(container).classList.contains("is-active"), "der geschlossene Ausloeser ist nicht aktiv");
});
