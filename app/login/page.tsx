"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { OmpWordmark } from "@/components/OmpWordmark";
import { AnimationProvider } from "@/components/motion/AnimationProvider";
import styles from "./login.module.css";

/**
 * Sign-in, reached from `proxy.ts` when a locked server turns away a navigation.
 *
 * The page posts the credential to `/api/web-access/login`, which sets an
 * `httpOnly` session cookie, and then hands the browser back to `/`.
 *
 * The username field starts empty, deliberately. It used to be pre-filled with
 * `omp`, on the grounds that every single-user deployment signs in with that
 * name and one keystroke is cheaper than typing it. The pre-fill was wrong on
 * its own terms: it named one account on a server that has several, to a
 * visitor who had to clear it before typing their own, and it put a value in
 * a field that is also the browser's `autoComplete="username"` key — so the
 * field looked filled to the person and to anything reading the DOM while it
 * had never been chosen. The server still resolves an omitted name to the
 * configured single-user default (`getExpectedUsername()`), so an empty field
 * is a valid request; the field itself is simply no longer second-guessing the
 * visitor. `app/login/login-username-prefill.test.mjs` holds the mount-time
 * value at empty.
 */

export default function LoginPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped on every rejected attempt so the CSS animation restarts. React
  // re-uses a node whose class did not change, so re-adding the same class
  // would be a no-op and the shake would only ever play once.
  const [rejected, setRejected] = useState(0);

  /**
   * The one focus path into the password field, shared by the mount effect and
   * by the rejection path so both land in the same place.
   *
   * `select()` is not decoration. Chrome and Edge restore an autofilled
   * password with the caret at the end of the value, so a visitor who arrives
   * on a form the browser already knows would type into the middle of the
   * stored secret instead of replacing it. Selecting the whole value makes the
   * first keystroke overwrite, which is what "type your password" should mean.
   *
   * Stable across renders because it closes over the ref only — that is what
   * lets the effect below carry it as its only dependency and still run once.
   */
  const focusPassword = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, []);

  /**
   * Focus after the mount, not through `autoFocus`.
   *
   * `autoFocus` fires once, during React's commit. This effect has to run again
   * on every rejection (see below), so the mount is just its first run — one
   * path for both moments instead of two mechanisms. Focus still lands after
   * the commit, which is where a focusable target exists; the card itself has
   * no entrance any more (the scanline on `::after` is the page's only motion),
   * so there is no opacity/blur window to survive either.
   *
   * The same effect re-runs whenever `rejected` changes, which is what puts
   * the caret back after a failed attempt. It used to stay on the submit
   * button — the button is keyed by `rejected`, so it remounts on every
   * rejection and the browser drops focus to the body — and the next try cost
   * an extra click on the field before the first character could go in.
   *
   * Deliberately depends on nothing that changes while typing: `busy`,
   * `error`, `password`, `username` and `revealed` all churn during a normal
   * attempt, and re-stealing focus on any of them would fight the visitor for
   * the caret.
   */
  useEffect(() => {
    focusPassword();
  }, [focusPassword, rejected]);

  const signIn = useCallback(async () => {
    if (username.length === 0 || password.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/web-access/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null) as { error?: string } | null;
        setError(data?.error ?? `Anmeldung fehlgeschlagen (HTTP ${response.status}).`);
        setRejected((count) => count + 1);
        return;
      }
      // `replace` so the browser Back button does not return to a login form
      // that is already satisfied.
      router.replace("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }, [password, router, username]);

  return (
    <AnimationProvider>
      <main className={`${styles.page} dot-field`} lang="de">
        {/* Ein Wafer pro Seite, hinter der Platte; `translate`/`rotate` stehen
            getrennt von `transform`, damit die 26-s-Atmung des Utils ihre
            eigene Achse behaelt. */}
        <div className={`os-wafer ${styles.wafer}`} aria-hidden="true" />
        <div className={styles.rails} aria-hidden="true" />

        <div className={styles.frame}>
          <header className={styles.top}>
            <OmpWordmark
              markSize={18}
              labelStyle={{ fontFamily: "var(--font-serif)", fontSize: 18, fontWeight: 400, letterSpacing: "0.01em" }}
            />
            <span className={styles.topMeta}>Local · No telemetry</span>
          </header>

          <div className={styles.hero}>
            <p className={`os-eyebrow ${styles.eyebrow}`}>Single operator instance</p>
            <h1 className={styles.title}>Willkommen zurück</h1>
            <p className={styles.lead}>
              omp-web ist gesperrt. Melden Sie sich mit dem konfigurierten Benutzernamen und Passwort an.
            </p>
          </div>

          {/* Kein `Reveal`: die Platte betritt nichts, sie ist da. Die eine
              Bewegung der Seite ist die Scanline auf `::after` — eine
              Animation, ein Element, und nichts, womit ein
              Inline-`transform` kollidieren könnte. Die Eck-Klammern sitzen
              auf dem Rahmen, nicht auf der geclippten Platte. */}
          <div className={`${styles.plateFrame} os-corner-ticks`}>
            <div className={`${styles.card} ${styles.scanline}`}>
              <div className={`os-plate-strip ${styles.strip}`}>
                <span className={`os-eyebrow ${styles.eyebrow}`}>Sicherer Zugang</span>
                <span className={styles.stripStatus} aria-hidden="true">
                  <span className="os-live-dot" />
                </span>
              </div>

              <div className={styles.body}>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void signIn();
                  }}
                >
                  <label className={styles.field}>
                    <span>Benutzername</span>
                    <div className={styles.fieldGroup}>
                      <input
                        className={styles.input}
                        type="text"
                        autoComplete="username"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        value={username}
                        disabled={busy}
                        onChange={(event) => setUsername(event.target.value)}
                      />
                    </div>
                  </label>

                  <label className={styles.field}>
                    <span>Passwort</span>
                    <div className={styles.control}>
                      <input
                        ref={inputRef}
                        className={styles.input}
                        type={revealed ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        disabled={busy}
                        onChange={(event) => setPassword(event.target.value)}
                      />
                      <button
                        type="button"
                        className={styles.reveal}
                        aria-label={revealed ? "Passwort ausblenden" : "Passwort anzeigen"}
                        aria-pressed={revealed}
                        onClick={() => {
                          setRevealed((current) => !current);
                          // Toggling visibility is a read of the value, so the
                          // same helper as everywhere else: the caret goes back
                          // to the password instead of staying on the toggle,
                          // and the text is ready to be replaced by the next
                          // keystroke.
                          focusPassword();
                        }}
                      >
                        {revealed ? "Ausblenden" : "Anzeigen"}
                      </button>
                    </div>
                  </label>

                  <p className={styles.error} role="alert" aria-live="polite">
                    {error ?? ""}
                  </p>

                  <button
                    type="submit"
                    key={rejected}
                    className={error ? `${styles.primary} ${styles.rejected}` : styles.primary}
                    disabled={busy || username.length === 0 || password.length === 0}
                  >
                    {busy ? "Anmeldung läuft…" : "Anmelden"}
                  </button>
                </form>

                <p className={styles.aside}>
                  <Link href="/recover">Passwort vergessen?</Link>
                </p>
              </div>
            </div>
          </div>

          <footer className={styles.foot}>
            <span>Einzelplatzinstanz</span>
            <span>Keine Telemetrie · nur lokale Sitzungen</span>
          </footer>
        </div>
      </main>
    </AnimationProvider>
  );
}
