"use client";

import { Pressable } from "@/components/motion/Pressable";
import { Skeleton } from "@/components/motion/Skeleton";
import { useI18n } from "@/hooks/useI18n";
import styles from "./PriorityFilterBar.module.css";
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
 * Category chips: a single row of rectangular, mono-labelled plates.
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
      <div className={styles.strip} style={{ display: "flex", alignItems: "center", gap: 6 }}>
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
        fontWeight: 400,
        letterSpacing: "0.6px",
        color: active ? "var(--accent)" : "var(--text-dim)",
      }}
    >
      {loading ? <Skeleton width={COUNT_SLOT} height={10} radius={0} /> : value}
    </span>
  );
}

/**
 * One rectangular chip in the OpenScale grammar: 1px hairline, radius 0,
 * mono uppercase name, tabular count. The active chip is a raised white-alpha
 * fill with a 2px mint top edge — the "selected plate" mark, never a pill.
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
      className="max-[900px]:min-h-[44px]"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        height: 30,
        /* The strip scrolls, so a chip is never squeezed to fit. */
        flexShrink: 0,
        whiteSpace: "nowrap",
        padding: "0 10px",
        fontSize: 11,
        fontFamily: "var(--font-mono)",
        fontWeight: 500,
        letterSpacing: "0.6px",
        textTransform: "uppercase",
        borderRadius: 0,
        cursor: "pointer",
        border: `1px solid ${active ? "var(--border-strong)" : "var(--border)"}`,
        background: active ? "rgba(237, 237, 237, 0.06)" : "transparent",
        boxShadow: active ? "inset 0 2px 0 var(--accent)" : "none",
        color: active ? "var(--text)" : "var(--text-muted)",
      }}
    >
      {children}
    </Pressable>
  );
}
