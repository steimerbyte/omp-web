"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { OmpWordmark } from "@/components/OmpWordmark";
import { AnimationProvider } from "@/components/motion/AnimationProvider";
import styles from "./recover.module.css";

/**
 * Password recovery, reachable without credentials.
 *
 * The page cannot let anyone in on its own. Asking for a code makes the server
 * print one on its own console — the terminal omp-web is running in — so
 * completing the flow proves the person driving it can see that machine. See
 * `app/api/web-access/recovery/route.ts`.
 */

const MIN_PASSWORD_LENGTH = 8;

type Stage = "idle" | "code-sent" | "done";

export default function RecoverPage() {
  const [stage, setStage] = useState<Stage>("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const post = useCallback(async (body: Record<string, unknown>) => {
    const response = await fetch("/api/web-access/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json() as { ok?: boolean; expiresAt?: number; error?: string };
    if (!response.ok || data.error) throw new Error(data.error ?? `Wiederherstellung fehlgeschlagen (HTTP ${response.status}).`);
    return data;
  }, []);

  const requestCode = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await post({ action: "request" });
      setExpiresAt(data.expiresAt ?? null);
      setStage("code-sent");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }, [post]);

  const completeRecovery = useCallback(async () => {
    if (password !== confirmation) {
      setError("Die beiden Passwörter stimmen nicht überein.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await post({ action: "complete", code, password });
      setCode("");
      setPassword("");
      setConfirmation("");
      setStage("done");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }, [code, confirmation, password, post]);

  const canSubmit = !busy
    && code.trim().length > 0
    && password.length >= MIN_PASSWORD_LENGTH
    && password === confirmation;

  return (
    <AnimationProvider>
      <main className={`${styles.page} dot-field`} lang="de">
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
            <p className={`os-eyebrow ${styles.eyebrow}`}>Kontowiederherstellung</p>
            <h1 className={styles.title}>Zugang wiederherstellen</h1>
          </div>

          <div className={`${styles.plateFrame} os-corner-ticks`}>
            <div className={styles.card}>
              <div className={`os-plate-strip ${styles.strip}`}>
                <span className={`os-eyebrow ${styles.eyebrow}`}>Wiederherstellung</span>
              </div>

              <div className={styles.body}>
                {stage === "done" ? (
                  <>
                    <p className={styles.lead}>
                      Das Passwort wurde geändert und der Passwortzugang ist wieder aktiv. Öffnen Sie omp-web und
                      melden Sie sich mit dem Benutzernamen <code>omp</code> und Ihrem neuen Passwort an.
                    </p>
                    <Link className={styles.primary} href="/">Zurück zu omp-web</Link>
                  </>
                ) : (
                  <>
                    <p className={styles.lead}>
                      omp-web speichert Ihr Passwort als Hash und kann es nicht zurücklesen. Um ein neues zu setzen,
                      druckt es einen einmaligen Wiederherstellungscode <strong>auf seiner eigenen Konsole</strong> —
                      dem Terminal, in dem omp-web läuft. Lesen Sie den Code dort und geben Sie ihn unten ein.
                    </p>
                    <p className={styles.aside}>
                      Kein Terminal zur Hand? Führen Sie stattdessen <code>omp-web --reset-password</code> auf diesem
                      Rechner aus.
                    </p>

                    <button
                      type="button"
                      className={`${styles.secondary} os-corner-ticks`}
                      disabled={busy}
                      onClick={() => void requestCode()}
                    >
                      {busy
                        ? "Wird angefordert…"
                        : stage === "code-sent"
                          ? "Weiteren Code senden"
                          : "Wiederherstellungscode drucken"}
                    </button>

                    {stage === "code-sent" && (
                      <p className={styles.notice}>
                        Ein Wiederherstellungscode wurde auf der Serverkonsole ausgegeben
                        {expiresAt ? ` und ist gültig bis ${new Date(expiresAt).toLocaleTimeString("de-DE")}` : ""}.
                      </p>
                    )}

                    <label className={styles.field}>
                      <span>Wiederherstellungscode</span>
                      <input
                        className={styles.input}
                        value={code}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="XXXX-XXXX-XXXX"
                        disabled={busy}
                        onChange={(event) => setCode(event.target.value)}
                      />
                    </label>
                    <label className={styles.field}>
                      <span>Neues Passwort</span>
                      <input
                        className={styles.input}
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        disabled={busy}
                        onChange={(event) => setPassword(event.target.value)}
                      />
                    </label>
                    <label className={styles.field}>
                      <span>Passwort bestätigen</span>
                      <input
                        className={styles.input}
                        type="password"
                        autoComplete="new-password"
                        value={confirmation}
                        disabled={busy}
                        onChange={(event) => setConfirmation(event.target.value)}
                        onKeyDown={(event) => { if (event.key === "Enter" && canSubmit) void completeRecovery(); }}
                      />
                    </label>

                    {error && (
                      <p className={styles.error} role="alert" aria-live="polite">{error}</p>
                    )}

                    <button
                      type="button"
                      className={styles.primary}
                      disabled={!canSubmit}
                      onClick={() => void completeRecovery()}
                    >
                      {busy && stage === "code-sent" ? "Wird gesetzt…" : "Neues Passwort setzen"}
                    </button>
                  </>
                )}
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
