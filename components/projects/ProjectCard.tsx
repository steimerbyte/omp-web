import { Enter } from "@/components/motion/Enter";
import { Trash } from "lucide-react";
import { Pressable } from "@/components/motion/Pressable";
import { useI18n } from "@/hooks/useI18n";
import type { TranslationParams } from "@/lib/i18n/types";
import { TodoStepper } from "./TodoStepper";
import { SIZE_TTL_MS, type PriorityColorValue, type ProjectView } from "@/lib/projects-schema";

/** The translator `useI18n()` hands out, for helpers that format outside JSX. */
type Translate = (key: string, params?: TranslationParams) => string;

/**
 * The height of one card, in pixels.
 *
 * `ProjectGridSkeleton` imports it to reserve the same box, so the placeholder
 * and the card cannot drift apart by construction. `minHeight`, not `height`:
 * a floor reserves the box and still lets a card grow if its content needs
 * more.
 */
export const PROJECT_CARD_HEIGHT = 191;

/**
 * One project card, as an OpenScale plate: plate-strip head with the priority
 * in mono and a status dot, then name, branch, metrics, path and footer.
 *
 * Priority and status stay two separate signals. Priority names the category
 * in the plate strip; status is the dot (mint and pulsing while the project is
 * running/green, amber or red otherwise). Neither is ever a card tint: a row
 * of tinted cards reads as noise, and the priority colour is account data, not
 * a colour the card should own.
 *
 * `priorityColor` stays in the props for the grid's contract but paints
 * nothing: the OpenScale grammar allows colour only as status signal.
 */
