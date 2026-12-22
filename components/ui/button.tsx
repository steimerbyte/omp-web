import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button shrink-0 select-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "os-btn os-btn-default",
        outline: "os-btn os-btn-outline",
        secondary: "os-btn os-btn-secondary",
        ghost: "os-btn os-btn-ghost",
        destructive: "os-btn os-btn-destructive",
        link: "text-[var(--nt-primary)] underline underline-offset-4 hover:underline",
      },
      size: {
        default: "",
        xs: "os-btn-sm",
        sm: "os-btn-sm",
        lg: "os-btn-lg",
        icon: "os-btn-icon",
        "icon-xs": "os-btn-icon-sm",
        "icon-sm": "os-btn-icon-sm",
        "icon-lg": "os-btn-icon-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
