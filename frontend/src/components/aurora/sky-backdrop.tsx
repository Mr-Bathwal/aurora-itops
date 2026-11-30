// FILE: src/components/aurora/sky-backdrop.tsx - THE SHARED FIXED BACKGROUND (image + scrim +
// vignette) USED BY LOGIN / RUN / AUTO-REMEDIATE
// KEYWORDS: position: fixed layer at a negative z-index, next/image `fill` + `priority` + `sizes`,
// CSS-only drift animation (compositor-friendly), per-page props (src, opacity, scrim), gradient
// overlays.
// next/image: optimised image component.
import Image from "next/image";

// WHY fixed, not scrolling (cross-Q): the page becomes one continuous space its sections float
// through, instead of a stack of unrelated screens.
/** A fixed field of light the page scrolls over.
 *
 * Fixed rather than scrolling on purpose: the page becomes one continuous space that its
 * sections float through, which is what stops a long stack of bands reading as a run of
 * unrelated screens. It sits at a negative z-index inside `main`, whose own `relative z-1`
 * opens the stacking context that keeps it from escaping up behind the navbar.
 *
 // Readability is solved by two per-page values: `opacity` (how much of the artwork survives) and
 // `scrim` (a dark pool under the text column). The edge vignette is shared.
 * Two things do the readability work, and both are per-page because the artwork and the
 * layout differ. `opacity` decides how much of the image survives against black; `scrim` is a
 * dark pool placed under whatever column carries the small text. The edge vignette is shared,
 * because every page wants the field to fall off rather than be cropped by the viewport.
 *
 // WHY the drift is CSS (cross-Q): it runs for the page's whole life, and the browser compositor
 // can animate it without paying a JavaScript frame.
 * The drift is CSS rather than a motion value: it runs for the life of the page, and there is
 * no reason to pay a JS frame for something the compositor can do on its own.
 *
 // This replaced three near-identical copies that had drifted apart (a DRY refactor).
 * This replaced three near-identical copies that had drifted apart in everything except the
 * two numbers that were actually meant to differ.
 */
// SkyBackdrop props: src (image path), opacity, scrim (CSS gradient string) and an optional
// vignette with a default.
export function SkyBackdrop({
  src,
  opacity,
  scrim,
  vignette = "radial-gradient(120% 92% at 50% 50%, transparent 38%, rgba(2,3,4,0.78) 100%)",
}: {
  src: string;
  /** How much of the artwork survives against the black floor. */
  opacity: number;
  /** A CSS radial-gradient, sized and placed under the page's own text column. */
  scrim: string;
  vignette?: string;
}) {
  // RENDER: aria-hidden decoration; `pointer-events-none` so it never blocks clicks; `-z-10` puts
  // it behind the content.
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-black">
      {/* Drifting image layer (the `plexus-drift` CSS animation lives in globals.css). */}
      <div className="plexus-drift absolute inset-0">
        {/* `fill` = fill the parent; `priority` = preload (it is above the fold); */}
        {/* `sizes='100vw'` = tell the browser the image is full width so it picks a suitable */}
        {/* source. */}
        <Image src={src} alt="" fill priority sizes="100vw" className="object-cover" style={{ opacity }} />
      </div>
      {/* Overlay: the scrim and the vignette as two stacked gradients in one background */}
      {/* value. */}
      <div className="absolute inset-0" style={{ background: `${scrim}, ${vignette}` }} />
    </div>
  );
}
