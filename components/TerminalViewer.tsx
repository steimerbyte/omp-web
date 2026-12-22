"use client";

import { useEffect, useRef, useState } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { useTheme } from "@/hooks/useTheme";
import { Enter } from "./motion/Enter";
import { Shimmer } from "./motion/Shimmer";

interface Props {
  terminalId: string;
  onExit?: () => void;
}

interface ConnectedEvent {
  cols: number;
  rows: number;
  cwd: string;
}

// Minimal JSON codec: the server emits output as a base64-ish array of byte
// values (see app/api/terminal/[id]/stream/route.ts) so we do not have to
// worry about control characters splitting the SSE payload.
function decodeOutput(arr: number[]): string {
  const bytes = Uint8Array.from(arr);
  return new TextDecoder("utf-8").decode(bytes);
}

// A ResizeObserver ticks on every layout change; one POST per tick starved the
// input POSTs in dev (measured: ten resizes per mount).
const RESIZE_DEBOUNCE_MS = 150;
// FitAddon clamps at 2 columns / 1 row, so a panel that is not laid out (or is
// 1 px wide during StrictMode's double mount, measured) fits to that sentinel.
// A terminal below these thresholds is not a measured panel and must not open
// the stream: the replay would be painted into ~2 columns and the later refit
// cannot put the prompt back.
const MIN_READY_COLS = 20;
const MIN_READY_ROWS = 5;
// One hung input POST would block every later keystroke (dev measured 1.0–3.1 s
// per POST, up to 15 s). After this the request is aborted and the chain goes on.
const INPUT_TIMEOUT_MS = 15_000;

/**
 * Ab wann eine gefittete Geometrie ein gemessenes Panel ist.
 *
 * `false` heisst: das ist FitAddons Kleinstwert (2 Spalten / 1 Zeile) oder ein
 * Panel mitten im Layout, kein Terminal, in das man den Verlauf schreiben darf.
 */
export function isMeasuredTerminal(cols: number, rows: number): boolean {
  return cols >= MIN_READY_COLS && rows >= MIN_READY_ROWS;
}

