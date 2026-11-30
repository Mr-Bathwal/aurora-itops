// FILE: ui/panel-menu.tsx - a DECORATIVE '...' button for panel headers (it opens nothing; the
// comment above says so).
// STATUS NOTE: not currently imported by any page.
// 'use client': kept as a client component for consistency with other interactive primitives.
"use client";

// lucide-react icon.
import { MoreHorizontal } from "lucide-react";

/** Decorative "..." affordance in a bento panel header — matches the reference
 * mockup's widget chrome. Not wired to a real menu (nothing to configure per-panel yet). */
// PanelMenu: a plain button with an accessible label.
export function PanelMenu() {
  return (
    // type='button' avoids accidental form submits; aria-label names it for screen readers.
    <button type="button" aria-label="Panel options" className="text-faint transition-colors hover:text-foreground">
      <MoreHorizontal size={16} />
    </button>
  );
}
