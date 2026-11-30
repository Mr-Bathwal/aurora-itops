// =====================================================================================
// FILE: ui/badge.tsx  -  SMALL PILL LABEL (shadcn-style primitive built on @base-ui/react + class-
// variance-authority)
// =====================================================================================
// KEYWORDS: cva (class-variance-authority = map a `variant` prop to a class string), useRender +
// mergeProps from Base UI (the `render` prop lets a caller change the element, e.g. render the
// badge as a link, while props are merged), data-slot attribute, cn() class merging.
// CROSS-Q: WHY cva?  A: variants (default / secondary / destructive / outline / ghost / link) live
// in ONE typed table instead of conditional strings scattered around. WHY a `render` prop?  A:
// polymorphism without an `as` prop - same pattern as Radix's asChild. WHY Base UI and not Radix?
// A: this project's shadcn setup is generated on Base UI primitives.
// mergeProps combines two sets of props (class names, handlers) correctly; useRender renders either
// the default tag or the caller's `render` element.
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
// cva builds a function (variant props) -> class string; VariantProps derives the TypeScript types
// from it.
import { cva, type VariantProps } from "class-variance-authority"

// cn: clsx + tailwind-merge.
import { cn } from "@/lib/utils"

// badgeVariants: base classes (the long string) + the `variants` table + default.
const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      // The `variant` axis: each key is a look.
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    // If no variant is passed, use 'default'.
    defaultVariants: {
      variant: "default",
    },
  }
)

// Badge component: className, variant (default 'default') and `render` are pulled out; the rest of
// the span props are forwarded.
function Badge({
  className,
  variant = "default",
  render,
  ...props
// Props type = Base UI's span props + the variant prop type.
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  // useRender returns the element to render.
  return useRender({
    // Default element: <span>.
    defaultTagName: "span",
    // Merge our classes with the caller's props.
    props: mergeProps<"span">(
      {
        // Final class = variant classes merged with the caller's className (the caller wins on
        // conflicts).
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    // Lets the caller render a different element (e.g. an <a>).
    render,
    // state: data attributes for styling hooks (data-slot / variant).
    state: {
      slot: "badge",
      variant,
    },
  })
}

// Export the component and the variants table (so other components can reuse the badge styles).
export { Badge, badgeVariants }
