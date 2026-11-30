// =====================================================================================
// FILE: ui/scroll-area.tsx  -  CUSTOM-STYLED SCROLL CONTAINER (Base UI ScrollArea: Root + Viewport
// + Scrollbar + Thumb + Corner)
// =====================================================================================
// KEYWORDS: Base UI compound primitive (the parts are separate components that share state through
// context), data-orientation, rounded-[inherit], focus-visible ring on the viewport, touch-none
// scrollbar.
// CROSS-Q: WHY a custom scrollbar?  A: native scrollbars look different on every OS; this keeps one
// theme-matched look while the viewport still scrolls natively (keyboard, wheel, touch).
// 'use client': the primitive uses state and effects.
"use client"

import * as React from "react"
import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area"

import { cn } from "@/lib/utils"

// ScrollArea: className and children are pulled out; other props go to the Root.
function ScrollArea({
  className,
  children,
  ...props
}: ScrollAreaPrimitive.Root.Props) {
  return (
    // Root: positions the scrollbar relative to the content.
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={cn("relative", className)}
      {...props}
    >
      {/* Viewport: the real scrollable element; inherits rounded corners; has a keyboard */}
      {/* focus ring. */}
      <ScrollAreaPrimitive.Viewport
        data-slot="scroll-area-viewport"
        className="size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1"
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      {/* The vertical scrollbar (default). */}
      <ScrollBar />
      {/* Corner: fills the square where two scrollbars meet. */}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  )
}

// ScrollBar: orientation 'vertical' (default) or 'horizontal' switches the sizes through data-
// orientation selectors.
function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      orientation={orientation}
      // Classes: thin track with padding; horizontal and vertical sizing variants.
      className={cn(
        "flex touch-none p-px transition-colors select-none data-horizontal:h-2.5 data-horizontal:flex-col data-horizontal:border-t data-horizontal:border-t-transparent data-vertical:h-full data-vertical:w-2.5 data-vertical:border-l data-vertical:border-l-transparent",
        className
      )}
      {...props}
    >
      {/* Thumb: the draggable part. */}
      <ScrollAreaPrimitive.Thumb
        data-slot="scroll-area-thumb"
        className="relative flex-1 rounded-full bg-border"
      />
    </ScrollAreaPrimitive.Scrollbar>
  )
}

export { ScrollArea, ScrollBar }
