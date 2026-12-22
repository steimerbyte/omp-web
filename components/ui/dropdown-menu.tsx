"use client"

import * as React from "react"
import { cn } from "cn"
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui"

function DropdownMenu({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  return <DropdownMenuPrimitive.Root data-slot="dropdown-menu" {...props} />
}

function DropdownMenuTrigger({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return (
    <DropdownMenuPrimitive.Trigger
      data-slot="dropdown-menu-trigger"
      className={cn("select-none", className)}
      {...props}
    />
  )
}

function DropdownMenuContent({
  className,
  sideOffset = 4,
  layer = 50,
  style,
  onClick,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & {
  /**
   * Die Ebene des Panels. Inline und nicht als Klasse, aus demselben Grund wie
   * am `DialogContent`: ein Menue im grossen Explorer-Fenster (Ebene 1300)
   * haengt am `body` und muss ueber dessen Panel liegen. Ein `z-index` aus
   * einer Utility-Klasse waere dafuer die zweite, stille Regel.
   */
  layer?: number
}) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        style={{ zIndex: layer, ...style }}
        // React-Portale blubbern durch den React-Baum, nicht durch den
        // DOM-Baum: ohne den Halt waehlt ein Klick auf einen Eintrag die Zeile
        // aus, deren Menueknopf ihn geoeffnet hat (gemessen: der Zeilen-Klick
        // lief nach `onSelect` ein zweites Mal).
        onClick={(event) => {
          onClick?.(event);
          event.stopPropagation();
        }}
        className={cn(
          "max-h-(--radix-dropdown-menu-content-available-height) min-w-36 origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-[var(--radius-panel)] border border-[var(--nt-outline-variant)] bg-popover p-1 text-popover-foreground shadow-[var(--shadow-2)] duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  )
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  inset?: boolean
  variant?: "default" | "destructive"
}) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        "group/dropdown-menu-item relative flex cursor-default items-center gap-1.5 rounded-[var(--nt-radius-md)] px-1.5 py-1 max-sm:min-h-[44px] text-sm outline-hidden select-none transition-colors duration-[var(--nt-duration-fast)] ease-[var(--nt-ease-out-cubic)] focus:bg-[var(--nt-hover)] focus:text-[var(--nt-on-hover)] data-[highlighted]:bg-[var(--nt-hover)] data-[highlighted]:text-[var(--nt-on-hover)] data-inset:pl-7 data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 data-[variant=destructive]:focus:text-destructive dark:data-[variant=destructive]:focus:bg-destructive/20 data-disabled:pointer-events-none data-disabled:opacity-[0.55] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 focus:*:[svg]:text-[var(--nt-on-hover)] data-[variant=destructive]:*:[svg]:text-destructive",
        className
      )}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
}
