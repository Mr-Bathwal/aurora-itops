// FILE: src/components/home/anchors.tsx  -  "ANCHOR" RAILS: hairline lines with a travelling pulse
// that connect blocks into one visual argument (storytelling)
// KEYWORDS: decorative positioned elements, CSS keyframe classes (anchor-fall / anchor-slide)
// driven by animation-delay, no DOM measuring (rails inherit their length from the content), exact
// grid arithmetic for gutter positions, aria-hidden decoration.
// 'use client'.
"use client";

// ReactNode: children type.
import type { ReactNode } from "react";
// cn(): class-name merge.
import { cn } from "@/lib/utils";

// WHY it exists (cross-Q): the page makes one argument (infrastructure breaks -> here is what
// watches it -> here is the proof); physically joining the blocks lets the eye follow it without
// reading.
/** The connective tissue the reference marks as "ANCHOR 1".
 *
 * The note in the design is a single arrow with the word *storytelling* on it, which is the
 * whole idea: the page makes one argument — infrastructure breaks, here is what watches it,
 * here is the proof — and the eye should be able to follow that argument without reading a
 * word first. So the blocks are physically joined. A rail down the left of the hero copy
 * with a node at each beat, a thread from the hero into the fleet, and short links between
 * the cards.
 *
 * Two rules keep it from becoming decoration. It is drawn at the opacity of a hairline, so
 * it reads as structure rather than as a graphic; and the travelling pulse always moves in
 * the direction the argument does — down the hero, down into the fleet, left to right across
 * the cards — so it is telling you where to look next rather than just twinkling.
 *
 // WHY no measuring (cross-Q): the rails are ordinary positioned elements that inherit their length
 // from the content they sit beside, so they survive reflow, font swaps and translated text without
 // a resize observer.
 * Nothing here measures the DOM. The rails are ordinary positioned elements that inherit
 * their length from the content they sit beside, which means they survive a reflow, a font
 * swap and a translated string without a resize observer anywhere.
 */

// Vertical rail background: a gradient that fades at both ends (transparent -> 13% white ->
// transparent).
const RAIL_V = "bg-[linear-gradient(180deg,transparent,rgba(255,255,255,0.13)_14%,rgba(255,255,255,0.13)_86%,transparent)]";
// Horizontal twin.
const RAIL_H = "bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.13)_14%,rgba(255,255,255,0.13)_86%,transparent)]";

/** A vertical rail with a bright segment falling down it. Absolutely positioned — give it
 * `left`/`top`/`bottom` through `className`. */
// AnchorRailV: a 1px-wide vertical line with a bright segment falling down it. Positioned by the
// caller through className.
export function AnchorRailV({ className, delay = 0 }: { className?: string; delay?: number }) {
  // RENDER: a decorative outer line (aria-hidden, no pointer events) plus an inner bright segment.
  return (
    <span aria-hidden className={cn("pointer-events-none absolute w-px overflow-hidden", RAIL_V, className)}>
      {/* Bright segment: the CSS class `anchor-fall` (globals.css) animates it downward; */}
      {/* `animationDelay` staggers several rails. */}
      <span
        className="anchor-fall absolute inset-x-0 top-0 h-[24%] bg-[linear-gradient(180deg,transparent,var(--brand),transparent)]"
        style={{ animationDelay: `${delay}s` }}
      />
    </span>
  );
}

/** The horizontal twin, for the gaps between cards. */
// AnchorRailH: horizontal version for gaps between cards (`anchor-slide`).
export function AnchorRailH({ className, delay = 0 }: { className?: string; delay?: number }) {
  return (
    <span aria-hidden className={cn("pointer-events-none absolute h-px overflow-hidden", RAIL_H, className)}>
      <span
        className="anchor-slide absolute inset-y-0 left-0 w-[38%] bg-[linear-gradient(90deg,transparent,var(--brand),transparent)]"
        style={{ animationDelay: `${delay}s` }}
      />
    </span>
  );
}

// AnchorBeat: wraps one block and adds a node dot centred on its left edge. WHY centred, not pinned
// to the first line (cross-Q): block heights differ from an 11px eyebrow to a 49px headline, so a
// first-line dot would be ragged.
/** One beat of the argument.
 *
 * The dot is centred on the block rather than pinned to its first line. Pinning looks more
 * correct in the abstract and is wrong in practice: the four blocks here run from an 11px
 * eyebrow to a 49px headline, so "half a line down" lands in a different place in each one
 * and the column of dots comes out ragged. Centring needs no measurement and stays true
 * through a reflow, a font swap or a longer translation. */
// Props: children and className.
export function AnchorBeat({ children, className }: { children: ReactNode; className?: string }) {
  // RENDER: relative wrapper; the dot is absolutely placed at the left, vertically centred.
  return (
    <div className={cn("relative", className)}>
      {/* Node dot (pulses via the anchor-node CSS class). */}
      <span
        aria-hidden
        className="anchor-node absolute -left-[27px] top-1/2 size-[7px] -translate-y-1/2 rounded-full border border-brand/70 bg-[#050505]"
      />
      {/* The wrapped content. */}
      {children}
    </div>
  );
}

// CardLinks: short links that sit in the gutters of a 3-column card row.
/** The links that sit in the gutters of the three-card row.
 *
 // Gutter maths (cross-Q): with 3 equal columns and gap g, a column is (W - 2g)/3, so gutter 1
 // starts at W/3 - 2g/3 and gutter 2 at 2W/3 - g/3 - exact at every width (a percentage guess is
 // not).
 * Placed by the grid's own arithmetic rather than by measuring anything: with three equal
 * columns and a gap of `g`, a column is `(W - 2g)/3` wide, so the first gutter starts at
 * `W/3 - 2g/3` and the second at `2W/3 - g/3`. That is exact at every width, which a
 * percentage guess is not.
 *
 * Hidden below `lg`, where the grid drops to two columns and one column and the gutters are
 * no longer where this maths says they are.
 */
// Props: gap in px and top offset.
export function CardLinks({ gap = 20, top = 56 }: { gap?: number; top?: number }) {
  const g = gap;
  // The two gutter positions as CSS calc() strings, with staggered animation delays.
  const gutters = [
    { left: `calc(33.3333% - ${(2 * g) / 3}px)`, delay: 0 },
    { left: `calc(66.6667% - ${g / 3}px)`, delay: 0.5 },
  ];

  // RENDER: wrapper hidden below lg (where the grid is not 3 columns).
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 hidden lg:block">
      {/* One positioned span per gutter containing a horizontal rail. */}
      {gutters.map((gutter) => (
        <span key={gutter.left} className="absolute" style={{ left: gutter.left, width: `${g}px`, top: `${top}px` }}>
          <AnchorRailH className="inset-x-0 top-0" delay={gutter.delay} />
        </span>
      ))}
    </span>
  );
}
