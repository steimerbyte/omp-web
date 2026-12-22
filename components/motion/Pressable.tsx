"use client";

import { motion } from "motion/react";
import type { HTMLMotionProps } from "motion/react";
import { forwardRef } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ReactNode } from "react";

/**
 * Die geteilte Knopf-Hülle: ein `motion.button` ohne eigene Druckanimation.
 *
 * Noctalia-Shell-Knöpfe (`.os-btn*`) beantworten Hover, Gedrückt und Fokus
 * mit Farbwechseln über 100 ms EaseOutCubic und skalieren, federn oder
 * blitzen nie. `Pressable` setzt deshalb kein `whileTap` und keine eigene
 * `transition`; Aufrufer behalten ihre Klassen und Inline-Styles, die
 * Zustandswechsel kommen aus dem CSS. `tint` bleibt als Prop akzeptiert,
 * damit bestehende Aufrufer nicht umgebaut werden müssen, ist aber inert.
 *
 * **Ein optionaler `tooltip` ändert das Layout nicht.** Radix'
 * `Tooltip.Trigger` rendert `asChild`, mischt seine Props über `Slot` direkt
 * auf das Kind — der Trigger *ist* also der `motion.button`, kein `<span>`
 * darum herum.
 */
export const Pressable = forwardRef<HTMLButtonElement, HTMLMotionProps<"button"> & {
  /** Legacy-Opt-in, inert: die Druckfarbe kommt jetzt aus CSS-Klassen. */
  tint?: boolean;
  /** Shows a Radix tooltip on hover/focus. Omit it and no tooltip is rendered. */
  tooltip?: string;
  children?: ReactNode;
}>(function Pressable({ tint, tooltip, style, children, ...rest }, ref) {
  void tint;

  const button = (
    <motion.button ref={ref} style={style} {...rest}>
      {children}
    </motion.button>
  );

  if (!tooltip) return button;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
});
