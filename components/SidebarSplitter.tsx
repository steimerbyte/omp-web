"use client";

import { useCallback, useEffect, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { useI18n } from "@/hooks/useI18n";

/** Obergrenze des Session-Anteils, damit der Explorer bedienbar bleibt. */
const SPLIT_MAX_PERCENT = 85;
/** Mindesthoehe des Session-Panes in Pixeln. */
const SESSION_PANE_MIN_PX = 160;
/** Doppelklick setzt den Anteil auf den Standardwert zurueck. */
const SPLIT_DEFAULT_PERCENT = 64;

/**
 * Der kleinste erlaubte Session-Anteil fuer eine gegebene Gesamthoehe.
 *
 * Die 160-px-Mindestschwelle des Session-Panes wird in Prozent der messbaren
 * Hoehe umgerechnet: bei 400 px sind das 40 %, bei 600 px 26,67 %. Bei sehr
 * niedrigen Fenstern wuerde die Schwelle die 45-%-Obergrenze uebersteigen,
 * deshalb ist sie dort gedeckelt; ohne messbare Hoehe gilt die Untergrenze.
 */
export function splitMinPercent(heightPx: number): number {
  if (!(heightPx > 0)) return 10;
  return Math.min(45, Math.max(10, (SESSION_PANE_MIN_PX / heightPx) * 100));
}

interface SidebarSplitterProps {
  value: number;
  onChange: (value: number) => void;
  containerRef: RefObject<HTMLElement | null>;
}

/**
 * Die Trennlinie zwischen Session-Liste und Explorer-Pane.
 *
 * Sie haelt keinen eigenen Anteil: der Wert kommt vom Aufrufer, damit
 * Maus-, Doppelklick- und Tastaturwege dieselbe Quelle schreiben. Gemessen
 * wird nur die Hoehe des umgebenden Panes, fuer die dynamische Mindestgrenze.
 */
export function SidebarSplitter({ value, onChange, containerRef }: SidebarSplitterProps) {
  const { t } = useI18n();
  const [dragging, setDragging] = useState(false);
  const [containerHeight, setContainerHeight] = useState(0);

  const measure = useCallback(() => {
    const height = containerRef.current?.getBoundingClientRect().height ?? 0;
    if (height > 0) setContainerHeight(height);
  }, [containerRef]);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    const node = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (node && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => measure());
      observer.observe(node);
    }
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [measure, containerRef]);

  const minPercent = splitMinPercent(containerHeight);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    measure();
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer Capture ist eine Komfortfunktion; der Zug funktioniert auch ohne.
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.height <= 0) return;
    const raw = ((event.clientY - rect.top) / rect.height) * 100;
    onChange(Math.max(minPercent, Math.min(SPLIT_MAX_PERCENT, raw)));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {
      // Siehe oben: ohne Capture gibt es auch nichts freizugeben.
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const step = event.key === "ArrowUp" ? -4 : 4;
    onChange(Math.max(minPercent, Math.min(SPLIT_MAX_PERCENT, value + step)));
  };

  const tooltip = t("sidebar.splitTooltip", { percent: Math.round(value) });
  const roundedValue = Math.round(value);

  return (
    <div
      className={"h-splitter" + (dragging ? " is-dragging" : "")}
      role="separator"
      aria-orientation="horizontal"
      tabIndex={0}
      aria-label={t("sidebar.splitHandle")}
      aria-valuemin={Math.round(minPercent)}
      aria-valuemax={SPLIT_MAX_PERCENT}
      aria-valuenow={roundedValue}
      aria-valuetext={tooltip}
      title={tooltip}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={() => setDragging(false)}
      onDoubleClick={() => onChange(SPLIT_DEFAULT_PERCENT)}
      onKeyDown={handleKeyDown}
    >
      <span className="splitter-tip" aria-hidden="true">{tooltip}</span>
    </div>
  );
}
