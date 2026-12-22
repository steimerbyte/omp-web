"use client";

import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Pressable } from "@/components/motion/Pressable";
import { useI18n } from "@/hooks/useI18n";
import { useIsMobile } from "@/hooks/useIsMobile";
import projectControls from "./ProjectControls.module.css";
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
        layer={260}
        showCloseButton={false}
        aria-modal="true"
        aria-label={t("projects.new")}
        overlayClassName="supports-backdrop-filter:backdrop-blur-none"
        overlayStyle={{ background: "var(--nt-scrim)" }}
        style={{
          width: "100%",
          maxWidth: 440,
          maxHeight: "calc(100dvh - 32px)",
          borderRadius: "var(--nt-radius-xl)",
          border: "1px solid var(--nt-outline-variant)",
          background: "var(--nt-surface-container)",
          color: "var(--nt-on-surface)",
          padding: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "var(--nt-popup-shadow)",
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
              color: "var(--nt-on-surface)",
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
          <div style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--nt-on-surface-variant)" }}>
            {t("projects.create.lede")}{" "}
            <code
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11.5,
                color: "var(--nt-on-surface)",
                background: "var(--nt-surface-container-low)",
                padding: "1px 5px",
                borderRadius: "var(--nt-radius-sm)",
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
                color: "var(--nt-on-surface-variant)",
              }}
            >
              {t("projects.create.name")}
            </label>
            <input
              id="omp-project-name"
              value={name}
              autoFocus
              aria-invalid={invalid || undefined}
              className="os-input"
              onChange={(event) => setName(event.target.value)}
              placeholder={t("projects.create.namePlaceholder")}
              style={{ height: isMobile ? 44 : undefined }}
            />
            {invalid ? (
              <span style={{ fontSize: 11.5, color: "var(--nt-error)" }}>{t("projects.create.nameInvalid")}</span>
            ) : (
              <span style={{ fontSize: 11.5, color: "var(--nt-on-surface-variant)" }}>{t("projects.create.nameHelp")}</span>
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
                color: "var(--nt-on-surface-variant)",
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
                    aria-pressed={selected}
                    className={`os-btn os-btn-tab os-btn-sm ${projectControls.compact}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      height: 30,
                      padding: "0 11px",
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
              color: "var(--nt-on-surface-variant)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={initGit}
              onChange={(event) => setInitGit(event.target.checked)}
              style={{ accentColor: "var(--nt-primary)", width: isMobile ? 20 : 16, height: isMobile ? 20 : 16 }}
            />
            {t("projects.create.initGit")}
          </label>

          <div
            style={{
              fontSize: 11.5,
              lineHeight: 1.6,
              color: "var(--nt-on-surface-variant)",
              background: "var(--nt-surface-container-low)",
              border: "1px solid var(--nt-outline-variant)",
              borderRadius: "var(--nt-radius-md)",
              padding: "10px 12px",
            }}
          >
            {t("projects.create.deleteNote")}
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Pressable
              onClick={onCancel}
              disabled={busy}
              className={`os-btn os-btn-outline os-btn-sm ${projectControls.compact}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: 34,
                padding: "0 14px",
              }}
            >
              {t("common.cancel")}
            </Pressable>
            <Pressable
              onClick={() => onSubmit({ name: trimmed, priority, initGit })}
              disabled={!canSubmit}
              className={`os-btn os-btn-primary os-btn-sm ${projectControls.compact}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: 34,
                padding: "0 14px",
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