export function ProjectCard({
  project,
  priorityName,
  sizeError,
  onTodosChange,
  onOpen,
  onDelete,
}: {
  project: ProjectView;
  priorityColor: PriorityColorValue;
  /**
   * The category name as the *registry* holds it (`priorities[].name`).
   *
   * Not an i18n lookup: a category is renamed per account, so the name is
   * account data. The i18n bundles carry only the first-run fallback that
   * `DEFAULT_PRIORITIES` writes, and the dashboard shows whichever the
   * account actually has.
   */
  priorityName: string;
  /**
   * The last poll of the sizes failed.
   *
   * A card that waits for a number which is not coming has to name the
   * reason. Without this the card would sit on "Measuring..." for two
   * minutes and the user would never learn why.
   */
  sizeError?: boolean;
  onTodosChange: (root: string, openTodos: number) => void;
  onOpen: (project: ProjectView) => void;
  onDelete: (project: ProjectView) => void;
}) {
  const { t } = useI18n();

  // Status names a condition, not a colour; the mapping is explicit.
  const statusColor =
    project.status === "red"
      ? "var(--danger)"
      : project.status === "yellow"
        ? "var(--warning)"
        : "var(--success)";

  const statusLabel =
    project.status === "red"
      ? t("projects.status.red")
      : project.status === "yellow"
        ? t("projects.status.yellow")
        : t("projects.status.green");

  const sizeAge = sizeAgeLabel(t, project.sizeMeasuredAt);
  const sizeLabel =
    sizeAge === null
      ? t("projects.metric.size")
      : t("projects.metric.sizeWithAge", { age: sizeAge });
  // The tooltip explains the "≥": the number is what `du` could read, not
  // necessarily the whole folder.
  const sizeTitle = project.sizeIsLowerBound ? t("projects.sizeLowerBound") : undefined;
  // The plural string doubles as the metric label: "chats" as a noun.
  const chatsLabel = t("projects.chats", { n: "" }).trim();

  return (
    <Enter
      direction="up"
      style={
        {
          "--status-color": statusColor,
          position: "relative",
          overflow: "hidden",
          borderRadius: "var(--radius-panel)",
          border: "1px solid var(--border)",
          background: "var(--bg-hover)",
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
          minHeight: PROJECT_CARD_HEIGHT,
        } as React.CSSProperties
      }
      className="omp-project-card os-corner-ticks"
    >
      {/* Plate strip: priority left, status right. The strip is the panel
          head the grammar gives every plate. */}
      <div className="os-plate-strip" style={{ height: 30, padding: "0 12px", flexShrink: 0 }}>
        <span
          title={priorityName}
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            minWidth: 0,
            flexShrink: 1,
            color: "var(--text-muted)",
          }}
        >
          {priorityName}
        </span>
        <span style={{ flex: 1 }} />
        <span
          role="img"
          title={statusLabel}
          aria-label={statusLabel}
          className={project.status === "green" ? "os-live-dot" : undefined}
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: statusColor,
            flexShrink: 0,
          }}
        />
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: "10px 12px",
          flex: 1,
          minWidth: 0,
        }}
      >
        <button
          type="button"
          onClick={() => onOpen(project)}
          title={project.name}
          className="max-[900px]:min-h-[44px]"
          style={{
            margin: 0,
            padding: 0,
            border: 0,
            background: "none",
            font: "inherit",
            display: "flex",
            alignItems: "center",
            width: "100%",
            minWidth: 0,
            maxWidth: "100%",
            textAlign: "left",
            fontSize: 15,
            fontWeight: 500,
            color: "var(--text)",
            cursor: "pointer",
          }}
        >
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
            {project.name}
          </span>
        </button>

        <div
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: "0.6px",
            textTransform: "uppercase",
            color: "var(--text-dim)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            minHeight: 12,
          }}
        >
          {project.branch ? project.branch : t("projects.noRepo")}
        </div>

        <div style={{ display: "flex", gap: 14, alignItems: "flex-end", minWidth: 0 }}>
          <Metric label={t("projects.metric.todos")}>
            <TodoStepper
              value={project.openTodos}
              onChange={(next) => onTodosChange(project.root, Math.max(0, next))}
            />
          </Metric>
          <Metric label={chatsLabel}>
            <span className="os-num">{project.chatCount}</span>
          </Metric>
          <Metric label={sizeLabel}>
            <span
              className="os-num"
              // The waiting state is a placeholder, not a value: it is dimmer
              // than the two states that carry information.
              style={{
                color:
                  project.sizeBytes === null || project.sizeBytes === undefined
                    ? "var(--text-dim)"
                    : "var(--text)",
              }}
              title={sizeTitle}
            >
              {/* Four different facts, four different answers: not measured
                  yet (a number will come), measured without a result, measured
                  as a lower bound ("≥"), and a poll that failed (no number is
                  coming right now). The first two are both `sizeBytes ===
                  null`, so the timestamp tells them apart. */}
              {formatSize(project.sizeBytes) === null
                ? sizeError
                  ? t("projects.sizeError")
                  : project.sizeMeasuredAt
                    ? t("projects.sizeUnknown")
                    : t("projects.sizePending")
                : project.sizeIsLowerBound
                  ? t("projects.sizeAtLeast", { size: formatSize(project.sizeBytes) ?? "" })
                  : formatSize(project.sizeBytes)}
            </span>
          </Metric>
        </div>

        <div
          // `direction: rtl` makes the *truncation* happen at the start, so
          // the informative end of the path stays visible. `<bdi dir="ltr">`
          // keeps the glyphs left-to-right inside that box; without it the
          // leading "/" is painted at the END of every path.
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            color: "var(--text-dim)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            direction: "rtl",
            textAlign: "left",
            minWidth: 0,
            maxWidth: "100%",
            minHeight: 12,
          }}
          title={project.root}
        >
          <bdi dir="ltr">{project.root}</bdi>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            marginTop: "auto",
            paddingTop: 8,
            borderTop: "1px solid var(--border)",
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            color: "var(--text-dim)",
            minWidth: 0,
          }}
        >
          <span
            role="img"
            title={statusLabel}
            aria-label={statusLabel}
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "var(--status-color)",
              flexShrink: 0,
            }}
          />
          {/* Status keeps its name in the title above; the line itself is the
              mock's last-activity footer. A project with no git repo says so
              in the branch line, where the fact belongs. */}
          <span
            style={{
              letterSpacing: "0.8px",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {t("projects.metric.last")}
          </span>
          <span
            className="os-num"
            style={{ color: "var(--text-muted)", whiteSpace: "nowrap" }}
          >
            {relativeTime(t, project.lastActivityAt)}
          </span>
          <span style={{ flex: 1 }} />
          <button
            type="button"
            onClick={() => onOpen(project)}
            title={t("projects.open")}
            aria-label={`${t("projects.open")}: ${project.name}`}
            className="max-[900px]:min-h-[44px]"
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: 0,
              border: 0,
              background: "none",
              font: "inherit",
              fontSize: 11,
              color: "var(--text-muted)",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {t("projects.open")} →
          </button>
          <CardAction label={t("projects.delete")} onClick={() => onDelete(project)} />
        </div>
      </div>
    </Enter>
  );
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      {/* The label carries the age of the size measurement now and then. It
          must not wrap: a second line would push the card past
          `PROJECT_CARD_HEIGHT`, and that height is a constant the grid and
          the skeleton both reserve. */}
      <span
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: 9,
          fontWeight: 500,
          letterSpacing: "0.8px",
          textTransform: "uppercase",
          color: "var(--text-dim)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 15,
          fontWeight: 300,
          color: "var(--text)",
          whiteSpace: "nowrap",
          display: "flex",
          alignItems: "center",
        }}
      >
        {children}
      </span>
    </div>
  );
}

function CardAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Pressable
      onClick={onClick}
      title={label}
      aria-label={label}
      className="max-[900px]:min-w-[44px] max-[900px]:min-h-[44px]"
      style={{
        width: 22,
        height: 22,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 0,
        border: "1px solid var(--border)",
        background: "transparent",
        color: "var(--text-muted)",
        cursor: "pointer",
        flexShrink: 0,
      }}
    >
      <Trash size={12} strokeWidth={2} style={{ flexShrink: 0 }} />
    </Pressable>
  );
}

/**
 * Bytes as a short human string.
 *
 * `null` stays `null` and is rendered as the "unavailable" label by the caller:
 * an unmeasured folder must not render as `0 B`, which would claim the disk
 * was inspected and found empty.
 */
function formatSize(bytes: number | null | undefined): string | null {
  if (bytes === null || bytes === undefined) return null;
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/**
 * The age of the size measurement, or `null` while it is still fresh.
 *
 * The poll ends when the server says the answer is final
 * (`lib/project-size-poll.ts`), so the number on the card is the number of
 * the last measurement — and on a dashboard that stays open it gets older
 * without anything changing on the screen. A number that is silently hours
 * old reads as the current state, so the card says how old it is once it is
 * older than the TTL.
 */
function sizeAgeLabel(t: Translate, measuredAt: string | undefined): string | null {
  if (measuredAt === undefined) return null;
  if (Date.now() - Date.parse(measuredAt) < SIZE_TTL_MS) return null;
  return relativeTime(t, measuredAt);
}

/**
 * Coarse relative time. Deliberately not a date: the card answers "since
 * when", not "when".
 *
 * Formatted through `t()` rather than concatenated here — a hard-coded German
 * string would show up unchanged on a Chinese dashboard.
 */
function relativeTime(t: Translate, iso: string): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "—";
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return t("projects.time.justNow");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return t("projects.time.minutes", { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("projects.time.hours", { n: hours });
  const days = Math.round(hours / 24);
  if (days === 1) return t("projects.time.yesterday");
  if (days < 30) return t("projects.time.days", { n: days });
  const months = Math.round(days / 30);
  if (months < 12) return t("projects.time.months", { n: months });
  const years = Math.round(months / 12);
  return years === 1 ? t("projects.time.year") : t("projects.time.years", { n: years });
}
