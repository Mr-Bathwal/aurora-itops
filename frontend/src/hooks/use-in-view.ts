// FILE: src/hooks/use-in-view.ts - fires ONCE when an element first scrolls into view (used to
// start animations lazily). KEYWORDS: IntersectionObserver, ref, generic <T extends HTMLElement>,
// one-shot disconnect.
// 'use client': needs the browser's IntersectionObserver.
"use client";

import { useEffect, useRef, useState } from "react";

// WHY IntersectionObserver (cross-Q): the browser tells us when an element enters the viewport
// asynchronously - far cheaper than listening to scroll events and measuring on every scroll.
/** Fires once when the element first scrolls into view. */
// Generic <T> lets the caller say which element type the ref is for (div, section...). `threshold`
// = what fraction of the element must be visible (0.25 = 25%).
export function useInView<T extends HTMLElement>(threshold = 0.25) {
  // ref: attach this to the element you want to watch.
  const ref = useRef<T | null>(null);
  // inView: becomes true the first time it is visible.
  const [inView, setInView] = useState(false);

  useEffect(() => {
    // The DOM element (null before mount).
    const el = ref.current;
    // Nothing to observe, or already seen: do nothing.
    if (!el || inView) return;
    // The callback receives a list of entries; we only observe one element so we take the first.
    const observer = new IntersectionObserver(
      ([entry]) => {
        // `isIntersecting` = currently visible.
        if (entry.isIntersecting) {
          setInView(true);
          // ONE-SHOT: once seen, stop observing (the animation should play once, not every time you
          // scroll back).
          observer.disconnect();
        }
      },
      { threshold }
    );
    // Start observing.
    observer.observe(el);
    // Cleanup: disconnect on unmount.
    return () => observer.disconnect();
  }, [inView, threshold]);

  return { ref, inView };
}
