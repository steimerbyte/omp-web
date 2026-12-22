"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable } from "@/components/motion/Pressable";
import { Skeleton } from "@/components/motion/Skeleton";
import { useI18n } from "@/hooks/useI18n";
import styles from "./PriorityFilterBar.module.css";
import projectControls from "./ProjectControls.module.css";
import { DEFAULT_PRIORITIES, PRIORITY_IDS, type PriorityDef } from "@/lib/projects-schema";

/**
 * The width a count occupies, in pixels.
 *
 * A count is one or two digits, and "0" is narrower than "18". Left to itself
 * each chip would be as wide as its own number, so the strip would re-flow
 * every time a count changed — filtering by a category, or the numbers
 * arriving, would make the chips slide sideways under the reader's finger.
 */
const COUNT_SLOT = 16;

/**
 * Category chips: a single row of Noctalia pills.
 *
 * Filtering is client-side over the already-loaded list: the whole dashboard
 * is one `GET`, and filtering a list of folders in memory cannot get out of
 * sync with what the server said.
 */
export function PriorityFilterBar({
  priorities,
  activeId,
  onActiveChange,
  counts,
  loading = false,
}: {
  priorities: readonly PriorityDef[];
  /** `null` = the "All" chip. */
  activeId: string | null;
  onActiveChange: (id: string | null) => void;
  counts: ReadonlyMap<string, number>;
  /**
   * The registry has not answered yet.
   *
   * While loading, every category is rendered: the project counts are not
   * known yet, so there is nothing to leave out. Once the counts are in, a
   * category with no projects is not rendered at all.
   *
   * That difference used to move the bar, and the bar used to move everything
   * under it. It no longer does: the bar is `flex-wrap: nowrap` and the chips
   * sit in a strip that scrolls sideways when they do not fit, so the bar is
   * exactly one line tall whatever the counts say.
   */
  loading?: boolean;
}) {
  const { t } = useI18n();
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  const stripRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ left: false, right: false });
  const syncFade = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const max = strip.scrollWidth - strip.clientWidth;
    const left = strip.scrollLeft > 0;
    const right = max > 1 && strip.scrollLeft < max - 1;
    setFade((current) => (current.left === left && current.right === right ? current : { left, right }));
  }, []);
  // Content width changes with the counts; border-box ResizeObserver misses that.
  useEffect(() => { syncFade(); });
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    strip.addEventListener("scroll", syncFade, { passive: true });
    window.addEventListener("resize", syncFade);
    return () => {
      strip.removeEventListener("scroll", syncFade);
      window.removeEventListener("resize", syncFade);
    };
  }, [syncFade]);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        /* `nowrap`, not `wrap`: the bar is one line whatever the data says,
           which is the whole property. The chips cannot take a second row, so
           there is nothing to reserve and nothing to jump. */
        flexWrap: "nowrap",
      }}
    >
      <div
        className={styles.stripWrap}
        data-priority-fade={fade.left && fade.right ? "both" : fade.left ? "left" : fade.right ? "right" : "none"}
      >
        <div ref={stripRef} className={styles.strip} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Chip active={activeId === null} onClick={() => onActiveChange(null)}>
            {t("projects.filter.all")} <Count loading={loading} value={total} active={activeId === null} />
          </Chip>

          {PRIORITY_IDS.map((id) => {
            const priority = priorities.find((entry) => entry.id === id);
            const count = counts.get(id) ?? 0;
            /* A category with no projects is not rendered at all. That used to
               change the row count — the defect this strip removes — and it no
               longer can, because the strip is one line and scrolls. Reserving
               a slot for it instead would trade the jump for a permanent gap. */
            if (count === 0 && !loading) return null;
            const def = priority ?? DEFAULT_PRIORITIES.find((entry) => entry.id === id);
            return (
              <Chip key={id} active={activeId === id} onClick={() => onActiveChange(id)}>
                {def?.name ?? id} <Count loading={loading} value={count} active={activeId === id} />
              </Chip>
            );
          })}
        </div>
        <span aria-hidden="true" className={`${styles.stripFade} ${styles.stripFadeLeft}`} data-visible={fade.left ? "true" : "false"} />
        <span aria-hidden="true" className={`${styles.stripFade} ${styles.stripFadeRight}`} data-visible={fade.right ? "true" : "false"} />
      </div>
    </div>
  );
}

/**
 * The number inside a chip, or a placeholder of the same size.
 *
 * One fixed slot, always, so a chip is the same width whether it holds "0" or
 * "18" and whether the number is there or still loading.
 */
function Count({
  loading,
  value,
  active,
}: {
  loading: boolean;
  value: number;
  active: boolean;
}) {
  return (
    <span
      className="os-num"
      style={{
        display: "inline-block",
        width: COUNT_SLOT,
        textAlign: "right",
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.02em",
        color: active ? "var(--nt-on-primary)" : "var(--nt-on-surface-variant)",
      }}
    >
      {loading ? <Skeleton width={COUNT_SLOT} height={10} radius={4} /> : value}
    </span>
  );
}

/**
 * One Noctalia tab: body face, tabular count. The selected chip gets the
 * global tab palette via `aria-pressed` instead of a raised plate.
 */
function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onClick={onClick}
      aria-pressed={active}
      className={`os-btn os-btn-tab os-btn-sm ${projectControls.compact}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        height: 34,
        /* The strip scrolls, so a chip is never squeezed to fit. */
        flexShrink: 0,
        whiteSpace: "nowrap",
        padding: "0 12px",
      }}
    >
      {children}
    </Pressable>
  );
}
