// =====================================================================================
// FILE: three/orchestration/postprocessing.tsx  -  POST-PROCESSING STACK for the 'full' GPU tier:
// bloom + chromatic aberration + film noise
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// KEYWORDS: @react-three/postprocessing EffectComposer, Bloom (glow), ChromaticAberration (colour
// fringing), Noise with BlendFunction.OVERLAY, luminanceThreshold (only bright/emissive things
// bloom).
// CROSS-Q: WHY a low bloom threshold/intensity?  A: only the emissive core and particles should
// glow - 'one disciplined accent'. WHY multisampling 0 and no normal pass?  A: cheaper rendering.
"use client";

import { EffectComposer, Bloom, ChromaticAberration, Noise } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";

/** The scene's one deliberate "showcase moment" — tuned low so only emissive materials
 * (the core, the particle trails) actually bloom, not the whole scene, matching the
 * "one disciplined accent, not smeared everywhere" principle from the design research.
 * Noise opacity is tuned to approximate the existing feTurbulence CSS grain overlay
 * (globals.css, baseFrequency .9 numOctaves 3) so the canvas doesn't read as a separate
 * layer floating over the rest of the page. */
export function Postprocessing() {
  return (
    // EffectComposer: multisampling off and no normal pass to save GPU.
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {/* Bloom: glow on bright pixels (threshold 0.2, mipmap blur). */}
      <Bloom intensity={0.6} luminanceThreshold={0.2} luminanceSmoothing={0.9} mipmapBlur />
      {/* Slight RGB split towards the edges. */}
      <ChromaticAberration offset={[0.0006, 0.0006]} radialModulation modulationOffset={0.3} />
      {/* Faint grain (matches the CSS grain overlay) blended with OVERLAY. */}
      <Noise premultiply opacity={0.035} blendFunction={BlendFunction.OVERLAY} />
    </EffectComposer>
  );
}
