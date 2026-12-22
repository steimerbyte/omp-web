"use client";

import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Pressable } from "@/components/motion/Pressable";
import { useI18n } from "@/hooks/useI18n";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  PRIORITY_IDS,
  isValidProjectFolderName,
  type PriorityDef,
  type PriorityId,
} from "@/lib/projects-schema";

/**
 * Create a project: a name, a category, and nothing else.
 *
 * ### The folder is the project
 *
 * That is the decision this dialog exists to express. Creating a project
 * creates a folder under `<home>/workspace/<name>`, and deleting it removes
 * that folder. The dialog says so in as many words, because the alternative —
 * a registry entry pointing at a folder that already existed — cannot make that
 * promise.
 *
 * ### The name is validated before it is sent
 *
 * The folder name becomes a path segment, so anything that could escape
 * `<home>/workspace` is refused here: a slash, a `..`, a leading dash, and
 * anything outside kebab-case. The server normalizes and re-checks regardless;
 * this is about telling the user *now* rather than after a round trip.
 *
 * `~/workspace` and not a free-chosen parent: one rule is one thing to explain
 * and one thing to audit.
 */
export function NewProjectDialog({
  home,
  priorities,
  busy,
  onSubmit,
  onCancel,
}: {
  home: string;
  priorities: readonly PriorityDef[];
  busy: boolean;
  onSubmit: (input: { name: string; priority: PriorityId; initGit: boolean }) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const [name, setName] = useState("");
  const [priority, setPriority] = useState<PriorityId>("later");
  const [initGit, setInitGit] = useState(true);

  const trimmed = name.trim();
  const invalid = trimmed !== "" && !isValidFolderName(trimmed);
  const canSubmit = !busy && trimmed !== "" && !invalid;

  return (
    // Von aussen gesteuert; Escape und der Klick daneben melden nur den Wunsch
    // nach dem Schliessen. Waehrend der Anfrage gibt es keinen.
    <Dialog open onOpenChange={(next) => { if (!next && !busy) onCancel(); }}>
      <DialogContent
        bare
        layer={200}
        showCloseButton={false}
        aria-modal="true"
        aria-label={t("projects.new")}
        overlayClassName="supports-backdrop-filter:backdrop-blur-none"
        overlayStyle={{ background: "color-mix(in srgb, var(--bg) 78%, transparent)" }}
        style={{
          width: "100%",
          maxWidth: 440,
          maxHeight: "calc(100dvh - 32px)",
          borderRadius: "var(--radius-panel)",
          border: "1px solid var(--border-strong)",
          background: "var(--bg-panel)",
          color: "var(--text)",
          padding: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "var(--shadow-2)",
        }}
      >
        <div style={{ padding: "20px 20px 0", flexShrink: 0 }}>
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              lineHeight: 1.2,
              color: "var(--text)",
            }}
          >
            {t("projects.new")}
          </h2>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            padding: "12px 20px 20px",
            minHeight: 0,
            overflowY: "auto",
          }}
        >
          <div style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--text-muted)" }}>
            {t("projects.create.lede")}{" "}
            <code
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11.5,
                color: "var(--text)",
                background: "var(--bg-subtle)",
                padding: "1px 5px",
                borderRadius: "var(--radius-control)",
                overflowWrap: "anywhere",
              }}
            >
              {home}/workspace/
            </code>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label
              htmlFor="omp-project-name"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "var(--text-muted)",
              }}
            >
              {t("projects.create.name")}
            </label>
            <input
              id="omp-project-name"
              value={name}
              autoFocus
              className="max-sm:min-h-[44px]"
              onChange={(event) => setName(event.target.value)}
              placeholder={t("projects.create.namePlaceholder")}
              style={{
                height: isMobile ? 44 : 36,
                padding: "0 10px",
                fontSize: 13,
                fontFamily: "var(--font-mono)",
                color: "var(--text)",
                background: "var(--bg)",
                border: `1px solid ${invalid ? "var(--danger)" : "var(--border-strong)"}`,
                borderRadius: "var(--radius-control)",
              }}
            />
            {invalid ? (
              <span style={{ fontSize: 11.5, color: "var(--danger)" }}>{t("projects.create.nameInvalid")}</span>
            ) : (
              <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t("projects.create.nameHelp")}</span>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "var(--text-muted)",
              }}
            >
              {t("projects.create.priority")}
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {PRIORITY_IDS.map((id) => {
                const def = priorities.find((entry) => entry.id === id);
                const selected = priority === id;
                return (
                  <Pressable
                    key={id}
                    onClick={() => setPriority(id)}
                    className="max-sm:min-h-[44px]"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      height: 30,
                      padding: "0 11px",
                      fontFamily: "var(--font-mono)",
                      fontSize: 11,
                      fontWeight: selected ? 600 : 500,
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                      borderRadius: 999,
                      cursor: "pointer",
                      border: `1px solid ${selected ? "var(--accent)" : "var(--border-strong)"}`,
                      background: selected ? "var(--accent-soft)" : "var(--bg-panel)",
                      color: selected ? "var(--accent-text)" : "var(--text-muted)",
                    }}
                  >
                    {def?.name ?? id}
                  </Pressable>
                );
              })}
            </div>
          </div>

          <label
            className="max-sm:min-h-[44px]"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 12.5,
              color: "var(--text-muted)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={initGit}
              onChange={(event) => setInitGit(event.target.checked)}
              style={{ accentColor: "var(--accent)", width: isMobile ? 20 : 16, height: isMobile ? 20 : 16 }}
            />
            {t("projects.create.initGit")}
          </label>

          <div
            style={{
              fontSize: 11.5,
              lineHeight: 1.6,
              color: "var(--text-muted)",
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-control)",
              padding: "10px 12px",
            }}
          >
            {t("projects.create.deleteNote")}
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Pressable
              onClick={onCancel}
              disabled={busy}
              className="max-sm:min-h-[44px]"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: 34,
                padding: "0 14px",
                fontSize: 12.5,
                fontWeight: 500,
                borderRadius: "var(--radius-control)",
                cursor: busy ? "default" : "pointer",
                border: "1px solid var(--border-strong)",
                background: "var(--bg-panel)",
                color: "var(--text-muted)",
                fontFamily: "var(--font-body)",
                opacity: busy ? 0.6 : 1,
              }}
            >
              {t("common.cancel")}
            </Pressable>
            <Pressable
              onClick={() => onSubmit({ name: trimmed, priority, initGit })}
              disabled={!canSubmit}
              className="max-sm:min-h-[44px]"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: 34,
                padding: "0 14px",
                fontSize: 12.5,
                fontWeight: 600,
                borderRadius: "var(--radius-control)",
                cursor: canSubmit ? "pointer" : "default",
                border: "1px solid var(--plate)",
                background: "var(--plate)",
                color: "var(--plate-ink)",
                fontFamily: "var(--font-body)",
                opacity: canSubmit ? 1 : 0.5,
              }}
            >
              {busy ? t("projects.create.working") : t("projects.create.submit")}
            </Pressable>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Kebab-case, no traversal, no leading dash.
 *
 * Delegates to `isValidProjectFolderName` in `lib/projects-schema.ts`, which
 * is where the rule the *server* enforces lives. The dialog keeps this name
 * because its purpose is different from the schema module's: it exists so the
 * user is told now rather than after a round trip. Two copies of the pattern
 * would be free to drift, and the copy that drifts is the one the server reads.
 */
export function isValidFolderName(name: string): boolean {
  return isValidProjectFolderName(name);
}
