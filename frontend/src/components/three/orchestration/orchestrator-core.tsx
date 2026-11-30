// =====================================================================================
// FILE: three/orchestration/orchestrator-core.tsx  -  THE CENTRAL 3D 'ORCHESTRATOR' NODE: a chrome
// icosahedron shell with a glowing cyan core
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// KEYWORDS: MeshPhysicalMaterial (metalness 1, roughness, clearcoat, a little transmission),
// emissive core with toneMapped={false} (so bloom picks it up), useFrame per-frame animation with
// delta-time smoothing (value += (target - value) * min(delta*4, 1)), refs to mutate
// materials/lights without re-rendering.
// CROSS-Q: WHY mutate refs in useFrame instead of React state?  A: per-frame state updates would
// re-render the component 60 times a second. WHY `min(delta*4, 1)`?  A: frame-rate-independent
// exponential smoothing that can't overshoot on a slow frame.
// 'use client': WebGL.
"use client";

// useRef: handles to the 3D objects.
import { useRef } from "react";
// useFrame: callback each rendered frame.
import { useFrame } from "@react-three/fiber";
import type { Mesh, PointLight, MeshPhysicalMaterial } from "three";

// Brand cyan used for the core and its light.
const CYAN = "#5ac8ff";

/** The central orchestrator node — liquid-chrome metal rather than glass: high metalness,
 * low roughness, a clearcoat pass, and a small transmission value so a hint of the inner
 * glow bleeds through without giving up the mirror-like reflectivity. The bright white
 * point light is what produces the sharp specular hotspot chrome needs to read as metal
 * rather than plastic — reflections are what sell this material, not the base color. */
// OrchestratorCore: `active` = something is hovered/clicked.
export function OrchestratorCore({ active }: { active: boolean }) {
  // Refs: outer shell, inner core, the cyan point light, the white hotspot light, and the shell
  // material.
  const shellRef = useRef<Mesh>(null);
  const shellMatRef = useRef<MeshPhysicalMaterial>(null);
  const coreRef = useRef<Mesh>(null);
  const lightRef = useRef<PointLight>(null);
  const hotspotRef = useRef<PointLight>(null);

  // Every frame: rotate the shell slowly one way and the core the other way.
  useFrame((state, delta) => {
    if (shellRef.current) shellRef.current.rotation.y += delta * 0.15;
    if (coreRef.current) coreRef.current.rotation.y -= delta * 0.3;
    // Ease the cyan light's intensity toward 2.6 (active) or 1.4 (idle).
    if (lightRef.current) {
      const target = active ? 2.6 : 1.4;
      lightRef.current.intensity += (target - lightRef.current.intensity) * Math.min(delta * 4, 1);
    }
    // Same easing for the white 'hotspot' light that makes the chrome read as metal.
    if (hotspotRef.current) {
      const target = active ? 4.5 : 3;
      hotspotRef.current.intensity += (target - hotspotRef.current.intensity) * Math.min(delta * 4, 1);
    }
    // Ease the shell's transmission (a little more glass-like when active).
    if (shellMatRef.current) {
      const target = active ? 0.28 : 0.15;
      shellMatRef.current.transmission += (target - shellMatRef.current.transmission) * Math.min(delta * 4, 1);
    }
  });

  // Return the 3D group.
  return (
    <group>
      {/* Outer shell: an icosahedron (20-face polyhedron, subdivided 4x so it's round) in */}
      {/* liquid-chrome material. */}
      <mesh ref={shellRef}>
        <icosahedronGeometry args={[0.9, 4]} />
        {/* Chrome recipe: metalness 1 + low roughness + clearcoat + slight transmission; */}
        {/* envMapIntensity boosts the reflections. */}
        <meshPhysicalMaterial
          ref={shellMatRef}
          color="#eef0fb"
          metalness={1}
          roughness={0.16}
          clearcoat={1}
          clearcoatRoughness={0.08}
          transmission={0.15}
          thickness={0.5}
          ior={1.4}
          envMapIntensity={1.8}
        />
      </mesh>
      {/* Inner core: small glowing cyan icosahedron (emissive, not tone-mapped so it stays */}
      {/* bright). */}
      <mesh ref={coreRef}>
        <icosahedronGeometry args={[0.3, 1]} />
        <meshStandardMaterial color={CYAN} emissive={CYAN} emissiveIntensity={2} toneMapped={false} />
      </mesh>
      {/* Cyan point light from inside. */}
      <pointLight ref={lightRef} color={CYAN} intensity={1.4} distance={4} />
      {/* Bright hotspot: the specular highlight that sells the chrome look. */}
      {/* Bright hotspot — the specular highlight that makes the shell read as chrome, not plastic */}
      <pointLight ref={hotspotRef} position={[1.6, 1.3, 1.4]} color="#ffffff" intensity={3} distance={7} />
    </group>
  );
}
