"use client"

import * as React from "react"
import { cn } from "cn"

/** Der 40×24-Schalter der Einstellungs-Panels (Noctalia Shell toggle.cpp):
 *  1 px OutlineVariant, Unchecked = OutlineVariant, Checked = Primary,
 *  18×18 OnPrimary-Thumb mit 3 px Inset und 16 px Fahrt, 100 ms EaseOutCubic.
 *  Zustände (Hover, Fokus, Disabled) stehen in `.os-toggle` in globals.css;
 *  nur die Geometrie und die Thumb-Fahrt bleiben inline, damit der Unit-Test
 *  die 40 px Breite im Markup sieht. */
function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
  className,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      data-slot="toggle"
      onClick={onChange}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={checked}
      className={cn("os-toggle", className)}
      style={{
        width: 40,
        height: 24,
      }}
    >
      <span
        className="os-toggle-thumb"
        style={{
          transform: checked ? "translateX(16px)" : "none",
        }}
      />
    </button>
  )
}

export { Toggle }
