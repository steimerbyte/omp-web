"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Skeleton } from "@/components/motion/Skeleton";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useI18n } from "@/hooks/useI18n";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { UserSkill, UserSkillResponse, UserSkillsResponse } from "@/lib/api-types";
import { buildSkillCreationPrompt, buildSkillEditPrompt } from "@/lib/skill-prompts";

function shortenPath(value: string): string {
  // Not `~`: a tenant's home is not the process home the browser runs as, and
  // a `~` there would name the wrong directory. Keep the tail, which is what
  // distinguishes one skill store from another.
  const parts = value.split("/").filter(Boolean);
  return parts.length > 4 ? `…/${parts.slice(-3).join("/")}` : value;
}

function formatModified(locale: string, mtimeMs: number | null): string {
  if (mtimeMs === null) return "";
  return new Date(mtimeMs).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
}

/**
 * The skills manager: the caller's own store, one folder per skill.
 *
 * It deliberately does not reuse `SkillsConfig`: that panel answers "what does
 * a session see from every source" and is read-only by design. This view
 * answers "which skills are mine" and writes them. The vocabulary (list on the
 * left, detail on the right, an accent dot per row, `var(--bg-panel)` behind
 * the list) is the same, so the two read as one product.
 */
export function SkillsManagerView({
  cwd,
  onNewSkill,
  onEditWithAi,
}: {
  cwd: string | null;
  onNewSkill: (prompt: string) => void;
  onEditWithAi: (prompt: string) => void;
}) {
  const { t, locale } = useI18n();
  const isMobile = useIsMobile();

  const [data, setData] = useState<UserSkillsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<UserSkillResponse | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailKey, setDetailKey] = useState(0);
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingName, setPendingName] = useState<string | null>(null);
  const requestSeq = useRef(0);

  const dirty = detail !== null && content !== savedContent;

  const loadList = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/skills/user", { cache: "no-store" });
      const body = (await response.json()) as UserSkillsResponse & { error?: string };
      if (!response.ok || body.error) throw new Error(body.error ?? `HTTP ${response.status}`);
      setData(body);
      setSelected((current) => {
        if (current && body.skills.some((skill) => skill.name === current)) return current;
        return body.skills[0]?.name ?? null;
      });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selected) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    const seq = ++requestSeq.current;
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(null);
    setSaveError(null);
    setSavedNotice(false);
    fetch(`/api/skills/user/${encodeURIComponent(selected)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json()) as UserSkillResponse & { error?: string };
        if (!response.ok || body.error) throw new Error(body.error ?? `HTTP ${response.status}`);
        if (seq !== requestSeq.current) return;
        setDetail(body);
        setContent(body.content);
        setSavedContent(body.content);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (seq !== requestSeq.current) return;
        setDetail(null);
        setDetailError(error instanceof Error ? error.message : String(error));
      })
      .finally(() => {
        if (seq === requestSeq.current) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [selected, detailKey]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const selectSkill = (name: string) => {
    if (name === selected) return;
    if (dirty) {
      setPendingName(name);
      return;
    }
    setSelected(name);
  };

  const confirmSwitch = () => {
    if (!pendingName) return;
    setSelected(pendingName);
    setPendingName(null);
  };

  const save = async () => {
    if (!detail || saving) return;
    setSaving(true);
    setSaveError(null);
    setSavedNotice(false);
    try {
      const response = await fetch(`/api/skills/user/${encodeURIComponent(detail.skill.name)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, expectedMtimeMs: detail.skill.mtimeMs }),
      });
      const body = (await response.json()) as {
        skill?: UserSkill;
        error?: string;
      };
      if (!response.ok || !body.skill) {
        throw new Error(body.error ?? `HTTP ${response.status}`);
      }
      const saved = body.skill;
      setDetail({ skill: saved, content });
      setSavedContent(content);
      setSavedNotice(true);
      setData((current) => current && {
        ...current,
        skills: current.skills.map((skill) => (skill.name === saved.name ? saved : skill)),
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!detail || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/skills/user/${encodeURIComponent(detail.skill.name)}`, {
        method: "DELETE",
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok || body.error) throw new Error(body.error ?? `HTTP ${response.status}`);
      setDeleteOpen(false);
      setSelected(null);
      setDetail(null);
      setContent("");
      setSavedContent("");
      await loadList();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : String(error));
    } finally {
      setDeleting(false);
    }
  };

  const canStartChat = Boolean(cwd);
  const newSkillPrompt = useMemo(
    () => (data ? buildSkillCreationPrompt(locale, data.directory) : ""),
    [data, locale],
  );
  const skills = data?.skills ?? [];
  const problems = detail?.skill.diagnostics ?? [];

  const listRow = (skill: UserSkill) => {
    const active = skill.name === selected;
    const badge = skill.diagnostics.length;
    return (
      <button
        key={skill.name}
        type="button"
        aria-pressed={active}
        onClick={() => selectSkill(skill.name)}
        title={skill.diagnostics.map((diagnostic) => diagnostic.message).join("\n") || undefined}
        className={`os-btn os-btn-tab${active ? " is-selected" : ""}`}
        style={{
          alignItems: "flex-start",
          justifyContent: "flex-start",
          gap: 8,
          width: "100%",
          minHeight: isMobile ? 44 : undefined,
          padding: "9px 8px 9px 10px",
          textAlign: "left",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            flexShrink: 0,
            marginTop: 6,
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: badge > 0 ? "var(--warning)" : "var(--nt-primary)",
          }}
        />
        <span style={{ minWidth: 0, flex: 1 }}>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {skill.name}
            {badge > 0 && (
              <span
                aria-label={`${t("skills.problem")}: ${badge}`}
                style={{ color: active ? "var(--nt-on-primary)" : "var(--warning)", flexShrink: 0 }}
              >
                ⚠
              </span>
            )}
          </span>
          <span
            style={{
              marginTop: 2,
              lineHeight: 1.45,
              color: active ? "var(--nt-on-primary)" : "var(--nt-on-surface-variant)",
              overflow: "hidden",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
            }}
          >
            {skill.description || (skill.hasSkillFile ? t("skills.noDescription") : t("skills.emptyFolder"))}
          </span>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 4,
              marginTop: 5,
              lineHeight: 1.35,
              color: active ? "var(--nt-on-primary)" : "var(--nt-on-surface-variant)",
            }}
          >
            <span
              style={{
                padding: "1px 5px",
                border: "1px solid var(--nt-outline-variant)",
                borderRadius: "var(--nt-radius-sm)",
                background: skill.source === "native:user" ? "var(--nt-secondary-container)" : "var(--nt-surface-container)",
                color: skill.source === "native:user" ? "var(--nt-on-secondary-container)" : "var(--nt-on-surface-variant)",
              }}
            >
              {skill.source === "native:user" ? "user" : "custom"}
            </span>
            {skill.mtimeMs !== null ? formatModified(locale, skill.mtimeMs) : ""}
          </span>
        </span>
      </button>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          padding: isMobile ? "12px 14px" : "14px 20px",
          borderBottom: "1px solid var(--border)",
          background: "var(--bg-subtle)",
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0, flex: "1 1 180px" }}>
          <div className="omp-kicker" style={{ marginBottom: 2 }}>{t("skills.directory")}</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, minWidth: 0, flexWrap: "wrap" }}>
            <h1 className="omp-page-title">{t("skills.title")}</h1>
            {data && (
              <code
                className="omp-meta"
                title={data.directory}
                style={{
                  maxWidth: isMobile ? 170 : 320,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {shortenPath(data.directory)}
              </code>
            )}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => setDetailKey((key) => key + 1)}
            title={dirty ? t("skills.dirty") : t("skills.reload")}
            aria-label={t("skills.reload")}
            className="os-btn os-btn-outline os-btn-icon"
          >
            ↻
          </button>
          <button
            type="button"
            onClick={() => onNewSkill(newSkillPrompt)}
            disabled={!data || !canStartChat}
            title={canStartChat ? t("skills.new") : t("skills.needProject")}
            className="os-btn os-btn-primary"
          >
            + {t("skills.new")}
          </button>
        </div>
      </div>

      {data && data.diagnostics.length > 0 && (
        <div
          role="status"
          style={{
            padding: isMobile ? "8px 14px" : "10px 18px",
            borderBottom: "1px solid color-mix(in srgb, var(--warning) 40%, var(--border))",
            background: "var(--bg-panel)",
            color: "var(--text-muted)",
            fontSize: 12.5,
            lineHeight: 1.5,
          }}
        >
          <strong style={{ color: "var(--warning)" }}>{t("skills.storeProblem")}: </strong>
          {data.diagnostics.map((diagnostic) => diagnostic.message).join(" · ")}
        </div>
      )}

      <div style={{ flex: 1, display: "flex", flexDirection: isMobile ? "column" : "row", minHeight: 0 }}>
        <div
          style={{
            width: isMobile ? "100%" : 270,
            maxHeight: isMobile ? "38vh" : undefined,
            borderRight: isMobile ? "none" : "1px solid var(--border)",
            borderBottom: isMobile ? "1px solid var(--border)" : "none",
            display: "flex",
            flexDirection: "column",
            flexShrink: 0,
            background: "var(--bg-panel)",
            overflowY: "auto",
          }}
        >
          <div style={{ padding: "8px 6px" }}>
            {loading ? (
              <div
                role="status"
                aria-busy="true"
                data-skills-state="loading"
                style={{ padding: "10px 8px", display: "flex", flexDirection: "column", gap: 8 }}
              >
                <span className="omp-meta">{t("i18n.loading")}</span>
                <Skeleton height={42} radius={6} />
                <Skeleton height={42} radius={6} />
                <Skeleton height={42} radius={6} />
              </div>
            ) : loadError ? (
              <div
                role="alert"
                data-skills-state="error"
                style={{
                  padding: "10px 8px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  fontSize: 12.5,
                  lineHeight: 1.5,
                  color: "var(--danger)",
                }}
              >
                <span>{t("skills.loadFailed")} {loadError}</span>
                <button
                  type="button"
                  onClick={() => void loadList()}
                  className="os-btn os-btn-outline os-btn-sm"
                  style={{ alignSelf: "flex-start" }}
                >
                  {t("skills.reload")}
                </button>
              </div>
            ) : skills.length === 0 ? (
              <div style={{ padding: "10px 8px", fontFamily: "var(--font-mono)", fontSize: 11, lineHeight: 1.5, color: "var(--text-muted)" }}>
                {t("i18n.noSkills")}
              </div>
            ) : (
              skills.map(listRow)
            )}
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 0, overflowY: "auto", padding: isMobile ? 14 : 20 }}>
          {pendingName !== null && (
            <div
              role="alert"
              style={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 14,
                padding: "10px 12px",
                borderRadius: "var(--nt-radius-md)",
                border: "1px solid color-mix(in srgb, var(--warning) 50%, var(--border))",
                background: "color-mix(in srgb, var(--warning) 8%, var(--bg-panel))",
                fontSize: 12.5,
                lineHeight: 1.45,
              }}
            >
              <span style={{ flex: 1 }}>{t("skills.discardSwitch")}</span>
              <button type="button" onClick={confirmSwitch} className="os-btn os-btn-primary os-btn-sm">
                {t("skills.switchConfirm")}
              </button>
              <button type="button" onClick={() => setPendingName(null)} className="os-btn os-btn-outline os-btn-sm">
                {t("common.cancel")}
              </button>
            </div>
          )}

          {loading && !data ? (
            <div
              role="status"
              aria-busy="true"
              data-skills-state="detail-loading"
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <span className="omp-meta">{t("i18n.loading")}</span>
              <Skeleton width="45%" height={22} radius={6} />
              <Skeleton height={isMobile ? 240 : 360} radius={12} />
            </div>
          ) : loadError && !data ? (
            <div
              role="alert"
              data-skills-state="error"
              className="omp-card"
              style={{
                padding: isMobile ? 14 : 18,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 10,
                borderColor: "color-mix(in srgb, var(--danger) 45%, var(--border))",
              }}
            >
              <div className="omp-eyebrow">{t("skills.directory")}</div>
              <h2 className="omp-page-title" style={{ fontSize: 22 }}>{t("skills.loadFailed")}</h2>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--text-muted)" }}>
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => void loadList()}
                className="os-btn os-btn-primary"
              >
                {t("skills.reload")}
              </button>
            </div>
          ) : !loading && skills.length === 0 && !detailError && !loadError ? (
            <div
              className="omp-card"
              data-skills-state="empty"
              style={{
                maxWidth: 560,
                margin: isMobile ? "2vh auto 0" : "6vh auto 0",
                padding: isMobile ? 18 : 24,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 12,
              }}
            >
              <div className="omp-eyebrow">{t("skills.directory")}</div>
              <h2 className="omp-page-title" style={{ fontSize: 24 }}>{t("skills.emptyTitle")}</h2>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: "var(--text-muted)" }}>
                {t("skills.emptyBody")}
              </p>
              <button
                type="button"
                onClick={() => onNewSkill(newSkillPrompt)}
                disabled={!data || !canStartChat}
                title={canStartChat ? t("skills.new") : t("skills.needProject")}
                className="os-btn os-btn-primary"
              >
                + {t("skills.new")}
              </button>
              <p className="omp-meta" style={{ margin: 0, lineHeight: 1.55 }}>
                {t("skills.emptyHint")} {t("skills.reloadHint")}
              </p>
            </div>
          ) : detailError ? (
            <div
              role="alert"
              className="omp-card"
              style={{
                padding: isMobile ? 14 : 18,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 10,
                fontSize: 13,
                lineHeight: 1.5,
                color: "var(--danger)",
                borderColor: "color-mix(in srgb, var(--danger) 45%, var(--border))",
              }}
            >
              <span>{detailError}</span>
              <button
                type="button"
                onClick={() => setDetailKey((key) => key + 1)}
                className="os-btn os-btn-outline os-btn-sm"
              >
                {t("skills.reload")}
              </button>
            </div>
          ) : detailLoading ? (
            <div
              role="status"
              aria-busy="true"
              data-skills-state="detail-loading"
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <span className="omp-meta">{t("i18n.loading")}</span>
              <Skeleton width="45%" height={22} radius={6} />
              <Skeleton height={isMobile ? 240 : 360} radius={12} />
            </div>
          ) : detail ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 19,
                      fontWeight: 500,
                      fontFamily: "var(--font-mono)",
                      color: "var(--text)",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {detail.skill.name}
                  </h2>
                  <div
                    className="omp-meta"
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 8,
                      marginTop: 5,
                      letterSpacing: "0.4px",
                      textTransform: "uppercase",
                    }}
                  >
                    <span>{detail.skill.source}</span>
                    <span title={detail.skill.filePath}>{shortenPath(detail.skill.filePath)}</span>
                    {detail.skill.mtimeMs !== null && (
                      <span>{formatModified(locale, detail.skill.mtimeMs)}</span>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => onEditWithAi(buildSkillEditPrompt(locale, detail.skill.filePath))}
                    disabled={!canStartChat}
                    title={canStartChat ? t("skills.editWithAi") : t("skills.needProject")}
                    className="os-btn os-btn-ghost os-btn-sm"
                  >
                    {t("skills.editWithAi")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteOpen(true);
                    }}
                    className="os-btn os-btn-destructive os-btn-sm"
                  >
                    {t("skills.delete")}
                  </button>
                </div>
              </div>

              {problems.length > 0 && (
                <div
                  role="status"
                  style={{
                    padding: "10px 12px",
                    borderRadius: "var(--nt-radius-md)",
                    border: "1px solid color-mix(in srgb, var(--warning) 45%, var(--border))",
                    background: "color-mix(in srgb, var(--warning) 8%, var(--bg-panel))",
                    fontSize: 12.5,
                    lineHeight: 1.55,
                  }}
                >
                  <strong style={{ color: "var(--warning)" }}>{t("skills.problem")}: </strong>
                  {problems.map((diagnostic) => diagnostic.message).join(" · ")}
                </div>
              )}

              {!detail.skill.hasSkillFile && (
                <div style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--text-muted)" }}>{t("skills.emptyFolder")}</div>
              )}

              <textarea
                value={content}
                onChange={(event) => {
                  setContent(event.target.value);
                  setSavedNotice(false);
                }}
                spellCheck={false}
                aria-label="SKILL.md"
                className="os-input"
                style={{
                  minHeight: isMobile ? 280 : 420,
                  fontFamily: "var(--font-mono)",
                  fontSize: 12.5,
                  lineHeight: 1.6,
                }}
              />

              {saveError && (
                <div
                  role="alert"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 6,
                    padding: "9px 12px",
                    borderRadius: "var(--nt-radius-md)",
                    border: "1px solid color-mix(in srgb, var(--danger) 40%, var(--border))",
                    background: "color-mix(in srgb, var(--danger) 8%, var(--bg-panel))",
                    fontSize: 12.5,
                    lineHeight: 1.5,
                    color: "var(--danger)",
                  }}
                >
                  <span>{t("skills.saveFailed")} {saveError}</span>
                  {saveError.includes("changed on disk") && (
                    <button
                      type="button"
                      onClick={() => setDetailKey((key) => key + 1)}
                      className="os-btn os-btn-ghost os-btn-sm"
                    >
                      {t("skills.reload")}
                    </button>
                  )}
                </div>
              )}
              {savedNotice && (
                <div
                  role="status"
                  className="omp-meta"
                  style={{ display: "flex", alignItems: "center", gap: 6, textTransform: "uppercase", color: "var(--success)" }}
                >
                  <span aria-hidden="true" className="os-live-dot" />
                  {t("skills.saved")}
                </div>
              )}

              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={!dirty || saving}
                  className="os-btn os-btn-primary"
                >
                  {saving ? t("skills.saving") : t("skills.save")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContent(savedContent);
                    setSaveError(null);
                    setSavedNotice(false);
                  }}
                  disabled={!dirty || saving}
                  className="os-btn os-btn-outline"
                >
                  {t("skills.discard")}
                </button>
                {dirty && (
                  <span style={{ fontSize: 12, color: "var(--warning)" }}>{t("skills.dirty")}</span>
                )}
              </div>
            </div>
          ) : (
            <div
              style={{
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-muted)",
                fontSize: 13,
                textAlign: "center",
              }}
            >
              {t("skills.select")}
            </div>
          )}
        </div>
      </div>

      {deleteOpen && detail && (
        <Dialog open onOpenChange={(next) => { if (!next && !deleting) setDeleteOpen(false); }}>
          <DialogContent
            bare
            layer={1200}
            showCloseButton={false}
            aria-modal="true"
            aria-label={t("skills.deleteTitle", { name: detail.skill.name })}
            overlayClassName="supports-backdrop-filter:backdrop-blur-none"
            overlayStyle={{ background: "var(--scrim)" }}
            style={{
              width: 420,
              maxWidth: "calc(100vw - 32px)",
              background: "var(--bg-panel)",
              border: "1px solid var(--border-strong)",
              borderRadius: "var(--radius-panel)",
              boxShadow: "var(--shadow-2)",
              padding: 20,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 600, letterSpacing: "-0.01em", color: "var(--text)" }}>
              {t("skills.deleteTitle", { name: detail.skill.name })}
            </h3>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "var(--text-muted)" }}>
              {t("skills.deleteBody")}
            </p>
            {deleteError && (
              <div role="alert" style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--danger)" }}>
                {t("skills.deleteFailed")} {deleteError}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                autoFocus
                onClick={() => setDeleteOpen(false)}
                disabled={deleting}
                className="os-btn os-btn-outline"
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className="os-btn os-btn-destructive"
              >
                {deleting ? t("skills.deleting") : t("skills.delete")}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
