// FILE: src/components/aurora/section-label.tsx - a tiny uppercase label that titles a group of
// controls/rows. KEYWORDS: children slot, cn() merge for className override.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Props: children (the label text) and an optional className.
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  // RENDER: a div with small caps styling; `className` is merged last so callers can override
  // spacing.
  return (
    <div className={cn("mt-6 mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint", className)}>
      {/* The label text. */}
      {children}
    </div>
  );
}
