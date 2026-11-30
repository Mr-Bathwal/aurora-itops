// =====================================================================================
// FILE: ui/card.tsx  -  CARD + HEADER / TITLE / DESCRIPTION / ACTION / CONTENT / FOOTER (shadcn
// layout primitives)
// =====================================================================================
// KEYWORDS: compound components (many small components that compose a card), data-slot attributes,
// CSS variable --card-spacing, container queries (@container/card-header), group-
// data-[size=sm]/card (child reacts to parent's data attribute), cn().
// CROSS-Q: WHY many small components instead of one with props?  A: each region can be omitted or
// reordered, and each takes its own className. WHY a data-size attribute + group selectors?  A: the
// parent's size switches every child's spacing/text size without prop drilling.
import * as React from "react"

import { cn } from "@/lib/utils"

// Card: the outer container; `size` ('default' | 'sm') sets the spacing variable through data-size.
function Card({
  className,
  size = "default",
  ...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm" }) {
  return (
    // data-slot / data-size let children and CSS react to the card.
    <div
      data-slot="card"
      data-size={size}
      // Base classes: column flex, rounded, card background + ring, spacing from --card-spacing.
      className={cn(
        "group/card flex flex-col gap-(--card-spacing) overflow-hidden rounded-xl bg-card py-(--card-spacing) text-sm text-card-foreground ring-1 ring-foreground/10 [--card-spacing:--spacing(4)] has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:[--card-spacing:--spacing(3)] data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl",
        className
      )}
      {...props}
    />
  )
}

// CardHeader: grid for title/description with an optional action in the right column.
function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "group/card-header @container/card-header grid auto-rows-min items-start gap-1 rounded-t-xl px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)",
        className
      )}
      {...props}
    />
  )
}

// CardTitle: heading text styles (smaller when the card is size 'sm').
function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "font-heading text-base leading-snug font-medium group-data-[size=sm]/card:text-sm",
        className
      )}
      {...props}
    />
  )
}

// CardDescription: muted secondary text.
function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

// CardAction: pinned top-right of the header (column 2, spanning both rows).
function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

// CardContent: horizontal padding only.
function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-(--card-spacing)", className)}
      {...props}
    />
  )
}

// CardFooter: bordered bottom strip with a subtle background.
function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center rounded-b-xl border-t bg-muted/50 p-(--card-spacing)",
        className
      )}
      {...props}
    />
  )
}

// Named exports of all the parts.
export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
