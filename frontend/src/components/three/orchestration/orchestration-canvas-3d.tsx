// =====================================================================================
// FILE: three/orchestration/orchestration-canvas-3d.tsx  -  THE <Canvas> WRAPPER for the 3D
// orchestration graph
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// KEYWORDS: R3F <Canvas> options - frameloop='demand', dpr cap by GPU tier, antialias, alpha,
// powerPreference 'high-performance'; Suspense; context provider around the canvas.
"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrchestrationScene } from "./orchestration-scene";
import { OrchestrationActivityProvider } from "./use-orchestration-activity";
import type { GpuTier } from "./use-gpu-tier";

// Props: GPU tier ('lite' or 'full') and a navigate function (passed from an ancestor, see the
// comment in use-orchestration-activity.tsx).
export function OrchestrationCanvas3D({
  tier,
  navigate,
}: {
  tier: Extract<GpuTier, "lite" | "full">;
  navigate: (path: string) => void;
}) {
  return (
    // Fixed 420px-tall container.
    <div className="h-[420px] w-full">
      {/* Provides hover/click state and per-agent colours to everything inside. */}
      <OrchestrationActivityProvider navigate={navigate}>
        {/* Canvas: render on demand only; pixel ratio capped (1-1.5 on 'full', 1 on 'lite'); */}
        {/* camera 6.5 units back with a 40 degree FOV. */}
        <Canvas
          frameloop="demand"
          dpr={tier === "full" ? [1, 1.5] : 1}
          camera={{ position: [0, 0, 6.5], fov: 40 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        >
          {/* Suspense: nothing shown while assets load. */}
          <Suspense fallback={null}>
            {/* Scene; post-processing only on the 'full' tier. */}
            <OrchestrationScene enablePostprocessing={tier === "full"} />
          </Suspense>
        </Canvas>
      </OrchestrationActivityProvider>
    </div>
  );
}
