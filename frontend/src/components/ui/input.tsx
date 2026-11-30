// =====================================================================================
// FILE: ui/input.tsx  -  TEXT INPUT primitive (Base UI Input + Tailwind classes)
// =====================================================================================
// KEYWORDS: @base-ui/react Input, data-slot, focus-visible ring, aria-invalid styling, file input
// styles, cn().
// CROSS-Q: WHY wrap the primitive?  A: consistent height/border/focus ring across the app and one
// place to change them.
import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

// Input: `type` is passed through; the remaining input props (value, onChange, placeholder...) are
// forwarded.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      // Classes: fixed height, rounded border, transparent background, focus ring, invalid and
      // disabled states.
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
