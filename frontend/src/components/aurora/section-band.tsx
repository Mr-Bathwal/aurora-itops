// FILE: src/components/aurora/section-band.tsx - A FULL-WIDTH "CHAPTER" BAND (alternating dark
// floor / raised surface)
// KEYWORDS: full-bleed layout inside a constrained container (negative margins `calc(50% - 50vw)`),
// CSS variable --sbw (scrollbar width) to avoid horizontal scroll, tone variants ('floor' |
// 'raised'), children slot.
// ReactNode type for children.
import type { ReactNode } from "react";
// cn() merges class names.
import { cn } from "@/lib/utils";

// WHY alternating bands (cross-Q): a page that is all one shade has no sense of where one idea ends
// and the next begins; alternation makes it read as chapters.
/** A full-bleed section band.
 *
 * The reference builds its page out of alternating blocks — the near-black floor, and
 * raised #0C0F14 sections that carry the feature content — and that alternation is a large
 * part of why it reads as chaptered rather than as one unbroken scroll. A page that is all
 * one shade has no sense of where one idea ends and the next begins.
 *
 // BREAKING OUT of the page's max-width: margin-left/right = 50% - 50vw pulls the band to the
 // viewport edges; subtracting half the scrollbar width (--sbw, published by SmoothScroll) stops it
 // from creating a horizontal scrollbar.
 * Breaks out of the shell's max-width the same way the hero does: symmetric negative margins
 * tied to the viewport, minus the scrollbar (see SmoothScroll) so it never adds a horizontal
 * scroll. `tone="raised"` paints the surface and gives the band a lit lip top and bottom;
 * `tone="floor"` is transparent, so the page's own near-black shows through.
 */
// Props: tone (default 'floor'), plus class overrides for the band and its inner container.
export function SectionBand({
  children,
  tone = "floor",
  className,
  innerClassName,
}: {
  children: ReactNode;
  tone?: "floor" | "raised";
  className?: string;
  innerClassName?: string;
}) {
  // RENDER: <section> band; the 'raised' tone adds a lighter background plus two hairline lips.
  return (
    <section
      className={cn("relative", tone === "raised" && "bg-[var(--bg-2)]", className)}
      style={{
        marginLeft: "calc(50% - 50vw + var(--sbw, 0px) / 2)",
        marginRight: "calc(50% - 50vw + var(--sbw, 0px) / 2)",
      }}
    >
      {/* Raised only: thin highlight lines along the top and bottom edges. */}
      {tone === "raised" && (
        <>
          {/* Top lip (1px, 6% white). */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/[0.06]" />
          {/* Bottom lip. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-white/[0.06]" />
        </>
      )}
      {/* Inner container: re-centres the content to a readable width with generous vertical */}
      {/* padding. */}
      <div className={cn("mx-auto max-w-screen-xl px-6 py-24 sm:px-8", innerClassName)}>{children}</div>
    </section>
  );
}
