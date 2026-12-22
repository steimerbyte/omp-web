import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as linkedom from "linkedom";
import React, { act } from "react";
import { createJiti } from "jiti";
import { restoreLinkedomPrototypesOnExit } from "../lib/test-linkedom.mjs";

/**
 * The Models tab inside Settings: the provider column is a third modal column
 * only while `data-has-providers="true"` is on DialogContent (Models tab, not
 * search, not Themes); its selection drives the content column; phones get
 * the compact Models row and 12-px nav labels; admin sees 21 nav entries in
 * order, non-admin 20 without Accounts.
 */

const dom = linkedom.parseHTML("<!doctype html><html><body></body></html>");
const win = dom.window;
restoreLinkedomPrototypesOnExit(win);
const nav = { userAgent: "test", languages: ["en-US"], language: "en-US", platform: "linux" };
win.getComputedStyle = () => new Proxy({}, { get: (_t, p) => (typeof p === "string" && p.startsWith("get") ? () => "" : "0px") });
let activeElement = win.document.body;
Object.defineProperty(win.document, "activeElement", {
  get: () => (activeElement?.isConnected === false ? win.document.body : activeElement),
  configurable: true,
});
function setActiveElement(element) {
  activeElement = element;
}
win.HTMLElement.prototype.focus = function focus() {
  const tag = this.tagName;
  if (!(tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA" || tag === "A" || tag === "SELECT") && !this.hasAttribute("tabindex")) return;
  setActiveElement(this);
};
win.matchMedia = () => ({ matches: false, media: "", addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false });
globalThis.window = new Proxy(win, {
  get(target, prop) {
    if (prop === "navigator") return nav;
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
globalThis.document = win.document;
globalThis.navigator = nav;
globalThis.matchMedia = win.matchMedia;
win.Element.prototype.scrollIntoView = () => {};
win.HTMLElement.prototype.scrollIntoView = () => {};
for (const [name, value] of Object.entries(linkedom)) {
  if (name === "parseHTML" || name === "default") continue;
  if (typeof value === "function" && /^[A-Z]/.test(name)) globalThis[name] = value;
}
globalThis.Event = win.Event;
globalThis.EventTarget = win.EventTarget;
win.document.oninput = null;

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => { storage.set(key, String(value)); },
  removeItem: (key) => { storage.delete(key); },
  clear: () => storage.clear(),
};
win.localStorage = globalThis.localStorage;

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
const { SettingsConfig } = await jiti.import("./SettingsConfig.tsx");
const { I18nProvider } = await jiti.import("../hooks/useI18n.tsx");
const { TooltipProvider } = await jiti.import("./ui/tooltip.tsx");
const { createRoot } = await import("react-dom/client");

const CWD = "/home/alice/workspace/demo";
const SESSION = "session-1";
const css = readFileSync(new URL("./SettingsConfig.module.css", import.meta.url), "utf8");

const ALL_TABS = [
  { id: "appearance", label: "Appearance", groups: [] },
  { id: "model", label: "Model", groups: [] },
  { id: "interaction", label: "Interaction", groups: [] },
  { id: "context", label: "Context", groups: [] },
  { id: "memory", label: "Memory", groups: [] },
  { id: "files", label: "Files", groups: [] },
  { id: "shell", label: "Shell", groups: [] },
  { id: "tools", label: "Tools", groups: [] },
  { id: "tasks", label: "Tasks", groups: [] },
  { id: "providers", label: "Providers", groups: [] },
];

const EXPECTED_NAV = [
  "Models", "Themes", "Skills", "Plugins", "MCP", "Access", "Accounts",
  "Quick phrases", "Scheduled tasks", "Chat", "Animations",
  ...ALL_TABS.map((tab) => tab.label),
];

const PALETTE = {
  name: "Default",
  colorScheme: "dark",
  variables: { "--bg": "#000", "--accent": "#f00", "--bg-panel": "#111", "--border": "#222", "--text": "#fff", "--text-muted": "#aaa" },
};

const MODELS_CONFIG = {
  providers: {
    "demo-gateway": {
      baseUrl: "https://demo.example/v1",
      api: "openai-completions",
      models: [
        { id: "demo-pro", name: "Demo Pro", reasoning: true },
        { id: "demo-mini", name: "Demo Mini" },
      ],
    },
    "second-gateway": {
      baseUrl: "https://second.example/v1",
      api: "openai-completions",
      models: [{ id: "second-pro", name: "Second Pro" }],
    },
  },
};

const OAUTH_PROVIDERS = [
  { id: "anthropic", name: "Anthropic (Claude)", usesCallbackServer: false, loggedIn: true },
  { id: "github-copilot", name: "GitHub Copilot", usesCallbackServer: true, loggedIn: false },
];

const API_KEY_PROVIDERS = [
  { id: "openai", displayName: "OpenAI API", configured: true, modelCount: 3 },
  { id: "gemini", displayName: "Gemini", configured: false, modelCount: 0 },
];

const ROLES = [
  {
    role: "default",
    tag: "DEF",
    name: "Default",
    builtin: true,
    hidden: false,
    source: "global",
    selector: "demo-gateway/demo-pro:high",
    resolved: { provider: "demo-gateway", modelId: "demo-pro" },
  },
  {
    role: "smol",
    name: "Fast",
    builtin: true,
    hidden: false,
    source: "default",
    warning: "No model assigned",
  },
];

const MODELS = {
  modelList: [
    { id: "demo-pro", name: "Demo Pro", provider: "demo-gateway" },
    { id: "second-pro", name: "Second Pro", provider: "second-gateway" },
  ],
  thinkingLevels: {
    "demo-gateway:demo-pro": ["low", "high"],
  },
};

function settingsResponse() {
  return {
    tabs: ALL_TABS,
    fields: [
      { path: "theme.dark", tab: "appearance", group: "Theme", label: "Dark theme", description: "Dark mapping", type: "select", value: "default", defaultValue: "default", options: [{ value: "default", label: "Default" }] },
      { path: "theme.light", tab: "appearance", group: "Theme", label: "Light theme", description: "Light mapping", type: "select", value: "default", defaultValue: "default", options: [{ value: "default", label: "Default" }] },
    ],
    availableThemes: [{ name: "default", colorScheme: "dark" }],
    theme: {
      names: { dark: "default", light: "default" },
      palettes: { dark: PALETTE, light: { ...PALETTE, name: "Light", colorScheme: "light" } },
    },
  };
}

function json(body, ok = true, status = 200) {
  return { ok, status, json: async () => body };
}

function reactProps(element) {
  const key = Object.keys(element).find((name) => name.startsWith("__reactProps"));
  return key ? element[key] : null;
}

async function mount({ initialSection = "models", isAdmin = true, locale = "en", cwd = CWD, sessionId = SESSION } = {}) {
  win.document.body.innerHTML = "";
  const calls = [];
  const originalFetch = globalThis.fetch;
  if (locale) win.localStorage.setItem("pi-locale", locale);
  else win.localStorage.removeItem("pi-locale");
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : String(input?.url ?? input);
    const call = { url, method: init.method ?? "GET", body: init.body ? JSON.parse(String(init.body)) : null };
    calls.push(call);
    if (url.startsWith("/api/whoami")) return json({ user: { username: isAdmin ? "admin" : "guest", isAdmin } });
    if (url.startsWith("/api/settings") && call.method === "GET") return json(settingsResponse());
    if (url.startsWith("/api/settings")) return json({ value: call.body?.value });
    if (url.startsWith("/api/theme")) return json(settingsResponse().theme);
    if (url.startsWith("/api/models-config")) return json(MODELS_CONFIG);
    if (url.startsWith("/api/auth/providers")) return json({ providers: OAUTH_PROVIDERS });
    if (url.startsWith("/api/auth/all-providers")) return json({ providers: API_KEY_PROVIDERS });
    if (url.startsWith("/api/model-roles")) return json({ roles: ROLES });
    if (url.startsWith("/api/models")) return json(MODELS);
    if (url.startsWith("/api/mcp")) return json({ user: null, project: null });
    if (url.startsWith("/api/display-settings")) return json({ hideThinkingBlock: false });
    return json({});
  };
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(I18nProvider, null,
      React.createElement(TooltipProvider, null,
        React.createElement(SettingsConfig, {
          cwd,
          sessionId,
          initialSection,
          onClose: () => calls.push({ url: "close" }),
          onModelsChanged: () => calls.push({ url: "models-changed" }),
          onReloaded: () => calls.push({ url: "reloaded" }),
        }))));
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)); });
  return {
    container: win.document.body,
    calls,
    async unmount() { await act(async () => { root.unmount(); }); globalThis.fetch = originalFetch; },
  };
}

