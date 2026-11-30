// =====================================================================================
// FILE: ui/separator.tsx  -  THIN DIVIDER LINE (horizontal or vertical) built on Base UI's
// Separator
// =====================================================================================
// KEYWORDS: orientation prop -> data-horizontal / data-vertical attributes used by Tailwind
// variants (data-horizontal:h-px etc.), role='separator' semantics from the primitive.
"use client"

import { Separator as SeparatorPrimitive } from "@base-ui/react/separator"

import { cn } from "@/lib/utils"

// orientation defaults to 'horizontal'.
function Separator({
  className,
  orientation = "horizontal",
  ...props
}: SeparatorPrimitive.Props) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      // 1px line: horizontal = full-width and 1px tall, vertical = 1px wide and stretched to its
      // row height.
      className={cn(
        "shrink-0 bg-border data-horizontal:h-px data-horizontal:w-full data-vertical:w-px data-vertical:self-stretch",
        className
      )}
      {...props}
    />
  )
}

export { Separator }
