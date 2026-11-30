// =====================================================================================
// FILE: three/orchestration/use-idle-invalidator.tsx  -  A TINY 'HEARTBEAT' COMPONENT: asks the on-
// demand canvas to redraw at most `fps` times per second (default 24), and stops when the tab is
// hidden
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// KEYWORDS: R3F frameloop='demand' + invalidate(), requestAnimationFrame throttled by timestamps,
// Page Visibility API (document.hidden + 'visibilitychange'), effect cleanup.
// CROSS-Q: WHY not frameloop='always'?  A: it would burn 60 fps forever, even for idle motion. WHY
// stop when hidden?  A: no GPU/CPU use in a background tab.
"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/** Reconciles frameloop="demand" with continuous idle motion (camera drift, particle
 * flow, core rotation): caps re-renders at `fps` instead of an uncapped 60fps RAF loop,
 * and fully stops when the tab is backgrounded — the two things that make it safe to
 * run in a dashboard that stays open for hours. Hover/click/store updates still call
 * invalidate() directly elsewhere for instant responsiveness on top of this base cadence. */
// fps defaults to 24.
export function IdleInvalidator({ fps = 24 }: { fps?: number }) {
  // invalidate: ask R3F to render one frame.
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    // raf = id of the pending animation frame; last = timestamp of the last invalidation.
    let raf = 0;
    let last = 0;

    // tick: runs every browser frame but only invalidates when enough time has passed (1000/fps
    // ms).
    function tick(t: number) {
      if (!document.hidden && t - last >= 1000 / fps) {
        last = t;
        invalidate();
      }
      // Schedule the next check.
      raf = requestAnimationFrame(tick);
    }

    // When the tab becomes hidden cancel the loop; when visible restart it.
    function onVisibilityChange() {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else {
        raf = requestAnimationFrame(tick);
      }
    }

    // Start unless the tab is hidden.
    if (!document.hidden) raf = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibilityChange);
    // Cleanup: stop the loop and remove the listener.
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [invalidate, fps]);

  // Renders nothing.
  return null;
}
