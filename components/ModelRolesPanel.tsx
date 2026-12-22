"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { ModelRoleAssignment, ModelRoleScope } from "@/lib/api-types";
import {
  formatModelRoleSelector,
  getModelRoleThinkingLevel,
  getModelRoleThinkingOptions,
  type ModelRoleThinkingLevel,
} from "@/lib/model-role-selection";
import { useI18n } from "@/hooks/useI18n";
import { useIsMobile } from "@/hooks/useIsMobile";
import { SearchableSelect } from "./SearchableSelect";

interface ModelEntry {
  id: string;
  name: string;
  provider: string;
}

interface ModelsResponse {
  modelList?: ModelEntry[];
  thinkingLevels?: Record<string, string[]>;
}

interface Props {
  /** Working directory the roles are resolved against (project layer + model scope). */
  cwd: string | null;
  /** Notifies the shell that a role changed so open sessions refresh their picker. */
  onRolesChanged?: () => void;
}

const SCOPES: ModelRoleScope[] = ["global", "project"];

function selectorFor(model: ModelEntry): string {
  return `${model.provider}/${model.id}`;
}

const monoLabel: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: 9,
  fontWeight: 500,
  letterSpacing: "0.8px",
  textTransform: "uppercase",
  color: "var(--text-muted)",
};

/**
 * Assign a model to each of omp's roles.
 *
 * omp routes work by role rather than by "the current model": `default` runs
 * ordinary turns, `smol` runs cheap subagent work, `slow` runs deep reasoning,
 * `plan` drives plan mode, `commit` writes changelogs. This panel writes the
 * same `modelRoles` record `omp`'s `/model` selector writes, so an assignment
 * made here is what the next terminal session uses too.
 */
