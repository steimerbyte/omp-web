"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Pressable } from "@/components/motion/Pressable";
import { useI18n } from "@/hooks/useI18n";
import type { ProjectView } from "@/lib/projects-schema";

/**
 * The delete confirmation.
 *
 * ### This is the convenience, not the protection
 *
 * The protection is `isProtectedProjectRoot`, enforced server-side in
 * `DELETE /api/projects/[...root]` *before* a single chat is touched. A protected
 * folder cannot be deleted from here even if this dialog were removed, bypassed
 * or never rendered — the request comes back with `code: "protected"` and
 * nothing happens.
 *
 * So the dialog is not asked "may I?". It is asked "are you sure?", and it
 * exists because a one-click recursive delete deserves a pause, not because the
 * code needs permission.
 */
export function ConfirmDialog({
  project,
  busy,
  onConfirm,
  onCancel,
}: {
  project: ProjectView;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();

  return (
    // Von aussen gesteuert: `open` bleibt `true`, `onOpenChange` meldet nur den
    // Wunsch nach dem Schliessen zurueck. Waehrend der Anfrage gibt es keinen —
    // Escape und der Klick daneben laufen beide hier durch.
    <Dialog open onOpenChange={(next) => { if (!next && !busy) onCancel(); }}>
      <DialogContent
        bare
        layer={200}
        showCloseButton={false}
        role="alertdialog"
        aria-modal="true"
        aria-label={t("projects.delete.title")}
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
            {t("projects.delete.title")}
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
          <div style={{ fontSize: 13.5, color: "var(--text-muted)", lineHeight: 1.6 }}>
            {/* A protected folder gets the reason instead of the warning: the
                warning would describe a deletion that cannot happen, and the
                confirm button below is disabled to match. */}
            {project.isProtected
              ? t("projects.delete.protected")
              : t("projects.delete.body", { n: project.chatCount })}
          </div>

          <div
            // Der Pfad ist der einzige Unterschied zwischen zwei aehnlich
            // benannten Projekten — gekuerzt bleibt er sonst nicht pruefbar.
            title={project.root}
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 11.5,
              color: "var(--text-muted)",
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-control)",
              padding: "8px 10px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {project.root}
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
              onClick={onConfirm}
              // Disabled for a protected folder, not just for a request in
              // flight. The route would refuse it anyway — this is about the
              // button not promising something the server will not do, and
              // about the explanation above matching the control next to it.
              // It is a courtesy, not the protection: `ProjectsDashboard`
              // still surfaces the `code: "protected"` refusal.
              disabled={busy || project.isProtected === true}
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
                cursor: busy || project.isProtected ? "default" : "pointer",
                border: "1px solid color-mix(in srgb, var(--danger) 45%, transparent)",
                background: "color-mix(in srgb, var(--danger) 12%, transparent)",
                color: "var(--danger)",
                fontFamily: "var(--font-body)",
                opacity: busy || project.isProtected ? 0.5 : 1,
              }}
            >
              {busy ? t("projects.delete.working") : t("projects.delete.confirm")}
            </Pressable>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
