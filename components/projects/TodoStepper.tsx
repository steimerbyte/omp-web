"use client";

import { Pressable } from "@/components/motion/Pressable";
import { useI18n } from "@/hooks/useI18n";

/**
 * The open-todo counter: a number with − and + beside it.
 *
 * A counter, not a checklist, on purpose. The value is a note to self, it is
 * settable to zero without deleting anything, and it fits on one card line
 * where a list would not.
 *
 * Server-deaf: it holds no state of its own. The parent owns the value and
 * re-renders with the new one, so the number on screen is never a guess.
 */
export function TodoStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  const { t } = useI18n();

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <span
        className="os-num"
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: 13,
          fontWeight: 500,
          color: "var(--text)",
        }}
      >
        {value}
      </span>
      <StepButton
        label="−"
        ariaLabel={`${t("projects.metric.todos")} −`}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
      />
      <StepButton label="+" ariaLabel={`${t("projects.metric.todos")} +`} onClick={() => onChange(value + 1)} />
    </div>
  );
}

/** One stepper button: a hairline square with the control radius. */
function StepButton({
  label,
  ariaLabel,
  onClick,
  disabled = false,
}: {
  label: string;
  ariaLabel: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className="max-sm:min-w-[44px] max-sm:min-h-[44px]"
      style={{
        width: 22,
        height: 22,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "var(--radius-control)",
        border: "1px solid var(--border-strong)",
        background: "var(--bg-panel)",
        color: disabled ? "var(--text-dim)" : "var(--text-muted)",
        fontFamily: "var(--font-mono)",
        fontSize: 12,
        lineHeight: 1,
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {label}
    </Pressable>
  );
}
