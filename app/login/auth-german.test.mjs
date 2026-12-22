import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as linkedom from "linkedom";

/**
 * O2: Login und Recover sind deutsch, tragen `lang="de"`, bieten 44-px-Ziele
 * und deaktivieren das Absenden bei leeren Feldern.
 *
 * Gemountet wird die echte Login-Komponente wie in
 * `login-username-prefill.test.mjs`; Recover wird statisch gerendert. Die
 * CSS-Pruefungen lesen die Module und stellen sicher, dass die 44-px-Ziele
 * und die mobilen 16-px-Eingaben nicht wieder auf 38/40 px und 13 px
 * zurueckfallen.
 */

const saved = new Map();
function install(name, value) {
  if (!saved.has(name)) {
    saved.set(name, {
      has: Object.prototype.hasOwnProperty.call(globalThis, name),
      value: globalThis[name],
    });
  }
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  if (descriptor && !descriptor.writable) return;
  globalThis[name] = value;
}

const dom = linkedom.parseHTML(`<!doctype html><html><body></body></html>`);
const fakeNavigator = { userAgent: "test", languages: ["de-DE"], language: "de-DE", platform: "linux" };

install("window", new Proxy(dom.window, {
  get(target, prop) {
    if (prop === "navigator") return fakeNavigator;
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
}));
install("document", dom.document);
install("navigator", fakeNavigator);
install("requestAnimationFrame", (cb) => setTimeout(() => cb(Date.now()), 16));
install("cancelAnimationFrame", (id) => clearTimeout(id));

for (const [name, value] of Object.entries(linkedom)) {
  if (name === "parseHTML" || name === "default") continue;
  if (typeof value === "function" && /^[A-Z]/.test(name)) install(name, value);
}
for (const name of Object.keys(dom.window)) {
  if (name === "window") continue;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  if (descriptor && !descriptor.writable) continue;
  install(name, dom.window[name]);
}
install("Event", dom.window.Event);
install("EventTarget", dom.window.EventTarget);

const fakeMatchMedia = () => ({
  matches: false,
  media: "",
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  onchange: null,
  dispatchEvent() { return false; },
});
dom.window.matchMedia = fakeMatchMedia;
install("matchMedia", fakeMatchMedia);

const computed = () => new Proxy({}, {
  get: (target, prop) => (typeof prop === "string" && prop.startsWith("get") ? () => "" : ""),
});
dom.window.getComputedStyle = computed;
install("getComputedStyle", computed);

const storage = new Map();
const localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => { storage.set(key, String(value)); },
  removeItem: (key) => { storage.delete(key); },
  clear: () => { storage.clear(); },
};
install("localStorage", localStorage);
dom.window.localStorage = localStorage;

const requests = [];
install("fetch", async (url, init) => {
  requests.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
  return {
    ok: false,
    status: 401,
    json: async () => ({ error: "Anmeldung fehlgeschlagen. Prüfen Sie das Passwort und versuchen Sie es erneut." }),
  };
});

dom.document.oninput = null;
dom.document.onchange = null;

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime");
const { default: LoginPage } = await import("./page.tsx");
const { default: RecoverPage } = await import("../recover/page.tsx");

const routerStub = { replace() {}, refresh() {}, push() {}, back() {}, forward() {}, prefetch() {} };

dom.window.HTMLElement.prototype.select = function select() {};
dom.window.HTMLElement.prototype.attachEvent = function attachEvent(type, handler) {
  this.addEventListener(type.replace(/^on/, ""), handler);
};
dom.window.HTMLElement.prototype.detachEvent = function detachEvent(type, handler) {
  this.removeEventListener(type.replace(/^on/, ""), handler);
};

const mountedRoots = [];

test.after(async () => {
  for (const root of mountedRoots.splice(0)) {
    await act(async () => { root.unmount(); });
  }
  for (const [name, previous] of saved) {
    if (previous.has) globalThis[name] = previous.value;
    else delete globalThis[name];
  }
  saved.clear();
});

async function mountLogin() {
  const container = dom.document.createElement("div");
  dom.document.body.appendChild(container);
  const root = createRoot(container);
  mountedRoots.push(root);
  await act(async () => {
    root.render(
      React.createElement(AppRouterContext.Provider, { value: routerStub }, React.createElement(LoginPage)),
    );
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });
  return container;
}

async function type(input, text) {
  await act(async () => {
    input.dispatchEvent(new dom.window.Event("focusin", { bubbles: true }));
  });
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
    setter.call(input, text);
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    input.dispatchEvent(new dom.window.Event("keyup", { bubbles: true }));
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
}

function fieldByLabel(container, pattern) {
  const label = [...container.querySelectorAll("label")]
    .find((candidate) => pattern.test(candidate.textContent ?? ""));
  assert.ok(label, `kein Feld zu ${pattern} gefunden`);
  return label.querySelector("input");
}

const loginCss = await readFile(new URL("./login.module.css", import.meta.url), "utf8");
const recoverCss = await readFile(new URL("../recover/recover.module.css", import.meta.url), "utf8");
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

function ruleBody(css, selectorPattern) {
  const clean = stripComments(css);
  const match = new RegExp(`${selectorPattern}\\s*\\{([^}]*)\\}`).exec(clean);
  assert.notEqual(match, null, `die Regel \`${selectorPattern}\` fehlt`);
  return match[1];
}

