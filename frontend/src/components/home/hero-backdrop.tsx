// =====================================================================================
// FILE: src/components/home/hero-backdrop.tsx  -  THE DEEP-SPACE BACKGROUND behind the landing
// hero: nebula photo + soft light shaft + an orbiting dot + bottom fade
// =====================================================================================
// KEYWORDS: next/image with fill + priority + sizes, objectPosition framing, mix-blend-mode: screen
// (glows ADD light instead of covering it), SVG <animateMotion> + <mpath> (a dot travelling along
// an invisible path, pure SVG/SMIL, no JS), gradient hand-off to the page background. A Server
// Component (no 'use client').
// CROSS-Q: WHY screen blending?  A: it can only lighten, so stars underneath stay visible through
// the beam; normal painting buries them. WHY priority on the image?  A: it is the largest above-
// the-fold image (LCP) - preload it. WHY sizes='100vw'?  A: it spans the full viewport width. WHY
// SVG animateMotion and not JS?  A: declarative, GPU-friendly and zero React work.
// next/image: optimised <img> (resizing, modern formats, lazy by default).
import Image from "next/image";

/** The deep-space plate behind the hero.
 *
 * Composited the way the reference composites it, which is not the way it looks. Its galaxy
 * photograph runs at 0.3 opacity — almost a tint — and every bright thing in that hero is a
 * separate layer blended with `mix-blend-mode: screen` on top of it. Screen can only ever
 * lighten, so a glow laid over a dark sky adds light instead of covering it, and the stars
 * underneath stay visible *through* the beam. Painting the same shapes normally, at any
 * opacity, buries them.
 *
 * Framing is owned by the parent, which sizes this box from the viewport width against the
 * plate's own aspect ratio — see hero.tsx. That is what keeps the same portion of the sky on
 * screen at every window size: with a fixed height, `cover` flips between scaling by width
 * and by height as the window changes, and the beam and the beaded arc slide out of frame
 * without anything in the CSS having changed.
 */
// HeroBackdrop: a purely decorative layer.
export function HeroBackdrop() {
  return (
    // Absolute, fills the parent, non-interactive, hidden from assistive tech.
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* The nebula photo: `fill` stretches it to the box; priority preloads it; empty alt */}
      {/* because it's decorative. */}
      <Image
        src="/media/images/hero/nebula.webp"
        alt=""
        // fill = position:absolute covering the parent (the parent controls the framing).
        fill
        // priority: load eagerly (above the fold).
        priority
        // sizes='100vw': tells next/image the rendered width so it picks a sensible srcset.
        sizes="100vw"
        className="object-cover"
        // Inline style: crop anchor and a small brightness/saturation lift.
        style={{
          // 22% from the left rather than the default 50%. Where the box is taller than the
          // plate's ratio the crop is horizontal, and the light shaft lives in the left
          // strip — centring it was what reduced the shaft to a smudge in the corner.
          // Anchored to the top so the shaft always enters at the very top of the window.
          objectPosition: "22% top",
          // Lifted a little: the plate has to read as the room the page is in, and straight
          // out of the encoder it sits a touch flat against #050707.
          filter: "brightness(1.12) saturate(1.08)",
        }}
      />

      {/* The light shower, reinforcing the one already in the plate rather than inventing a
          second. Much softer than it was: the plate's own shaft used to arrive cropped, and
          these were carrying it. Now that the full shaft is on screen they only extend it
          past the plate's edge. Screen-blended, so the starfield stays visible through. */}
      {/* Soft blue light shaft (a rotated, blurred gradient) that extends the shaft baked */}
      {/* into the photo; screen-blended. */}
      <div
        className="absolute -top-[10%] left-[-9%] h-[120%] w-[38%] origin-top"
        style={{
          transform: "rotate(21deg)",
          background:
            "linear-gradient(92deg, transparent 4%, rgba(90,175,255,0.16) 30%," +
            "rgba(155,222,255,0.24) 50%, rgba(90,180,255,0.12) 72%, transparent 96%)",
          filter: "blur(52px)",
          mixBlendMode: "screen",
        }}
      />

      {/* The orbiting body. A glowing dot travels the arc right-to-left, the way a small
          moon tracks the ring in the reference. The path itself is invisible and traces the
          plate's baked arc, so the dot reads as riding that arc rather than a second line
          drawn over it. Screen-blended so it adds light to the sky.
          preserveAspectRatio="none" lets the viewBox map straight onto the box; the dot is
          small enough that the tiny non-uniform scale is invisible. */}
      {/* Overlay SVG in a 1600 x 1000 space, stretched to the box (none = ignore aspect */}
      {/* ratio) and screen-blended. */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="none"
        style={{ mixBlendMode: "screen" }}
        aria-hidden
      >
        {/* defs: the invisible orbit path and the glow gradient. */}
        <defs>
          {/* Drawn right -> left, so animateMotion (which follows path direction) travels
              that way without any reversal trickery. */}
          {/* The path the dot rides (drawn right to left). */}
          <path id="hero-orbit" d="M 1520 470 C 1140 690, 470 690, 90 470" fill="none" />
          {/* Radial gradient for the dot's halo. */}
          <radialGradient id="hero-orbit-dot">
            <stop offset="0" stopColor="#eafaff" />
            <stop offset="0.4" stopColor="#7cd6ff" stopOpacity="0.85" />
            <stop offset="1" stopColor="#7cd6ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* soft halo */}
        {/* Soft halo circle that follows the path. */}
        <circle r="17" fill="url(#hero-orbit-dot)">
          {/* animateMotion: move along the referenced path in 15 s, forever. */}
          <animateMotion dur="15s" repeatCount="indefinite"><mpath href="#hero-orbit" /></animateMotion>
        </circle>
        {/* hot core */}
        {/* Hot bright core that follows the same path. */}
        <circle r="3.4" fill="#eafaff">
          <animateMotion dur="15s" repeatCount="indefinite"><mpath href="#hero-orbit" /></animateMotion>
        </circle>
      </svg>

      {/* Hand-off. Anchored to the bottom of this box — which is the bottom of the plate —
          so the photograph never ends on a visible horizontal edge no matter how the box is
          sized. */}
      {/* Bottom hand-off: a gradient from transparent to the page background so the photo */}
      {/* never ends on a hard edge. */}
      <div
        className="absolute inset-x-0 bottom-0 h-[30%]"
        style={{ background: "linear-gradient(to bottom, transparent, var(--bg) 96%)" }}
      />
    </div>
  );
}
