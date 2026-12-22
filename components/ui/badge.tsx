import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "group/badge inline-flex min-h-[20px] w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-[var(--nt-radius-sm)] border border-transparent px-[8px] py-[2px] text-[11px] font-bold leading-[1.35] whitespace-nowrap transition-colors duration-[var(--nt-duration-fast)] ease-[var(--nt-ease-out-cubic)] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--nt-primary)] text-[var(--nt-on-primary)] [a]:hover:bg-[var(--nt-hover)] [a]:hover:text-[var(--nt-on-hover)]",
        secondary:
          "bg-[var(--nt-secondary-container)] text-[var(--nt-on-secondary-container)] [a]:hover:bg-[var(--nt-hover)] [a]:hover:text-[var(--nt-on-hover)]",
        destructive:
          "bg-[var(--nt-error)] text-[var(--nt-on-error)] [a]:hover:bg-[var(--nt-hover)] [a]:hover:text-[var(--nt-on-hover)]",
        outline:
          "border-[var(--nt-outline-variant)] text-[var(--nt-on-surface)] [a]:hover:bg-[var(--nt-hover)] [a]:hover:text-[var(--nt-on-hover)]",
        ghost:
          "text-[var(--nt-on-surface)] hover:bg-[var(--nt-hover)] hover:text-[var(--nt-on-hover)]",
        link: "text-[var(--nt-primary)] underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
