// =====================================================================================
// FILE: ui/magnetic.tsx  -  "MAGNETIC" HOVER EFFECT: the wrapped element is pulled toward the
// cursor and springs back on leave
// =====================================================================================
// KEYWORDS: framer-motion useMotionValue + useSpring (physics-based smoothing without re-renders),
// mouse position relative to the element centre, `strength` multiplier, wrapper only (the child's
// own hover/click keeps working).
// STATUS NOTE: not currently imported by any page (available primitive).
// CROSS-Q: WHY MotionValues and not state?  A: they update the DOM transform directly, so mouse
// moves never re-render React. WHY a spring?  A: a natural overshoot/settle feel on release.
// 'use client': mouse events and animation.
"use client";

import { useRef, type MouseEvent, type ReactNode } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

/** Pulls its child toward the cursor on hover, spring-released on leave — the
 * "magnetic button" micro-interaction. Wrap any element; it only moves the wrapper,
 * so the child's own hover/focus/click behavior is untouched. */
// Magnetic: `strength` = fraction of the offset applied (default 0.35).
export function Magnetic({ children, strength = 0.35 }: { children: ReactNode; strength?: number }) {
  // Ref to measure the wrapper.
  const ref = useRef<HTMLDivElement>(null);
  // x/y: raw target offsets (MotionValues).
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  // springX/springY: smoothed versions (stiffness 200, damping 14).
  const springX = useSpring(x, { stiffness: 200, damping: 14, mass: 0.5 });
  const springY = useSpring(y, { stiffness: 200, damping: 14, mass: 0.5 });

  // On mouse move: offset = (cursor - element centre) * strength.
  function handleMove(e: MouseEvent<HTMLDivElement>) {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    x.set((e.clientX - (rect.left + rect.width / 2)) * strength);
    y.set((e.clientY - (rect.top + rect.height / 2)) * strength);
  }

  // On leave: target back to 0 (the spring eases it home).
  function handleLeave() {
    x.set(0);
    y.set(0);
  }

  // motion.div applies the springed x/y as a CSS transform.
  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ x: springX, y: springY }}
      className="inline-block"
    >
      {/* The wrapped child. */}
      {children}
    </motion.div>
  );
}