test("Login ist deutsch, lang=de und Submit bei leeren Feldern deaktiviert", async () => {
  const container = await mountLogin();
  const main = container.querySelector("main");
  assert.ok(main);
  assert.equal(main.getAttribute("lang"), "de");
  assert.match(container.textContent, /Willkommen zurück/);
  assert.match(container.textContent, /Sicherer Zugang/);

  const username = fieldByLabel(container, /Benutzername/);
  const password = fieldByLabel(container, /Passwort/);
  assert.ok(username);
  assert.ok(password);
  assert.equal(fieldByLabel(container, /Benutzername/), username, "Benutzername-Label fehlt");

  const submit = [...container.querySelectorAll("button")].find((button) => button.getAttribute("type") === "submit");
  assert.ok(submit, "kein Absende-Knopf gefunden");
  assert.equal(submit.textContent, "Anmelden");
  assert.equal(submit.disabled, true, "leere Felder muessen den Submit deaktivieren");
  assert.equal(container.querySelectorAll('button[type="submit"]:not([disabled])').length, 0);

  const forgot = container.querySelector('a[href="/recover"]');
  assert.ok(forgot);
  assert.equal(forgot.textContent, "Passwort vergessen?");

  const reveal = [...container.querySelectorAll("button")].find((button) => button.getAttribute("aria-label"));
  assert.ok(reveal, "der Anzeigen-Knopf fehlt");
  assert.equal(reveal.textContent, "Anzeigen");
  assert.equal(reveal.getAttribute("aria-label"), "Passwort anzeigen");
  assert.equal(reveal.getAttribute("aria-pressed"), "false");
  await act(async () => { reveal.click(); });
  assert.equal(reveal.textContent, "Ausblenden");
  assert.equal(reveal.getAttribute("aria-label"), "Passwort ausblenden");
  assert.equal(reveal.getAttribute("aria-pressed"), "true");
  assert.equal(password.getAttribute("type"), "text");

  assert.doesNotMatch(container.textContent, /Welcome back|Sign in|Forgot password\?|Username/);
});

test("Login zeigt die deutsche Fehlermeldung der API", async () => {
  const container = await mountLogin();
  requests.length = 0;
  await type(fieldByLabel(container, /Benutzername/), "alice");
  await type(fieldByLabel(container, /Passwort/), "wrong-password");
  const submit = container.querySelector('button[type="submit"]');
  assert.equal(submit.disabled, false);
  const form = container.querySelector("form");
  await act(async () => {
    form.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 40)); });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "/api/web-access/login");
  assert.deepEqual(requests[0].body, { username: "alice", password: "wrong-password" });
  const alert = container.querySelector('[role="alert"]');
  assert.match(alert?.textContent ?? "", /Anmeldung fehlgeschlagen/);
  assert.match(alert?.textContent ?? "", /Prüfen Sie das Passwort/);
});

test("Recover ist deutsch, lang=de und Submit bei leerem Feld deaktiviert", () => {
  const html = renderToStaticMarkup(React.createElement(RecoverPage));
  assert.match(html, /lang="de"/);
  assert.match(html, /Zugang wiederherstellen/);
  assert.match(html, /Kontowiederherstellung/);
  assert.match(html, /Wiederherstellungscode/);
  assert.match(html, /Neues Passwort/);
  assert.match(html, /Passwort bestätigen/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>Neues Passwort setzen<\/button>/);
  assert.doesNotMatch(html, /Recover access|Confirm password|Print a recovery code|Back to omp-web|Set new password/);
});

test("Auth-CSS haelt 44-px-Ziele, 16-px-Eingaben mobil, Fokus ueber --focus und Token-Farben", () => {
  for (const css of [loginCss, recoverCss]) {
    assert.match(ruleBody(css, "\\.title"), /font-family:\s*var\(--font-display\)/);
    assert.match(css, /@media\s*\(max-width:\s*640px\)\s*\{[\s\S]*\.input\s*\{\s*font-size:\s*16px;\s*\}/);
    assert.doesNotMatch(
      stripComments(css),
      /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/,
      "Auth-CSS enthaelt eine Farb-Literal statt Token",
    );
  }

  const loginControl = ruleBody(loginCss, "\\.control,\\s*\\.fieldGroup");
  assert.match(loginControl, /height:\s*44px/);
  const loginReveal = ruleBody(loginCss, "\\.reveal");
  assert.match(loginReveal, /min-width:\s*44px/);
  assert.match(loginReveal, /min-height:\s*44px/);
  const loginPrimary = ruleBody(loginCss, "\\.primary");
  assert.match(loginPrimary, /height:\s*44px/);
  const loginFocus = ruleBody(loginCss, "\\.control:focus-within,\\s*\\.fieldGroup:focus-within");
  assert.match(loginFocus, /var\(--nt-secondary\)/);
  assert.match(loginFocus, /var\(--nt-surface\)/);
  const loginDisabled = ruleBody(loginCss, "\\.primary:disabled");
  assert.match(loginDisabled, /background:\s*color-mix\(in srgb,\s*var\(--nt-primary\) 55%,\s*transparent\)/);
  assert.doesNotMatch(loginDisabled, /\bopacity\b/);

  const recoverInput = ruleBody(recoverCss, "\\.input");
  assert.match(recoverInput, /height:\s*44px/);
  assert.match(ruleBody(recoverCss, "\\.primary"), /height:\s*44px/);
  assert.match(ruleBody(recoverCss, "\\.secondary"), /height:\s*44px/);
  assert.match(ruleBody(recoverCss, "\\.input:focus"), /var\(--nt-secondary\)/);
});
