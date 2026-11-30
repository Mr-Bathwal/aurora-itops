// =====================================================================================
// FILE: ui/button.tsx  -  THE BUTTON PRIMITIVE (shadcn-style, Base UI + cva): 6 variants x 8 sizes
// =====================================================================================
// KEYWORDS: @base-ui/react Button (accessible button behaviour), class-variance-authority variants
// + sizes + defaultVariants, data-slot='button', Tailwind arbitrary variants (has-data-[icon=...],
// in-data-[slot=button-group]), cn().
// CROSS-Q: WHY a wrapper around a primitive?  A: the primitive gives correct button semantics/focus
// handling; our wrapper adds the design-system look. WHY `size` variants like icon-xs?  A: square
// icon buttons need fixed widths rather than horizontal padding. WHY data-slot?  A: stable hook for
// CSS/tests and for parent components (e.g. button-group) to style children.
// Base UI's unstyled Button (handles disabled, keyboard and focus correctly).
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// buttonVariants: base styles shared by every button (layout, rounded corners, focus ring, disabled
// state, svg sizing).
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      // variant: default (solid primary), outline, secondary, ghost (no background until hover),
      // destructive (red tint), link (text-only).
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/80",
        outline:
          "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:underline",
      },
      // size: default/xs/sm/lg (height + padding; they adjust padding when an inline icon is
      // present) and the square icon sizes.
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
      },
    },
    // Defaults: variant 'default', size 'default'.
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

// Button: variant and size default; everything else (onClick, disabled, children...) is forwarded.
function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    // Render the Base UI button with our classes.
    <ButtonPrimitive
      // data-slot: a stable attribute other components/CSS can target.
      data-slot="button"
      // buttonVariants({variant, size, className}) -> one merged class string.
      className={cn(buttonVariants({ variant, size, className }))}
      // Spread the remaining props (must come last so callers can override).
      {...props}
    />
  )
}

// Export both so non-button elements (e.g. links) can reuse the button look.
export { Button, buttonVariants }
