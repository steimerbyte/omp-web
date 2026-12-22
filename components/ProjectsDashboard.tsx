"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { useI18n } from "@/hooks/useI18n";
import { useProjectSizes } from "@/hooks/useProjectSizes";
import { ConfirmDialog } from "./projects/ConfirmDialog";
import { DashboardTopbar } from "./projects/DashboardTopbar";
import { NewProjectDialog } from "./projects/NewProjectDialog";
import { PriorityFilterBar } from "./projects/PriorityFilterBar";
import { ProjectGrid, ProjectGridSkeleton } from "./projects/ProjectGrid";
import { encodeFilePathForApi } from "@/lib/file-paths";
import type { PriorityDef, PriorityId, ProjectSizeEntry, ProjectView } from "@/lib/projects-schema";

/** A failed action, said once: hairline, 10 % danger fill, control radius. */
const ALERT_STYLE: CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: 11.5,
  letterSpacing: "0.02em",
  color: "var(--danger)",
  background: "color-mix(in srgb, var(--danger) 10%, transparent)",
  border: "1px solid color-mix(in srgb, var(--danger) 45%, transparent)",
  borderRadius: "var(--radius-control)",
  padding: "8px 12px",
  marginBottom: 10,
};

/**
 * The projects dashboard.
 *
 * ### The only place that fetches
 *
 * `ProjectGrid`, `ProjectCard` and both dialogs are server-deaf: they take
 * finished props and render. That is what keeps the delete state coherent — a
 * card cannot show a folder the grid has already dropped, because they read the
 * same array.
 *
 * ### Delete
 *
 * The confirm dialog is a convenience. The protection is server-side in
 * `DELETE /api/projects/[...root]`: a protected folder comes back with
 * `code: "protected"` and nothing was deleted. A failure anywhere in that route
 * leaves the folder and its chats untouched, and the message says so rather
 * than pretending the folder is gone.
 *
 * The card is removed only *after* the server confirmed it. Optimistic removal
 * would be the one wrong move here: the user would see the project gone while
 * the folder, and everything in it, was still there.
 */
