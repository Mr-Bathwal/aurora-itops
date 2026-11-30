// FILE: src/components/layout/smooth-scroll.tsx - MOMENTUM ("smooth") SCROLLING via the Lenis
// library + a scrollbar-width CSS variable.
// KEYWORDS: Lenis, requestAnimationFrame loop, effect-only component (renders null), prefers-
// reduced-motion respect, cleanup (cancelAnimationFrame + destroy), CSS custom property (--sbw) set
// from JS.
// 'use client': needs window / document.
"use client";

// useEffect for setup and teardown.
import { useEffect } from "react";
// Lenis: a small smooth-scroll library (damps wheel scrolling).
import Lenis from "lenis";

// WHY it exists (cross-Q, see the note): the page is full-height sections that reveal on scroll; a
// trackpad flick would skip several sections and fire their entrances off-screen. Damped scrolling
// keeps a flick inside one section.
/** Momentum scrolling.
 *
 * Easy to dismiss as decoration, but it is load-bearing for a page built out of full-height
 * sections that reveal on scroll: with native scrolling a trackpad flick jumps three
 * sections and skips their entrances entirely, so the reveals fire off-screen and the work
 * is never seen. Damped scrolling keeps a flick inside one section.
 *
 // WHY disabled for reduced motion (cross-Q): hijacking the scroll is exactly what that OS setting
 // opts out of.
 * Disabled outright under `prefers-reduced-motion` — hijacking the scroll is precisely the
 * kind of thing that setting exists to opt out of, and a damped scroll cannot be made
 * vestibular-safe by tuning it.
 */
// SmoothScroll: renders nothing visible; it only installs behaviour (see `return null`).
export function SmoothScroll() {
  // EFFECT 1: publish the scrollbar width as the CSS variable --sbw.
  // Publishes the scrollbar's width as --sbw.
  //
  // WHY (cross-Q): full-bleed sections use width:100vw, but 100vw INCLUDES the classic scrollbar
  // while the body does not - so each such section is one scrollbar-width too wide and the page
  // scrolls horizontally. CSS cannot measure that, so JS does and the sections subtract it.
  // Full-bleed sections escape their padded container with `width: 100vw`, but 100vw counts
  // the classic scrollbar and the body's width does not — so every such section is a
  // scrollbar too wide and the whole page gains a horizontal scroll. It is invisible on a
  // trackpad and glaring on a phone. CSS cannot measure this, so one line of JS does, and
  // the sections subtract it.
  useEffect(() => {
    // publish(): width of the scrollbar = window width (with scrollbar) -
    // documentElement.clientWidth (without).
    const publish = () => {
      const sbw = window.innerWidth - document.documentElement.clientWidth;
      // Write it onto <html> as --sbw (Math.max(0, ...) for overlay scrollbars, which are 0).
      document.documentElement.style.setProperty("--sbw", `${Math.max(0, sbw)}px`);
    };
    // Run once now...
    publish();
    // ...and again whenever the window is resized (the scrollbar can appear/disappear).
    window.addEventListener("resize", publish);
    // Cleanup: remove the resize listener.
    return () => window.removeEventListener("resize", publish);
  }, []);

  // EFFECT 2: start Lenis.
  useEffect(() => {
    // If the user prefers reduced motion, do nothing at all.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Create the smooth-scroll controller.
    const lenis = new Lenis({
      // ~1.05s to settle. Slower reads as syrup and makes the page feel unresponsive to a
      // deliberate scroll; faster stops damping the flick this exists to catch.
      // duration: about 1.05 s to settle; slower feels like syrup, faster stops damping flicks.
      duration: 1.05,
      // easing: an exponential ease-out curve (fast start, long soft stop).
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      // Touch devices already have momentum from the OS; layering ours on top double-damps
      // and feels broken.
      // smoothWheel: damp mouse-wheel / trackpad scrolling.
      smoothWheel: true,
      // touchMultiplier: scale touch scrolling (the OS already adds momentum on phones, so no extra
      // damping is layered).
      touchMultiplier: 1.6,
    });

    // frame: the pending animation-frame id (kept so it can be cancelled).
    let frame = 0;
    // Lenis must be fed the current time every frame: this is the render loop.
    const raf = (time: number) => {
      // Advance Lenis's internal animation.
      lenis.raf(time);
      // Schedule the next frame (a self-calling loop at screen refresh rate).
      frame = requestAnimationFrame(raf);
    };
    // Start the loop.
    frame = requestAnimationFrame(raf);

    // Cleanup (unmount / reduced-motion change): stop the loop and destroy the instance so no
    // listeners or frames leak.
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);

  // Effect-only component: nothing to render.
  return null;
}
