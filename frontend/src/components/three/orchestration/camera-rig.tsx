// =====================================================================================
// FILE: three/orchestration/camera-rig.tsx  -  CAMERA DRIFT: the camera slowly drifts (sin/cos of
// elapsed time) and leans toward the pointer, always looking at the centre
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// CROSS-Q: WHY procedural drift?  A: gives the scene life without authoring an animation. WHY damp?
// A: smooth, frame-rate-independent following of the target.
"use client";

import { useFrame } from "@react-three/fiber";
import { MathUtils } from "three";

// Base camera position (z = 6.5 units back).
const BASE_X = 0;
const BASE_Y = 0;
const BASE_Z = 6.5;

/** Gentle idle orbit + subtle pointer parallax — the "camera drift" that gives the
 * scene a sense of life without any deliberate animation loop to author or maintain. */
// CameraRig renders nothing; it only moves the camera.
export function CameraRig() {
  // Per frame...
  useFrame((state, delta) => {
    // Elapsed time in seconds.
    const t = state.clock.elapsedTime;
    // Slow sinusoidal drift on x and y (different frequencies so the path doesn't repeat visibly).
    const driftX = Math.sin(t * 0.15) * 0.4;
    const driftY = Math.cos(t * 0.12) * 0.2;
    // Pointer parallax: state.pointer is -1..1 across the canvas.
    const pointerX = state.pointer.x * 0.35;
    const pointerY = state.pointer.y * 0.2;

    // Target = base + drift + pointer offset.
    const targetX = BASE_X + driftX + pointerX;
    const targetY = BASE_Y + driftY + pointerY;

    // Damp the camera toward the target (smooth).
    state.camera.position.x = MathUtils.damp(state.camera.position.x, targetX, 2, delta);
    state.camera.position.y = MathUtils.damp(state.camera.position.y, targetY, 2, delta);
    // z stays fixed.
    state.camera.position.z = BASE_Z;
    // Keep looking at a point slightly below the centre.
    state.camera.lookAt(0, -0.2, 0);
  });

  // No visible output.
  return null;
}
