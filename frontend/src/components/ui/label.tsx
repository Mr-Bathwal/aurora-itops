// =====================================================================================
// FILE: ui/label.tsx  -  FORM LABEL primitive
// =====================================================================================
// KEYWORDS: native <label> (clicking it focuses its input via htmlFor), disabled styling driven by
// the parent's group data attribute, cn().
"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

// Label: className plus all label props (htmlFor, children...).
function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      // Classes: flex row, small medium text, and dimmed/non-interactive when a surrounding group
      // has data-disabled.
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Label }
