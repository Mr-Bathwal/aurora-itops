// =====================================================================================
// FILE: three/orchestration/orchestration-scene.tsx  -  THE 3D SCENE CONTENTS: lights + chrome core
// + three agent satellites + three particle edges (+ optional post-processing)
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// KEYWORDS: React Three Fiber scene graph, frameloop='demand' (render only when invalidated), a
// zustand store subscription that calls invalidate(), procedural lighting with drei <Environment> +
// <Lightformer> (no HDRI download), fixed 3D positions for the nodes.
// CROSS-Q: WHY frameloop='demand'?  A: a dashboard stays open for hours - don't redraw 60 times a
// second when nothing moves; IdleInvalidator adds a capped 24 fps heartbeat for the slow idle
// motion and hover/click/store changes invalidate immediately. WHY a procedural environment?  A:
// chrome needs something to reflect; Lightformers provide it without a photographic image.
// 'use client': WebGL scene.
"use client";

import { useEffect } from "react";
// useThree gives access to the R3F state; here its `invalidate` function (request one frame).
import { useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
// The activity store holds past agent runs (Zustand, persisted); the scene colours nodes from it.
import { useActivityStore } from "@/lib/activity-store";
import { OrchestratorCore } from "./orchestrator-core";
import { SatelliteNode } from "./satellite-node";
import { EdgeFlow } from "./edge-flow";
import { CameraRig } from "./camera-rig";
import { IdleInvalidator } from "./use-idle-invalidator";
import { Postprocessing } from "./postprocessing";
import { useOrchestrationActivity } from "./use-orchestration-activity";

// Fixed positions in 3D space [x, y, z]: health top-left, log top-right, backup bottom, core at the
// centre.
const HEALTH_POS: [number, number, number] = [-2.0, 1.3, 0];
const LOG_POS: [number, number, number] = [2.0, 1.3, 0];
const BACKUP_POS: [number, number, number] = [0, -1.9, 0];
const CORE_POS: [number, number, number] = [0, 0, 0];

// ActivityInvalidator: whenever the store changes (a run finished), request a new frame so the new
// severity colour shows.
/** Subscribes to the activity store directly (not via the React context, which only
 * carries derived per-agent colors) so any run completion invalidates the demand-mode
 * canvas and the new severity is visibly reflected — this is what makes the scene a
 * live data visualization rather than decoration. */
function ActivityInvalidator() {
  // invalidate = 'draw one more frame'.
  const invalidate = useThree((s) => s.invalidate);
  // Subscribe on mount; Zustand's subscribe returns an unsubscribe function, which useEffect uses
  // as its cleanup.
  useEffect(() => useActivityStore.subscribe(() => invalidate()), [invalidate]);
  return null;
}

// OrchestrationScene: the content placed inside the <Canvas>; post-processing is optional (only on
// the 'full' GPU tier).
export function OrchestrationScene({ enablePostprocessing }: { enablePostprocessing: boolean }) {
  // anyActive = is any satellite hovered or clicked (makes the core glow brighter).
  const { anyActive } = useOrchestrationActivity();

  // Return the scene graph.
  return (
    <>
      {/* Invalidate on store changes. */}
      <ActivityInvalidator />
      {/* Invalidate at a capped idle frame rate (see use-idle-invalidator.tsx). */}
      <IdleInvalidator />
      {/* Gentle camera drift + pointer parallax. */}
      <CameraRig />
      {/* Base lights: soft ambient + one directional. */}
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 4, 5]} intensity={0.6} />

      {/* Procedural studio lighting rig for the chrome core. */}
      {/* Fully procedural "studio" lighting rig (colored + white planes, no photographic
          HDRI) — the chrome orchestrator core needs a richer environment to reflect than the
          satellites' softer material did, so this is a fuller rig than before: a big soft key
          light, two brand-colored fills, and a dark "floor" plane underneath for a visible
          horizon line in the reflection (the classic studio-product-shot trick for metal). */}
      {/* Environment: renders the Lightformers into a 512px reflection map that all */}
      {/* materials use. */}
      <Environment resolution={512}>
        {/* Key light (big white panel above), two blue fills, a back light and a dark floor */}
        {/* plane for a visible horizon in the reflection. */}
        <Lightformer intensity={4} color="#ffffff" position={[0, 4, 2]} scale={[6, 3, 1]} />
        <Lightformer intensity={3} color="#3e9cff" position={[-3, 2, 2]} scale={[3, 3, 1]} />
        <Lightformer intensity={2} color="#5ac8ff" position={[3, -1, 2]} scale={[3, 3, 1]} />
        <Lightformer intensity={1.5} color="#ffffff" position={[0, 3, -3]} scale={[4, 4, 1]} />
        <Lightformer intensity={0.6} color="#0b0b14" position={[0, -3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 10, 1]} />
      </Environment>

      {/* The chrome orchestrator in the middle; brighter while something is active. */}
      <OrchestratorCore active={anyActive} />

      {/* One particle 'cable' from the core to each agent. */}
      <EdgeFlow agentKey="health" start={CORE_POS} end={HEALTH_POS} />
      <EdgeFlow agentKey="log" start={CORE_POS} end={LOG_POS} />
      <EdgeFlow agentKey="backup" start={CORE_POS} end={BACKUP_POS} />

      {/* The three agent nodes (health, log, backup). */}
      <SatelliteNode agentKey="health" position={HEALTH_POS} />
      <SatelliteNode agentKey="log" position={LOG_POS} />
      <SatelliteNode agentKey="backup" position={BACKUP_POS} />

      {/* Bloom/chromatic aberration/noise only on high-end GPUs. */}
      {enablePostprocessing && <Postprocessing />}
    </>
  );
}
