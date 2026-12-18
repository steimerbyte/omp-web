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
        className="os-corner-ticks"
        overlayClassName="supports-backdrop-filter:backdrop-blur-none"
        overlayStyle={{ background: "color-mix(in srgb, var(--bg) 78%, transparent)" }}
        style={{
          width: "100%",
          maxWidth: 430,
          borderRadius: 0,
          border: "1px solid var(--border)",
          background: "var(--bg-panel)",
          padding: 0,
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 12px 32px -12px #000c",
        }}
      >
        <div className="os-plate-strip" style={{ height: 38, padding: "0 20px", flexShrink: 0 }}>
          <h2
            style={{
              margin: 0,
              font: "inherit",
              letterSpacing: "inherit",
              textTransform: "inherit",
              color: "inherit",
            }}
          >
            {t("projects.delete.title")}
          </h2>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 13, padding: "16px 20px 20px" }}>
          <div style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.5 }}>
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
              fontSize: 11,
              color: "var(--text-dim)",
              background: "var(--user-bg)",
              border: "1px solid var(--border)",
              borderRadius: 0,
              padding: "7px 9px",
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
              className="max-[900px]:min-h-[44px]"
              style={{
                height: 32,
                padding: "0 14px",
                fontSize: 13,
                borderRadius: 0,
                cursor: busy ? "default" : "pointer",
                border: "1px solid var(--border)",
                background: "transparent",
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
              className="max-[900px]:min-h-[44px]"
              style={{
                height: 32,
                padding: "0 14px",
                fontSize: 13,
                fontWeight: 500,
                borderRadius: 0,
                cursor: busy || project.isProtected ? "default" : "pointer",
                border: "1px solid var(--danger)",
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
