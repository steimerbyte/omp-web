"use client";

import { Skeleton } from "@/components/motion/Skeleton";
import { useI18n } from "@/hooks/useI18n";
import { PROJECT_CARD_HEIGHT, ProjectCard } from "./ProjectCard";
import { PRIORITY_IDS, type PriorityColorValue, type PriorityDef, type ProjectView } from "@/lib/projects-schema";

/**
 * The card grid, in ONE place.
 *
 * The real grid and the loading skeleton both lay their cards out with this
 * string, so the column count cannot drift apart between the wait and the
 * answer.
 *
 * `auto-fill` rather than `auto-fit` on purpose: `auto-fit` collapses the
 * empty tracks, so a group with two cards in a four-column grid would stretch
 * those two across the whole width and the cards would change size with the
 * number of projects in their group.
 */
const CARD_GRID_TEMPLATE = "repeat(auto-fill, minmax(300px, 1fr))";

/**
 * The gap between two cards, and between a group header and its cards.
 *
 * Both grids, for the same reason as `CARD_GRID_TEMPLATE`: two numbers that
 * can drift apart are two numbers that will.
 */
const CARD_GRID_GAP = 12;
const GROUP_GAP = 11;
const GROUP_HEADER_HEIGHT = 19.5;

/**
 * The height of one card.
 *
 * Not declared here. It is `PROJECT_CARD_HEIGHT` from `ProjectCard.tsx`, the
 * card that actually has that height, so the placeholder reserves the box the
 * card declares rather than a number copied out of a comment — and
 * `components/projects/ProjectCard.path-order.test.mjs` holds the two to
 * the same value.
 */
const CARD_HEIGHT = PROJECT_CARD_HEIGHT;

/**
 * The card grid, grouped by category.
 *
 * Server-deaf: it receives finished `ProjectView` objects and renders them. It
 * fetches nothing and owns no data, which is what lets the whole dashboard
 * reload from one place and keeps every card a pure function of its props.
 *
 * The grouping follows `PRIORITY_IDS`, not the order the array happens to
 * arrive in — the order *is* the taxonomy, and a server that returned them
 * shuffled must not reshuffle the user's screen.
 *
 * ### Why there is no second, sidebar-shaped list here
 *
 * An earlier draft exported a `ProjectListRow` for a "by urgency" list in the
 * session sidebar. It was never rendered anywhere, and it is gone rather than
 * wired up: the sidebar has its own project list built from the session list,
 * not from this registry, so a second entry point would need the projects
 * again — a second `GET /api/projects`, a second load state, and a second
 * answer to "which projects exist" that could disagree with the dashboard's.
 */
export function ProjectGrid({
  projects,
  priorities,
  sizeError,
  onTodosChange,
  onOpen,
  onDelete,
}: {
  projects: readonly ProjectView[];
  priorities: readonly PriorityDef[];
  /**
   * The last poll of the sizes failed.
   *
   * The cards have to say so themselves: a card that waits for a number
   * which is not coming has to name the reason, not sit on "Measuring..."
   * for two minutes.
   */
  sizeError?: boolean;
  onTodosChange: (root: string, openTodos: number) => void;
  onOpen: (project: ProjectView) => void;
  onDelete: (project: ProjectView) => void;
}) {
  const { t } = useI18n();

  if (projects.length === 0) {
    return (
      <div
        className="omp-card"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          padding: "52px 24px",
          maxWidth: 620,
          margin: "28px auto 0",
          width: "100%",
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: "-0.01em",
            lineHeight: 1.2,
            color: "var(--nt-on-surface)",
          }}
        >
          {t("projects.empty")}
        </div>
        <div style={{ fontSize: 13.5, lineHeight: 1.6, color: "var(--nt-on-surface-variant)", maxWidth: "56ch" }}>
          {t("projects.emptyHint")}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      {PRIORITY_IDS.map((id) => {
        const group = projects.filter((project) => project.priority === id);
        if (group.length === 0) return null;
        const priority = priorities.find((entry) => entry.id === id);

        return (
          <section key={id} style={{ display: "flex", flexDirection: "column", gap: GROUP_GAP }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                minHeight: GROUP_HEADER_HEIGHT,
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.07em",
                  textTransform: "uppercase",
                  color: "var(--nt-on-surface-variant)",
                }}
              >
                {priority?.name ?? id}
              </h2>
              <span
                className="os-num"
                style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--nt-on-surface-variant)" }}
              >
                {group.length}
              </span>
              <span style={{ flex: 1, height: 1, background: "var(--nt-outline-variant)" }} />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: CARD_GRID_TEMPLATE,
                gap: CARD_GRID_GAP,
              }}
            >
              {group.map((project) => (
                <ProjectCard
                  key={project.root}
                  project={project}
                  priorityColor={(priority?.colorValue ?? "var(--nt-on-surface-variant)") as PriorityColorValue}
                  priorityName={priority?.name ?? id}
                  sizeError={sizeError}
                  onTodosChange={onTodosChange}
                  onOpen={onOpen}
                  onDelete={onDelete}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/**
 * The loading placeholder.
 *
 * Blocks rather than a spinner, because the answer's shape is known: a grid of
 * cards, one group per priority. Every dimension here comes from the same
 * constants the real grid uses — the column rule, the gap, the group header
 * height and the card height — so the placeholder stands where the cards
 * will stand.
 *
 * What it does NOT know is how many groups there will be: `priorities` is
 * empty until the same response that brings the projects arrives. The *first*
 * group is the part that does not move; anything past it moves because the
 * answer was longer than the placeholder.
 */
export function ProjectGridSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} style={{ display: "flex", flexDirection: "column", gap: GROUP_GAP }}>
          <Skeleton width={140} height={GROUP_HEADER_HEIGHT} radius={0} />
          <div
            style={{
              display: "grid",
              // the real grid's rule, not a column count of its own
              gridTemplateColumns: CARD_GRID_TEMPLATE,
              gap: CARD_GRID_GAP,
            }}
          >
            {/* `minmax(300px, 1fr)` decides how many of these fit; the number
                is only "enough to fill the widest board", because a grid track
                beyond the last card stays empty either way. */}
            {Array.from({ length: 4 }, (_, column) => (
              <Skeleton key={column} height={CARD_HEIGHT} radius={0} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
