// FILE: src/hooks/use-count-up.ts - animates a number from 0 up to `target` (e.g. KPI counters).
// KEYWORDS: requestAnimationFrame, performance.now, progress 0..1, ref for the frame id, cleanup.
// 'use client'.
"use client";

import { useEffect, useRef, useState } from "react";

// target = the final value; duration = animation length in ms (default 900).
export function useCountUp(target: number, duration = 900) {
  // value = what the component displays right now.
  const [value, setValue] = useState(0);
  // frame = the id of the pending animation frame (a ref: changing it must NOT re-render).
  const frame = useRef<number | null>(null);

  useEffect(() => {
    // Timestamp when the animation started (high-resolution clock).
    const start = performance.now();
    // tick runs once per screen refresh (~60 times a second).
    function tick(now: number) {
      // p = progress from 0 to 1 (clamped with Math.min). LINEAR easing: value = target * p.
      const p = Math.min((now - start) / duration, 1);
      setValue(target * p);
      // Not finished yet -> schedule the next frame.
      if (p < 1) frame.current = requestAnimationFrame(tick);
    }
    // Kick off the first frame.
    frame.current = requestAnimationFrame(tick);
    return () => {
      // Cleanup: cancel the pending frame so a stale animation can not set state after unmount /
      // when `target` changes.
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [target, duration]);

  // Return the current animated value.
  return value;
}
