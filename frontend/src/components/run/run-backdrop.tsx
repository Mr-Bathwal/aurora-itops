// FILE: src/components/run/run-backdrop.tsx - the constellation image behind /run, with a scrim (a
// dark gradient overlay) that protects the page heading's legibility.
// Reusable full-bleed background component (image + opacity + scrim).
import { SkyBackdrop } from "@/components/aurora/sky-backdrop";

// WHY a light scrim (cross-Q): everything with small text (rail, trace, report) brings its OWN
// opaque surface, so the sky can stay visible; only the heading sits on bare background and needs
// the dark patch.
/** The constellation field behind /run.
 *
 * The console's right half has a hairline and no fill so this reads straight through it, which
 * is the whole reason the robot looks like it is standing in the page rather than on a plate.
 * That only works if the sky survives the middle of the viewport, so the scrim is far lighter
 * than it started: everything on this page that carries small text — the chat rail, the
 * reasoning trace, the report — brings its own opaque surface and does not need the backdrop
 * dimmed underneath it as well.
 *
 * What the scrim is still for is the page heading, which sits on nothing. Hence the bias up
 * and to the left rather than a disc in the middle, held off the right side where the robot
 * stands in the open half of the console.
 */
// Server-compatible component (no hooks, no 'use client'): it only renders props into SkyBackdrop.
export function RunBackdrop() {
  return (
    // `src` = the WebP image (WebP is much smaller than PNG); `opacity` fades it; `scrim` is a CSS
    // radial-gradient: dark in the top-left where the title is, transparent elsewhere.
    <SkyBackdrop
      src="/media/images/hero/constellation-field.webp"
      opacity={0.5}
      scrim="radial-gradient(58% 50% at 40% 40%, rgba(3,5,7,0.78), rgba(3,5,7,0.32) 62%, transparent 100%)"
    />
  );
}