function button(container, text) {
  return [...container.querySelectorAll("button")].find((node) => (node.textContent ?? "").trim() === text);
}

function navEntries(container) {
  return [...container.querySelectorAll("nav button")].map((node) => (node.textContent ?? "").trim());
}

async function click(element) {
  assert.ok(element, "Ziel-Element fehlt");
  await act(async () => { element.click(); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 15)); });
}

async function typeInto(element, value) {
  assert.ok(element, "Eingabefeld fehlt");
  await act(async () => {
    const prototype = element.tagName === "TEXTAREA" ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
    reactProps(element)?.onChange?.({ target: element, currentTarget: element, preventDefault() {}, stopPropagation() {} });
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 25)); });
}

/** The declaration block of the first rule for `selector` (comments stripped). */
function ruleText(source, selector) {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = withoutComments.match(new RegExp(`(?:^|[},])\\s*${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(match, `${selector} fehlt in SettingsConfig.module.css`);
  return match[1];
}

function declaration(body, property) {
  const match = body.match(new RegExp(`(?:^|;)\\s*${property}\\s*:([^;]+)`));
  return match ? match[1].trim() : undefined;
}

test("the Models tab is the only tab with data-has-providers and its provider column", async () => {
  const { container, unmount } = await mount({ initialSection: "models" });

  const dialog = container.querySelector('[data-has-providers="true"]');
  assert.ok(dialog, "Models-Tab muss DialogContent mit data-has-providers=\"true\" markieren");
  const aside = container.querySelector("[data-settings-providers]");
  assert.ok(aside, "die Provider-Spalte fehlt im Models-Tab");
  assert.match(aside.textContent, /Models/);
  assert.match(aside.textContent, /~\/\.omp\/agent\/models\.yml/);
  const panel = aside.querySelector('[data-models-provider-panel="settings"]');
  assert.ok(panel, "die extrahierte ModelsProviderPanel-Komponente muss in der Spalte stehen");
  assert.ok(panel.querySelector('[data-provider-row="demo-gateway"]'), "demo-gateway fehlt");
  assert.ok(panel.querySelector('[data-provider-row="second-gateway"]'), "second-gateway fehlt");
  assert.match(panel.querySelector('[data-provider-row="demo-gateway"]').textContent, /\/\/ demo-gateway/,
    "der aktive Provider traegt den //-Kicker der Settings-Spalte");
  assert.ok(panel.querySelector('[data-oauth-provider="anthropic"]'), "aktiver OAuth-Provider fehlt");
  assert.ok(panel.querySelector('[data-apikey-provider="openai"]'), "aktiver API-Key-Provider fehlt");
  assert.ok(container.querySelector("[data-models-mobile-head]"), "die mobile Models-Zeile fehlt im DOM");
  assert.match(container.querySelector("main").textContent, /Save to/);

  await click(button(container, "Themes"));
  assert.equal(container.querySelector("[data-has-providers]"), null,
    "Themes darf kein data-has-providers tragen");
  assert.equal(container.querySelector("[data-settings-providers]"), null,
    "die Provider-Spalte darf nur im Models-Tab gemountet sein");
  assert.equal(container.querySelector("[data-models-mobile-head]"), null,
    "die mobile Models-Zeile gehoert nur zum Models-Tab");

  await unmount();

  // Search inside the Models tab is not the Models tab: no provider column.
  const searching = await mount({ initialSection: "models" });
  assert.ok(searching.container.querySelector("[data-settings-providers]"));
  await typeInto(searching.container.querySelector('input[placeholder="Search /settings"]'), "demo");
  assert.equal(searching.container.querySelector("[data-has-providers]"), null,
    "waehrend der Suche darf data-has-providers nicht gesetzt sein");
  assert.equal(searching.container.querySelector("[data-settings-providers]"), null,
    "waehrend der Suche verschwindet die Provider-Spalte");
  await searching.unmount();
});

test("the Models grid is attribute-gated in CSS and resets to 96 px on mobile", () => {
  const base = declaration(ruleText(css, ".withRail"), "grid-template-columns");
  assert.equal(base.split(/\s+(?![^(]*\))/).length, 2);
  assert.equal(
    declaration(ruleText(css, '.withRail[data-has-providers="true"]'), "grid-template-columns"),
    "248px 212px minmax(0, 1fr)",
  );

  const mobileStart = css.indexOf("@media (max-width: 760px)");
  assert.notEqual(mobileStart, -1);
  const touchStart = css.indexOf("@media (max-width: 768px)", mobileStart);
  const mobile = css.slice(mobileStart, touchStart === -1 ? undefined : touchStart);
  assert.equal(
    declaration(ruleText(mobile, '.withRail[data-has-providers="true"]'), "grid-template-columns"),
    "96px minmax(0, 1fr)",
  );
  assert.equal(declaration(ruleText(mobile, ".providerColumn"), "display"), "none");
  assert.equal(declaration(ruleText(css, ".modelsMobileHead"), "display"), "none");
  assert.equal(declaration(ruleText(mobile, ".modelsMobileHead"), "display"), "flex");
  assert.equal(declaration(ruleText(mobile, ".content [data-models-intro]"), "display"), "none");
});

test("provider and model rows in the provider column drive the content column", async () => {
  const { container, unmount } = await mount({ initialSection: "models" });

  // Roles is the default selection; clicking a provider swaps the content.
  assert.match(container.querySelector("main").textContent, /Model roles/);
  await click(container.querySelector('[data-provider-row="demo-gateway"]'));
  const providerName = () => container.querySelector('input[placeholder="provider-name"]');
  const baseUrl = () => container.querySelector('input[placeholder="https://api.example.com/v1"]');
  assert.equal(providerName()?.value, "demo-gateway", "Provider-Klick muss ProviderDetail zeigen");
  assert.equal(baseUrl()?.value, "https://demo.example/v1");
  assert.equal(container.querySelector('[data-provider-row="demo-gateway"]').getAttribute("data-active"), "true");

  await click(container.querySelector('[data-provider-row="second-gateway"]'));
  assert.equal(providerName()?.value, "second-gateway", "Provider-Wechsel muss den Inhalt wechseln");
  assert.equal(baseUrl()?.value, "https://second.example/v1");
  assert.equal(container.querySelector('[data-provider-row="demo-gateway"]').getAttribute("data-active"), null);
  assert.equal(container.querySelector('[data-provider-row="second-gateway"]').getAttribute("data-active"), "true");

  // Model row selection shows ModelDetail for that model.
  await click(container.querySelector('[data-model-row="second-gateway/second-pro"]'));
  assert.equal(container.querySelector('input[placeholder="model-id"]')?.value, "second-pro");
  assert.equal(container.querySelector('[data-model-row="second-gateway/second-pro"]').getAttribute("data-active"), "true");

  // + Model appends to that provider and selects the new model row.
  await click(container.querySelector('[data-add-model="second-gateway"]'));
  assert.equal(container.querySelector('input[placeholder="model-id"]')?.value, "");
  assert.equal(container.querySelector('[data-model-row="second-gateway/1"]')?.getAttribute("data-active"), "true");

  // Managed rows share the same selection contract.
  await click(container.querySelector('[data-oauth-provider="anthropic"]'));
  assert.match(container.querySelector("main").textContent, /Subscription/);
  await click(container.querySelector('[data-apikey-provider="openai"]'));
  assert.match(container.querySelector("main").textContent, /API Key/);

  await unmount();
});

test("the mobile Models row sits above the content and content starts with the save scope", async () => {
  const { container, unmount } = await mount({ initialSection: "models", locale: "de" });

  const main = container.querySelector("main");
  const mobileHead = main.querySelector("[data-models-mobile-head]");
  assert.ok(mobileHead, "die kompakte Models-Zeile fehlt");
  assert.match((mobileHead.textContent ?? "").replace(/\s+/g, " "), /Modelle ~\/\.omp\/agent\/models\.yml/,
    "mobil erscheint „Modelle ~/.omp/agent/models.yml“");
  assert.equal(main.firstElementChild, mobileHead, "die mobile Zeile steht ganz oben im Models-Content");

  const content = mobileHead.nextElementSibling;
  assert.ok(content, "Content-Spalte hinter der mobilen Zeile fehlt");
  const intro = content.querySelector("[data-models-intro]");
  assert.ok(intro, "das Intro der ModelRolesPanel muss fuer den Mobile-Hide markiert sein");
  assert.match(content.textContent, /Speichern in/, "der Models-Inhalt beginnt mit der Speichern-in-Zeile");
  assert.match(content.textContent, /Model-Rollen/);

  await unmount();
});

test("admin sees all 21 nav entries in order; non-admin sees 20 without Accounts", async () => {
  const admin = await mount({ initialSection: "themes", isAdmin: true });
  assert.deepEqual(navEntries(admin.container), EXPECTED_NAV,
    "die Reihenfolge der 21 Eintraege (11 Core + 10 SETTING_TABS) muss erhalten bleiben");
  assert.equal(navEntries(admin.container).length, 21);
  await admin.unmount();

  const guest = await mount({ initialSection: "themes", isAdmin: false });
  assert.deepEqual(navEntries(guest.container), EXPECTED_NAV.filter((label) => label !== "Accounts"),
    "Nicht-Admins sehen 20 Eintraege ohne Accounts");
  assert.equal(navEntries(guest.container).length, 20);
  assert.equal(navEntries(guest.container).includes("Accounts"), false);
  await guest.unmount();
});