export function ProjectsDashboard({
  onOpenProject,
  isAdmin,
}: {
  /** Hand a folder to the shell — the sidebar treats it like any other cwd. */
  onOpenProject: (root: string) => void;
  isAdmin: boolean;
}) {
  const { t } = useI18n();

  const [projects, setProjects] = useState<ProjectView[] | null>(null);
  const [priorities, setPriorities] = useState<PriorityDef[]>([]);
  const [home, setHome] = useState<string>("");
  const [error, setError] = useState(false);
  const [activePriority, setActivePriority] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ProjectView | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [creating, setCreating] = useState(false);
  /** The last poll of the sizes failed. The board says so. */
  const [sizeError, setSizeError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/projects", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        return (await response.json()) as {
          projects: ProjectView[];
          priorities: PriorityDef[];
          home: string;
        };
      })
      .then((data) => {
        if (cancelled) return;
        setProjects(data.projects);
        setPriorities(data.priorities);
        setHome(data.home);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Put the sizes the poll brought onto the cards.
   *
   * Only the two size fields are written. The priority, the counter, the
   * status and the name stay exactly as they were, and a project whose sizes
   * did not change keeps its object identity — so React does not redraw its
   * card at all.
   *
   * The focus stays where the user put it because the **cards keep their DOM
   * node**: the grid keys them by `project.root`
   * (`components/projects/ProjectGrid.tsx`), and React reconciles by that
   * key. The object identity is not what does it — a new object with the same
   * root is the same card.
   */
  const applySizes = useCallback((sizes: ProjectSizeEntry[]) => {
    // A poll that worked clears the error of the one before it.
    setSizeError(false);
    setProjects((current) => {
      if (current === null) return current;
      const byRoot = new Map(sizes.map((size) => [size.root, size]));
      let changed = false;
      const next = current.map((project) => {
        const size = byRoot.get(project.root);
        if (size === undefined) return project;
        const sizeBytes = size.sizeBytes;
        const sizeMeasuredAt = size.sizeMeasuredAt ?? undefined;
        if (
          (project.sizeBytes ?? null) === sizeBytes &&
          (project.sizeMeasuredAt ?? null) === (size.sizeMeasuredAt ?? null)
        ) {
          return project;
        }
        changed = true;
        return { ...project, sizeBytes, sizeMeasuredAt };
      });
      return changed ? next : current;
    });
  }, []);

  /**
   * A poll failed.
   *
   * The poll itself continues — the next request may work — but the cards
   * must not sit on "Measuring..." for two minutes without saying why. The
   * state is visible on the board (an alert) and on the cards themselves.
   */
  const handleSizeError = useCallback(() => {
    setSizeError(true);
  }, []);

  // The poll starts once the board is there: the sizes have cards to land on
  // from the first poll on. It ends by itself when the server says the
  // answer is final, and the hook's cleanup stops it when the dashboard goes
  // away. The project count goes with it: the poll window has to outlast the
  // measurement, and the worst case of that measurement grows with the number
  // of projects (`lib/project-size-poll.ts`).
  const restartSizePolling = useProjectSizes({
    onSizes: applySizes,
    onError: handleSizeError,
    enabled: projects !== null,
    projectCount: projects?.length ?? 0,
  });

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const project of projects ?? []) {
      map.set(project.priority, (map.get(project.priority) ?? 0) + 1);
    }
    return map;
  }, [projects]);

  const visible = useMemo(() => {
    if (!projects) return [];
    const needle = query.trim().toLowerCase();
    return projects.filter((project) => {
      if (activePriority !== null && project.priority !== activePriority) return false;
      if (needle === "") return true;
      return project.name.toLowerCase().includes(needle) || project.root.toLowerCase().includes(needle);
    });
  }, [projects, activePriority, query]);

  const chatCount = useMemo(
    () => (projects ?? []).reduce((sum, project) => sum + project.chatCount, 0),
    [projects],
  );

  /**
   * Persist one counter change.
   *
   * Optimistic, because a counter that lags a click reads as a broken control.
   * A failed save is left to the next reload rather than patched here: guessing
   * a value to roll back to would be a second, wrong answer.
   */
  const handleTodosChange = useCallback((root: string, openTodos: number) => {
    setProjects((current) =>
      current === null
        ? current
        : current.map((project) => (project.root === root ? { ...project, openTodos } : project)),
    );
    void fetch("/api/projects", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projects: [{ root, openTodos }] }),
    }).catch(() => setError(true));
  }, []);

  const confirmDelete = useCallback(async () => {
    if (pendingDelete === null) return;
    const target = pendingDelete;
    setDeleting(true);
    setNotice(null);
    try {
      const encoded = encodeFilePathForApi(target.root);
      // The chat count travels with the request. `DELETE /api/projects/…`
      // refuses a folder with many chats until the caller repeats the number it
      // showed the user, and a boolean "confirmed" could not tell "the user saw
      // 3" from "the folder holds 130" — which is the 2026-10-20 incident in
      // one line. Below the threshold this header is simply ignored.
      const headers: Record<string, string> = {};
      if (target.chatCount > 0) headers["x-omp-delete-confirm"] = String(target.chatCount);
      const response = await fetch(`/api/projects/${encoded}`, { method: "DELETE", headers });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { code?: string };
        // `protected` and a failed chat deletion both mean the folder is still
        // there. Say that, and keep the card.
        setNotice(
          body.code === "protected" ? t("projects.delete.protected") : t("projects.delete.failed"),
        );
        setDeleting(false);
        return;
      }
      setProjects((current) =>
        current === null ? current : current.filter((project) => project.root !== target.root),
      );
      setPendingDelete(null);
      setDeleting(false);
    } catch {
      setNotice(t("projects.delete.failed"));
      setDeleting(false);
    }
  }, [pendingDelete, t]);

  const createProject = useCallback(
    async (input: { name: string; priority: PriorityId; initGit: boolean }) => {
      setCreating(true);
      setNotice(null);
      try {
        const response = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        if (!response.ok) {
          setNotice(t("projects.create.failed"));
          setCreating(false);
          return;
        }
        setShowNew(false);
        setCreating(false);
        // Re-read the board rather than patching one card in: the new project
        // has attributes only a fresh GET knows.
        const refreshed = await fetch("/api/projects", { cache: "no-store" }).then((res) =>
          res.ok ? res.json() : null,
        );
        if (refreshed) {
          setProjects(refreshed.projects);
          setPriorities(refreshed.priorities);
        }
        // The new folder owes a measurement, and a poll cycle that has
        // already ended would leave its card waiting for a number that never
        // comes. The restart asks the sizes endpoint, which starts the
        // measurement.
        restartSizePolling();
      } catch {
        setNotice(t("projects.create.failed"));
        setCreating(false);
      }
    },
    [t, restartSizePolling],
  );

  return (
    <div
      // Stable hook for "which view is mounted" assertions — a view test that
      // greps for visible text cannot tell this apart from the sidebar's own
      // "Search projects & sessions" filter.
      data-projects-dashboard=""
      style={{
        position: "relative",
        /* The wafer is a negative-z child of the dashboard's own stacking
           context, so it sits above the page ground and behind every panel
           and card without a wrapper element. */
        isolation: "isolate",
        height: "100%",
        overflowY: "auto",
        overflowX: "hidden",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg)",
      }}
    >
      {/* The one wafer for this screen: light at the panel edge, never a hero
          surface. */}
      <div
        className="os-wafer"
        aria-hidden="true"
        style={{ top: -160, right: -60, width: 560, height: 420, zIndex: -1 }}
      />
      <DashboardTopbar
        projectCount={projects?.length ?? 0}
        chatCount={chatCount}
        query={query}
        onQueryChange={setQuery}
        canCreate={isAdmin}
        loading={projects === null}
        onNewProject={() => setShowNew(true)}
      />

      <div style={{ padding: "14px 20px 10px" }}>
        {notice ? (
          <Reveal role="alert" style={ALERT_STYLE}>
            {notice}
          </Reveal>
        ) : null}

        {error ? (
          <Reveal role="alert" style={ALERT_STYLE}>
            {t("projects.error")}
          </Reveal>
        ) : null}

        {sizeError ? (
          <Reveal role="alert" style={ALERT_STYLE}>
            {t("projects.sizeErrorNotice")}
          </Reveal>
        ) : null}

        <PriorityFilterBar
          priorities={priorities}
          activeId={activePriority}
          onActiveChange={setActivePriority}
          counts={counts}
          loading={projects === null}
        />
      </div>

      <div style={{ padding: "4px 20px 28px", flex: 1 }}>
        {projects === null && !error ? (
          <ProjectGridSkeleton />
        ) : (
          <ProjectGrid
            projects={visible}
            priorities={priorities}
            sizeError={sizeError}
            onTodosChange={handleTodosChange}
            onOpen={(project) => onOpenProject(project.root)}
            onDelete={(project) => {
              setNotice(null);
              setPendingDelete(project);
            }}
          />
        )}
      </div>

      {pendingDelete ? (
        <ConfirmDialog
          project={pendingDelete}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => {
            if (!deleting) setPendingDelete(null);
          }}
        />
      ) : null}

      {showNew ? (
        <NewProjectDialog
          home={home}
          priorities={priorities}
          busy={creating}
          onSubmit={createProject}
          onCancel={() => {
            if (!creating) setShowNew(false);
          }}
        />
      ) : null}
    </div>
  );
}