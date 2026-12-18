"use client";

import { Pressable } from "@/components/motion/Pressable";
import { Plus } from "lucide-react";
import { Skeleton } from "@/components/motion/Skeleton";
import { useI18n } from "@/hooks/useI18n";

/**
 * The dashboard header band: display title, mono count line, search well and
 * the create plate — the screen's top rail, separated from the board by a
 * hairline.
 *
 * Counts are derived from the list the parent already holds. Asking the server
 * again for "9 projects" would be a second answer that could disagree with the
 * cards on screen.
 *
 * ### The counts are not shown before they are known
 *
 * `GET /api/projects` measures folder sizes synchronously and can take up to
 * 30 seconds (`lib/project-size.ts`). Until it answers, `projectCount` is not
 * a count of zero — it is no count at all, and the line used to say
 * "0 projects · 0 chats" for the whole wait. That reads as "this board is
 * empty", which is a different statement from "this board is still loading".
 *
 * So `loading` replaces the line with a bar of the same height. The header
 * does not change size between the two states, so nothing below it moves when
 * the numbers arrive.
 */
export function DashboardTopbar({
  projectCount,
  chatCount,
  query,
  onQueryChange,
  onNewProject,
  canCreate,
  loading = false,
}: {
  projectCount: number;
  chatCount: number;
  query: string;
  onQueryChange: (value: string) => void;
  onNewProject: () => void;
  /**
   * False for a tenant. Creating a project widens the allow-list, which is an
   * operator decision (`AGENTS.md`: `allowFileRoot` is admin-gated), so the
   * button is not offered to an account that cannot use it.
   */
  canCreate: boolean;
  /** The registry has not answered yet. */
  loading?: boolean;
}) {
  const { t } = useI18n();

  return (
    <header
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        rowGap: 10,
        padding: "18px 24px 14px",
        borderBottom: "1px solid var(--border)",
        flexWrap: "wrap",
      }}
    >
      <div style={{ minWidth: 0 }}>
        <h1
          style={{
            margin: 0,
            fontFamily: "var(--font-display)",
            fontSize: 22,
            fontWeight: 300,
            lineHeight: 1.1,
            color: "var(--text)",
          }}
        >
          {t("projects.title")}
        </h1>
        {loading ? (
          // Wrapped in an inline-flex span on purpose: a bare block-level
          // placeholder collapses the line box and the header loses height, so
          // everything below it would move up and then back down.
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              minHeight: 14,
              marginTop: 4,
            }}
          >
            <Skeleton width={124} height={10} radius={0} />
          </span>
        ) : (
          <span
            className="os-num"
            style={{
              display: "inline-block",
              marginTop: 4,
              lineHeight: "14px",
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              fontWeight: 500,
              letterSpacing: "0.8px",
              textTransform: "uppercase",
              color: "var(--text-muted)",
            }}
          >
            {t("projects.subtitle", { count: projectCount, chats: chatCount })}
          </span>
        )}
      </div>

      <div
        style={{
          marginLeft: "auto",
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
          justifyContent: "flex-end",
        }}
      >
        <input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={t("projects.search")}
          aria-label={t("projects.search")}
          className="max-[900px]:min-h-[44px]"
          style={{
            flex: "0 1 220px",
            minWidth: 150,
            maxWidth: "100%",
            height: 32,
            padding: "0 10px",
            fontSize: 12,
            fontFamily: "var(--font-mono)",
            color: "var(--text)",
            background: "var(--user-bg)",
            border: "1px solid var(--border)",
            borderRadius: 0,
            boxShadow: "inset 0 1px 2px rgba(0, 0, 0, 0.5)",
            outline: "none",
          }}
          onFocus={(event) => {
            // OpenScale focus: a 1px white ring with 2px offset, never a glow.
            event.currentTarget.style.outline = "1px solid var(--text)";
            event.currentTarget.style.outlineOffset = "2px";
          }}
          onBlur={(event) => {
            event.currentTarget.style.outline = "none";
            event.currentTarget.style.outlineOffset = "0px";
          }}
        />

        {canCreate ? (
          <Pressable
            onClick={onNewProject}
            className="os-btn-primary max-[900px]:min-h-[44px]"
            style={{
              height: 32,
              padding: "0 16px",
              gap: 7,
              fontSize: 13,
              letterSpacing: "-0.16px",
              flexShrink: 0,
            }}
          >
            <Plus size={13} strokeWidth={2.5} />
            {t("projects.new")}
          </Pressable>
        ) : null}
      </div>
    </header>
  );
}
