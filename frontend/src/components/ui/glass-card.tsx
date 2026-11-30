// =====================================================================================
// FILE: ui/glass-card.tsx  -  FROSTED-GLASS CARD whose highlight follows the cursor (CSS custom
// properties --spot-x / --spot-y)
// =====================================================================================
// KEYWORDS: useMousePosition hook (returns ref, x, y, onMouseMove), CSS variables set via the style
// prop, `.glass-panel` class in globals.css (backdrop-blur + radial-gradient at var(--spot-x)
// var(--spot-y)), `as CSSProperties` cast for custom properties.
// STATUS NOTE: not currently imported by any page (available primitive).
// CROSS-Q: WHY CSS variables and not per-frame JS styles?  A: the browser re-paints the gradient
// from the variables; React only updates two numbers.
// 'use client': mouse events.
"use client";

import type { CSSProperties, HTMLAttributes } from "react";
import { useMousePosition } from "@/hooks/use-mouse-position";
import { cn } from "@/lib/utils";

// GlassCard component.
/** Frosted-glass card whose highlight follows the cursor — the "Glassmorphism 2.0"
 * material: backdrop-blur-2xl, a hairline white border, and a radial spotlight
 * positioned live via CSS custom properties instead of JS-driven style recalculation. */
// className/style/children are pulled out; other div props are forwarded.
export function GlassCard({ className, style, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  // x, y = pointer position relative to the card; onMouseMove updates them.
  const { ref, x, y, onMouseMove } = useMousePosition<HTMLDivElement>();

  return (
    // The card element.
    <div
      ref={ref}
      onMouseMove={onMouseMove}
      // Merge the caller's style with the two CSS variables (cast because TypeScript doesn't know
      // custom properties).
      style={{ ...style, "--spot-x": `${x}px`, "--spot-y": `${y}px` } as CSSProperties}
      // `.glass-panel` provides the glass look (see globals.css).
      className={cn("glass-panel", className)}
      {...props}
    >
      {children}
    </div>
  );
}
