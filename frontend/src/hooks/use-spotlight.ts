// FILE: src/hooks/use-spotlight.ts - a GLOBAL mouse-follow glow for every element with the CSS
// class `.spot`. KEYWORDS: one document-level listener (event delegation), Element.closest, CSS
// custom properties (--mx / --my) driving a radial-gradient.
// 'use client'.
"use client";

import { useEffect } from "react";

// Pattern: instead of every card adding its own listener, ONE listener on the document finds the
// card under the cursor (event delegation).
/** Tracks the cursor over any `.spot` element and exposes it as --mx/--my for the radial-gradient hover glow. */
export function useSpotlight() {
  useEffect(() => {
    // handleMove runs on every mouse move.
    function handleMove(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      // closest('.spot'): walk up from the event target to the nearest ancestor that has the class.
      const card = target?.closest(".spot") as HTMLElement | null;
      // Not over a spotlight card -> ignore.
      if (!card) return;
      // Card position on the screen, to convert page coordinates to card-relative ones.
      const rect = card.getBoundingClientRect();
      // Write the cursor position into CSS variables; the stylesheet uses var(--mx)/var(--my) in a
      // radial-gradient so the glow follows the pointer WITHOUT React re-rendering.
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    }
    // Register once on mount...
    document.addEventListener("mousemove", handleMove);
    // ...and remove on unmount (cleanup).
    return () => document.removeEventListener("mousemove", handleMove);
  }, []);
}