export function ModelRolesPanel({ cwd, onRolesChanged }: Props) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const [roles, setRoles] = useState<ModelRoleAssignment[]>([]);
  const [models, setModels] = useState<ModelEntry[]>([]);
  const [thinkingLevels, setThinkingLevels] = useState<Record<string, string[]>>({});
  const [scope, setScope] = useState<ModelRoleScope>("global");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!cwd) {
      setRoles([]);
      setModels([]);
      setThinkingLevels({});
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const query = `?cwd=${encodeURIComponent(cwd)}`;
      const [rolesRes, modelsRes] = await Promise.all([
        fetch(`/api/model-roles${query}`, signal ? { signal } : undefined),
        fetch(`/api/models${query}`, signal ? { signal } : undefined),
      ]);
      if (!rolesRes.ok) throw new Error(`HTTP ${rolesRes.status}`);
      const rolesData = await rolesRes.json() as { roles?: ModelRoleAssignment[]; error?: string };
      if (rolesData.error) throw new Error(rolesData.error);
      if (!modelsRes.ok) throw new Error(`HTTP ${modelsRes.status}`);
      const modelsData = await modelsRes.json() as ModelsResponse;
      setRoles(rolesData.roles ?? []);
      setModels(modelsData.modelList ?? []);
      setThinkingLevels(modelsData.thinkingLevels ?? {});
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [cwd]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const assign = useCallback(async (role: string, selector: string | null) => {
    if (!cwd) return;
    setPendingRole(role);
    setError(null);
    try {
      const res = await fetch("/api/model-roles", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cwd, role, selector, scope }),
      });
      const data = await res.json() as { roles?: ModelRoleAssignment[]; error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? `HTTP ${res.status}`);
      setRoles(data.roles ?? []);
      onRolesChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPendingRole(null);
    }
  }, [cwd, scope, onRolesChanged]);

  const visibleRoles = useMemo(() => roles.filter((role) => !role.hidden), [roles]);

  if (!cwd) {
    return <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("roles.needsProject")}</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Hidden at <=760 px so the mobile content starts with "Speichern in". */}
      <div data-models-intro>
        <div className="os-eyebrow" style={{ marginBottom: 6 }}>{t("roles.title")}</div>
        <div style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.55 }}>
          {t("roles.description")}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span style={{ ...monoLabel, color: "var(--text-muted)", fontSize: 11 }}>{t("roles.scope")}</span>
        <div style={{ display: "inline-flex", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-control)", background: "var(--bg-panel)", overflow: "hidden" }}>
          {SCOPES.map((option) => (
            <button
              key={option}
              onClick={() => setScope(option)}
              className="max-[900px]:min-h-[44px]"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 44,
                height: isMobile ? 44 : 30,
                padding: "0 10px",
                border: "none",
                borderRight: option === "global" ? "1px solid var(--border)" : "none",
                borderRadius: "var(--radius-control)",
                background: scope === option ? "var(--accent-soft)" : "transparent",
                color: scope === option ? "var(--accent-text)" : "var(--text-muted)",
                cursor: "pointer",
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fontWeight: scope === option ? 600 : 500,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              {option === "global" ? t("roles.scopeGlobal") : t("roles.scopeProject")}
            </button>
          ))}
        </div>
        <span style={{ fontSize: 11, color: "var(--text-muted)", background: "var(--bg-subtle)", border: "1px solid var(--border)", borderRadius: 5, padding: "4px 8px", fontFamily: "var(--font-mono)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {scope === "global" ? "~/.omp/agent/config.yml" : ".omp/config.yml"}
        </span>
      </div>

      {error && (
        <div style={{ fontSize: 11, color: "var(--danger)", fontFamily: "var(--font-mono)" }}>{error}</div>
      )}

      {loading ? (
        <div style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{t("i18n.loading")}</div>
      ) : (
        <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-panel)", overflow: "hidden", background: "var(--bg-panel)" }}>
          {/* Mono table head, as on the instrument panels. */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              height: 30,
              padding: "0 12px",
              background: "var(--bg-subtle)",
              borderBottom: "1px solid var(--border)",
              ...monoLabel,
            }}
          >
            <span style={{ width: 76, flexShrink: 0 }}>Role</span>
            <span style={{ flex: 1 }}>Model</span>
            <span>{t("roles.thinking")}</span>
          </div>
          {visibleRoles.map((role) => {
            const current = role.resolved ? `${role.resolved.provider}/${role.resolved.modelId}` : "";
            const currentThinkingLevel = getModelRoleThinkingLevel(role.selector);
            const thinkingKey = role.resolved ? `${role.resolved.provider}:${role.resolved.modelId}` : "";
            const thinkingOptions = getModelRoleThinkingOptions(thinkingLevels[thinkingKey]);
            return (
              <div
                key={role.role}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  padding: "8px 12px",
                  borderBottom: "1px solid var(--border)",
                  background: "var(--bg-panel)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span
                    title={t(`roles.source.${role.source}`)}
                    style={{
                      flexShrink: 0,
                      width: 76,
                      fontFamily: "var(--font-mono)",
                      fontSize: 10,
                      fontWeight: 500,
                      letterSpacing: "0.6px",
                      textTransform: "uppercase",
                      color: "var(--text-muted)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {role.tag ?? role.role}
                  </span>

                  <div style={{ minWidth: 0, flex: "0 1 130px" }}>
                    <div style={{ fontSize: 12, color: "var(--text)", fontWeight: 500 }}>{role.name}</div>
                    <div style={{ fontSize: 10, color: "var(--text-dim)", fontFamily: "var(--font-mono)" }}>
                      {t(`roles.source.${role.source}`)}
                    </div>
                  </div>

                  <SearchableSelect
                    value={current}
                    disabled={pendingRole === role.role}
                    ariaLabel={role.name}
                    style={{ flex: "2 1 190px", minWidth: 150 }}
                    onChange={(value) => {
                      if (!value) {
                        void assign(role.role, null);
                        return;
                      }
                      const selectedModel = models.find((model) => selectorFor(model) === value);
                      const supported = selectedModel
                        ? thinkingLevels[`${selectedModel.provider}:${selectedModel.id}`]
                        : undefined;
                      const preservedLevel = getModelRoleThinkingLevel(role.selector);
                      const nextLevel = getModelRoleThinkingOptions(supported).includes(preservedLevel)
                        ? preservedLevel
                        : "inherit";
                      void assign(role.role, formatModelRoleSelector(value, nextLevel));
                    }}
                    options={[
                      { value: "", label: t("roles.unset") },
                      ...models.map((model) => ({
                        value: selectorFor(model),
                        label: `${model.name} — ${model.provider}`,
                        searchText: selectorFor(model),
                      })),
                      ...current && !models.some((model) => selectorFor(model) === current)
                        ? [{ value: current, label: current }]
                        : [],
                    ]}
                  />

                  {role.warning && (
                    <span title={role.warning} style={{ color: "var(--warning)", fontSize: 11, fontFamily: "var(--font-mono)" }}>!</span>
                  )}
                </div>

                {role.resolved && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", paddingLeft: isMobile ? 0 : 86 }}>
                    <span style={{ ...monoLabel, color: "var(--text-dim)", whiteSpace: "nowrap" }}>
                      {t("roles.thinking")}
                    </span>
                    <div
                      role="group"
                      aria-label={`${role.name} ${t("roles.thinking")}`}
                      style={{
                        display: "flex",
                        flex: "1 1 auto",
                        minWidth: 0,
                        flexWrap: "wrap",
                        gap: 3,
                      }}
                    >
                      {thinkingOptions.map((level: ModelRoleThinkingLevel) => {
                        const active = currentThinkingLevel === level;
                        return (
                          <button
                            key={level}
                            type="button"
                            aria-pressed={active}
                            disabled={pendingRole === role.role}
                            title={level === "inherit" ? t("roles.thinkingInherit") : level}
                            onClick={() => {
                              if (active) return;
                              void assign(role.role, formatModelRoleSelector(current, level));
                            }}
                            className="max-[900px]:min-h-[44px]"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              minWidth: isMobile ? 44 : undefined,
                              padding: isMobile ? "8px 9px" : "3px 8px",
                              border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
                              borderRadius: "var(--radius-control)",
                              background: active ? "var(--accent-soft)" : "transparent",
                              color: active ? "var(--accent-text)" : "var(--text-muted)",
                              cursor: pendingRole === role.role ? "not-allowed" : "pointer",
                              fontFamily: "var(--font-mono)",
                              fontSize: 11,
                              fontWeight: active ? 600 : 400,
                              lineHeight: 1.2,
                              opacity: pendingRole === role.role ? 0.55 : 1,
                            }}
                          >
                            {level}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
