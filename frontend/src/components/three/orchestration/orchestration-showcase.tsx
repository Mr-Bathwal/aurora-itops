// =====================================================================================
// FILE: three/orchestration/orchestration-showcase.tsx  -  PROGRESSIVE ENHANCEMENT SWITCH: show the
// SVG graph first, swap to the 3D canvas only on capable GPUs
// =====================================================================================
// STATUS NOTE: this is the ENTRY of the optional 3D set, but nothing imports it, so it is not
// mounted anywhere.
// KEYWORDS: next/dynamic with ssr:false (the 3D chunk is only downloaded when needed), useGpuTier
// (detect-gpu), progressive enhancement, no layout shift (the SVG shows until the tier resolves).
"use client";

// dynamic(): code-splits the 3D chunk.
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { OrchestrationCanvas } from "@/components/dashboard/orchestration-canvas";
import { useGpuTier } from "./use-gpu-tier";

// Lazy 3D canvas: ssr:false because WebGL needs the browser.
const OrchestrationCanvas3D = dynamic(
  () => import("./orchestration-canvas-3d").then((m) => m.OrchestrationCanvas3D),
  { ssr: false }
);

/** Renders the SVG orchestration graph first (zero layout shift, no flash of empty
 * canvas) and swaps to the 3D showcase once the GPU tier resolves to "lite"/"full"
 * (resolved once and cached module-scope in useGpuTier, so this never flips back).
 * At "off" (low-power GPU, no WebGL2, or prefers-reduced-motion), the SVG stays up
 * permanently and the 3D chunk is never fetched at all — verify via the Network tab. */
// OrchestrationShowcase: chooses between the SVG and 3D versions.
export function OrchestrationShowcase() {
  // router for navigation (passed down as a function).
  const router = useRouter();
  // tier = null while detecting, then 'off' | 'lite' | 'full'.
  const tier = useGpuTier();

  // 'off' or still detecting: render the existing SVG graph (and never fetch the 3D chunk).
  if (tier !== "lite" && tier !== "full") return <OrchestrationCanvas />;
  // 'lite' or 'full': render the 3D canvas.
  return <OrchestrationCanvas3D tier={tier} navigate={(path) => router.push(path)} />;
}
