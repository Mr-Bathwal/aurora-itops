// =====================================================================================
// FILE: three/orchestration/use-gpu-tier.ts  -  CLASSIFY THE DEVICE'S GPU as 'off' | 'lite' |
// 'full' (once per page load) to decide whether to load 3D at all
// =====================================================================================
// KEYWORDS: detect-gpu (getGPUTier benchmark lookup), WebGL2 feature test via a throw-away canvas,
// prefers-reduced-motion, module-level cache + shared pending Promise (resolve once, reuse),
// useEffect with an `active` flag to avoid setting state after unmount.
// CROSS-Q: WHY detect the GPU?  A: low-end/mobile devices should keep the cheap SVG, and never
// download the 3D bundle. WHY module-scope cache?  A: navigating away and back must not re-run
// detection.
"use client";

import { useEffect, useState } from "react";
import { getGPUTier } from "detect-gpu";

// 'off' = SVG only, 'lite' = 3D without post-processing, 'full' = everything.
export type GpuTier = "off" | "lite" | "full";

// Resolved once per page load and memoized module-scope, so navigating away and back
// to the dashboard doesn't re-run GPU detection every time.
// cachedTier: the result once known; pendingTier: the in-flight promise so concurrent callers share
// one detection.
let cachedTier: GpuTier | null = null;
let pendingTier: Promise<GpuTier> | null = null;

// resolveTier: the decision logic.
async function resolveTier(): Promise<GpuTier> {
  // Server: no window -> off.
  if (typeof window === "undefined") return "off";
  // Respect the OS 'reduce motion' setting -> off.
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "off";

  // Try to create a WebGL2 context on a temporary canvas; no WebGL2 -> off.
  const canvas = document.createElement("canvas");
  if (!canvas.getContext("webgl2")) return "off";

  try {
    // Ask detect-gpu for a benchmark-based tier (may fetch a small benchmark list).
    const result = await getGPUTier();
    // Mobile or tier <= 0 -> off.
    if (result.isMobile || result.tier <= 0) return "off";
    // Tier 3 and up = full, otherwise lite.
    return result.tier >= 3 ? "full" : "lite";
  // Any detection error -> off (fail safe).
  } catch {
    return "off";
  }
}

/** GPU capability tier for the 3D orchestration showcase: "off" renders the existing SVG
 * verbatim and never fetches the 3D chunk at all; "lite" mounts the 3D canvas without
 * postprocessing at dpr=1; "full" gets the complete Bloom/ChromaticAberration/Noise stack. */
// The hook: returns null until resolved.
export function useGpuTier(): GpuTier | null {
  // Start from the cached value if there is one.
  const [tier, setTier] = useState<GpuTier | null>(cachedTier);

  useEffect(() => {
    // Initial state above already covers the cached case (useState(cachedTier)) —
    // nothing to do here except kick off / await resolution when not yet cached.
    // Already cached: nothing to do.
    if (cachedTier) return;
    // First caller starts the detection; later callers reuse the same promise.
    if (!pendingTier) {
      pendingTier = resolveTier().then((t) => {
        cachedTier = t;
        return t;
      });
    }
    // `active` guards against calling setTier after the component unmounted.
    let active = true;
    pendingTier.then((t) => {
      if (active) setTier(t);
    });
    // Cleanup flips the flag.
    return () => {
      active = false;
    };
  }, []);

  return tier;
}