export function TerminalViewer({ terminalId, onExit }: Props) {
  const { isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const [status, setStatus] = useState<"connecting" | "running" | "exited" | "error">("connecting");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Die gefittete Geometrie, wie sie an die PTY gemeldet wurde — die
  // Plattenleiste und die Statuszeile zeigen sie wie im Mock (`80×24`).
  const [size, setSize] = useState<{ cols: number; rows: number } | null>(null);
  // Die Statuszeile zeigt den Exit-Code wie im Mock (`EXIT 0`); die Route
  // schickt ihn im `exit`-Ereignis (app/api/terminal/[id]/stream/route.ts).
  const [exitCode, setExitCode] = useState<number | null>(null);
  // Mirrors `status` for the `es.onerror` handler below, which needs the
  // current value but must not be a reason to tear the terminal down. Reading
  // state directly inside a long-lived listener would need `status` in the
  // dependency list, and that would dispose and rebuild the whole xterm
  // instance on every connecting → running → exited transition, wiping the
  // scrollback each time. The ref is written wherever the state is set.
  const statusRef = useRef(status);

  // A new terminal starts without the previous one's geometry and exit code.
  // Declared before the xterm effect so the fresh size it reports wins.
  useEffect(() => {
    setExitCode(null);
    setSize(null);
  }, [terminalId]);

  useEffect(() => {
    if (!containerRef.current) return;

    // Geist Mono ist 0,6 em breit: 13 px ergeben die 7,8-px-Zelle, mit der
    // `terminalSpawnCols` in TerminalDropdown rechnet.
    const term = new XTerm({
      fontFamily: '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: 13,
      lineHeight: 1.3,
      cursorBlink: true,
      convertEol: false,
      allowProposedApi: true,
      scrollback: 5000,
      // Noctalia terminal roles, dark and light: warm bark well, oat ink,
      // lantern-gold accent, muted botanical ANSI accents.
      theme: isDark
        ? {
            background: "#16130B",
            foreground: "#E9E2D4",
            cursor: "#DCC66E",
            cursorAccent: "#16130B",
            selectionBackground: "#4B4739",
            selectionForeground: "#CDC6B4",
            black: "#4B4739",
            red: "#FFB4AB",
            green: "#DCC66E",
            yellow: "#D2C6A1",
            blue: "#AAD0B2",
            magenta: "#BECE7F",
            cyan: "#E6BEAA",
            white: "#CDC6B4",
            brightBlack: "#969080",
            brightRed: "#FFCBC5",
            brightGreen: "#F4D657",
            brightYellow: "#E6D7A3",
            brightBlue: "#ACE5BA",
            brightMagenta: "#CAE171",
            brightCyan: "#F0CCE7",
            brightWhite: "#E9E2D4",
          }
        : {
            background: "#FFF9EE",
            foreground: "#1E1B13",
            cursor: "#6E5D0E",
            cursorAccent: "#FFF9EE",
            selectionBackground: "#EAE2CF",
            selectionForeground: "#4B4739",
            black: "#EAE2CF",
            red: "#BA1A1A",
            green: "#6E5D0E",
            yellow: "#675E40",
            blue: "#44664E",
            magenta: "#87720B",
            cyan: "#7E7250",
            white: "#4B4739",
            brightBlack: "#7C7767",
            brightRed: "#A5000C",
            brightGreen: "#5E4F00",
            brightYellow: "#4D5430",
            brightBlue: "#265A3A",
            brightMagenta: "#766300",
            brightCyan: "#726335",
            brightWhite: "#1E1B13",
          },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(containerRef.current);
    termRef.current = term;
    fitRef.current = fit;

    // `script(1)` besitzt die PTY-Master-Seite, also kann der Server sie nicht
    // umgroessen (siehe TerminalManager.resize). Das Panel bestimmt trotzdem
    // die Anzeige: fit() auf den Container, dann die gefittete Groesse melden —
    // einmal pro Aenderung, nicht pro Tick.
    const reportSize = () => {
      setSize((prev) => prev && prev.cols === term.cols && prev.rows === term.rows
        ? prev
        : { cols: term.cols, rows: term.rows });
    };
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let sentSize = "";
    const sendResize = (cols: number, rows: number) => {
      const size = `${cols}x${rows}`;
      // Unter der Messgrenze ist die Geometrie xterms Kleinstwert, keine
      // gemessene Panelgroesse — die darf nicht beim Server landen.
      if (cols < MIN_READY_COLS || rows < MIN_READY_ROWS || size === sentSize) return;
      sentSize = size;
      fetch(`/api/terminal/${encodeURIComponent(terminalId)}/resize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cols, rows }),
      }).catch(() => undefined);
    };

    // Jeder Tastendruck war ein eigener POST; ohne Reihenfolge kam
    // "echo verify" bei 250 ms pro Zeichen als "yehco veirfy" an (gemessen).
    // Die Bytes sind ein Strom, also wird auch so gesendet: genau ein POST
    // gleichzeitig, der naechste erst nach seiner Antwort. Ein Fehler bricht
    // die Kette nicht ab — sonst ginge jedes spaetere Zeichen still verloren —
    // und wird nur einmal gemeldet, weil eine tote Verbindung sonst pro
    // Zeichen eine Zeile schriebe.
    let inputChain = Promise.resolve();
    let inputFailed = false;
    const sendInput = (data: string) => {
      inputChain = inputChain.then(async () => {
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), INPUT_TIMEOUT_MS);
        try {
          const response = await fetch(`/api/terminal/${encodeURIComponent(terminalId)}/input`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data }),
            signal: abort.signal,
          });
          if (!response.ok) throw new Error(`input POST answered ${response.status}`);
        } catch (error) {
          if (!inputFailed) {
            inputFailed = true;
            console.warn("[terminal] input POST failed; later keystrokes are still sent", error);
          }
        } finally {
          clearTimeout(timer);
        }
      });
    };
    const inputDisposable = term.onData((data) => sendInput(data));

    let eventSource: EventSource | null = null;
    const connect = () => {
      if (eventSource) return;
      const es = new EventSource(`/api/terminal/${encodeURIComponent(terminalId)}/stream`);
      eventSource = es;
      esRef.current = es;

      es.addEventListener("connected", (event: MessageEvent) => {
        try {
          const payload = JSON.parse(event.data) as ConnectedEvent;
          // Der Server schickt den Verlauf, bevor live weiterfliesst (siehe
          // TerminalManager.attach). Ein Reconnect bekaeme ihn sonst ein zweites
          // Mal auf den alten Bildschirm — also beginnt der Bildschirm leer und
          // der Verlauf ist die einzige Quelle.
          term.reset();
          fitIfMeasured();
          reportSize();
          // Der Spawn hat die PTY schon auf diese Groesse gesetzt (stty in
          // TerminalManager.spawn); nur eine Abweichung ist ein POST wert.
          sentSize = `${payload.cols}x${payload.rows}`;
          sendResize(term.cols, term.rows);
        } catch {
          // ignore
        }
        setStatus("running");
      });

      es.addEventListener("output", (event: MessageEvent) => {
        try {
          const arr = JSON.parse(event.data) as number[];
          term.write(decodeOutput(arr));
        } catch {
          // ignore malformed chunks
        }
      });

      // Die Exit-Zeile schreibt bereits der Manager in den Byte-Strom; ein
      // zweites `term.write` hier haette sie doppelt gezeigt.
      const handleExit = (event: Event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as { exitCode?: unknown };
          if (typeof payload.exitCode === "number") setExitCode(payload.exitCode);
        } catch {
          // Ohne JSON bleibt es bei "exited"; die Exit-Zeile im Strom nennt den Code.
        }
        setStatus("exited");
        onExit?.();
      };
      es.addEventListener("exit", handleExit);

      es.onerror = () => {
        // EventSource reconnects automatically on transient errors. If the
        // server explicitly closed the stream (terminal killed) the readyState
        // is CLOSED and we should surface that.
        if (es.readyState === EventSource.CLOSED) {
          if (statusRef.current === "running") {
            setStatus("error");
            setErrorMessage("Stream closed by server");
          }
        }
      };
    };

    // Erst den Vorschlag pruefen, dann fitten: `fit()` selbst ruft
    // `term.resize()` mit FitAddons `Math.max(2, …)`, sobald das Panel noch
    // keine Breite hat (1-px-Panel aus StrictModes doppeltem Mount, gemessen).
    // Ein solcher Resize zerlegt eine bereits gezeichnete Zeile im Puffer —
    // gemessen `[s` statt des 31 Zeichen langen Prompts, und ein spaeterer
    // Refit holt sie nicht zurueck (gemessen: 62 -> 61 Spalten togglen
    // korrumpiert die Zeile; ein Reattach malt sie neu). Also wird unterhalb
    // der Messgrenze gar nicht gefittet und nicht verbunden; der
    // ResizeObserver kommt wieder, sobald das Layout steht.
    const fitIfMeasured = () => {
      const proposal = fit.proposeDimensions();
      if (!proposal || !isMeasuredTerminal(proposal.cols, proposal.rows)) return false;
      fit.fit();
      // Der Strom oeffnet erst, wenn die Geometrie wirklich am Terminal steht
      // — in diese Spalten wird der Verlauf geschrieben.
      return isMeasuredTerminal(term.cols, term.rows);
    };

    const resizeObserver = new ResizeObserver(() => {
      if (fitIfMeasured()) {
        reportSize();
        connect();
      }
      clearTimeout(resizeTimer ?? undefined);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        sendResize(term.cols, term.rows);
      }, RESIZE_DEBOUNCE_MS);
    });
    if (fitIfMeasured()) {
      reportSize();
      connect();
    }
    resizeObserver.observe(containerRef.current);

    return () => {
      clearTimeout(resizeTimer ?? undefined);
      inputDisposable.dispose();
      resizeObserver.disconnect();
      eventSource?.close();
      esRef.current = null;
      term.dispose();
      termRef.current = null;
    };
  }, [terminalId, isDark, onExit]);

  // Keep the ref in step with the state without pulling `status` back into the
  // effect above. Runs after every render, which is what makes the ref current
  // by the time the next `es.onerror` fires.
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const headLabel = status === "connecting"
    ? "Connecting…"
    : status === "exited"
      ? "Process exited"
      : status === "error"
        ? "Stream error"
        : [terminalId, size ? `${size.cols}×${size.rows}` : null].filter(Boolean).join(" · ");
  const statusToken = status === "running"
    ? "running"
    : status === "exited"
      ? exitCode === null ? "exited" : `EXIT ${exitCode}`
      : status === "connecting"
        ? "connecting…"
        : errorMessage ?? "error";

  return (
    <Enter
      direction="down"

      style={{
        position: "relative",
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        background: "var(--tool-bg)",
        border: "1px solid var(--border-strong)",
        overflow: "hidden",
      }}
    >
      {/* Plattenleiste: Session · Groesse links, Live-Punkt rechts (Mock). */}
      <div className="os-plate-strip" style={{ flexShrink: 0, height: 32, justifyContent: "space-between" }}>
        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textTransform: "none" }}>
          {headLabel}
        </span>
        <span
          aria-label={status}
          title={status}
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: status === "running" ? "var(--accent)" : status === "error" ? "var(--danger)" : status === "exited" ? "var(--text-dim)" : "var(--warning)",
            flexShrink: 0,
          }}
        />
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 0, overflow: "hidden" }}>
        <div ref={containerRef} style={{ position: "absolute", inset: 0, padding: "10px 12px" }} />
        {/* The one wafer per screen, at the panel boundary, above the opaque
         * xterm canvas (which would hide it) and under the pointer. */}
        <div className="os-wafer" aria-hidden="true" style={{ width: 300, height: 140, right: -90, bottom: 10, opacity: 0.1 }} />
        {status === "connecting" && (
          <Shimmer
            radius={0}
            style={{
              position: "absolute",
              bottom: 12,
              right: 12,
              fontSize: 10,
              padding: "2px 8px",
              border: "1px solid var(--border)",
              background: "var(--bg-subtle)",
              color: "var(--text-muted)",
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.6px",
              textTransform: "uppercase",
              pointerEvents: "none",
              zIndex: 5,
            }}
          >
            connecting…
          </Shimmer>
        )}
      </div>
      {/* Statuszeile: Zustand links, Encoding · Groesse rechts (Mock). Kein
       * Shimmer auf exited/error — die sind final, nicht wartend. */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          height: 26,
          padding: "0 12px",
          flexShrink: 0,
          borderTop: "1px solid var(--border)",
          background: "var(--bg-subtle)",
          fontFamily: "var(--font-mono)",
          fontSize: 10,
          fontWeight: 500,
          letterSpacing: "0.6px",
          textTransform: "uppercase",
          color: "var(--text-dim)",
        }}
      >
        <span
          className="os-num"
          style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: status === "error" ? "var(--danger)" : status === "running" ? "var(--text-muted)" : "var(--text-dim)" }}
        >
          {statusToken}
        </span>
        <span className="os-num" style={{ flexShrink: 0 }}>
          UTF-8{size ? ` · ${size.cols}×${size.rows}` : ""}
        </span>
      </div>
    </Enter>
  );
}
