// =====================================================================================
// FILE: three/orchestration/satellite-node.tsx  -  ONE AGENT NODE in the 3D graph: a sphere-ish
// icosahedron + a spinning ring + a billboarded label; hover/click interactive
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// KEYWORDS: R3F pointer events on meshes (onPointerOver/Out/Click with e.stopPropagation), drei
// useCursor (pointer cursor on hover), Billboard + Text (label always faces the camera),
// MathUtils.damp (frame-rate-independent smoothing), shared state via context (use-orchestration-
// activity).
// CROSS-Q: WHY stopPropagation?  A: so the event doesn't also hit objects behind this one. WHY
// damp?  A: smooth scale/glow changes without jitter at any frame rate. WHY the click waits 1.4 s
// before navigating?  A: it plays the 'clicked' pulse before routing to /run.
// 'use client': WebGL.
"use client";

import { useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
// drei helpers: Billboard (faces camera), Text (SDF text), useCursor.
import { Billboard, Text, useCursor } from "@react-three/drei";
import { MathUtils, type Mesh } from "three";
import { useOrchestrationActivity, type SatelliteKey } from "./use-orchestration-activity";

// SatelliteNode: which agent (key) and where (position).
export function SatelliteNode({ agentKey, position }: { agentKey: SatelliteKey; position: [number, number, number] }) {
  // Shared state from the activity context: per-agent colour/label, hovered and clicked agent.
  const { agents, hoveredAgent, setHoveredAgent, clickedAgent, triggerClick } = useOrchestrationActivity();
  const meshRef = useRef<Mesh>(null);
  const ringRef = useRef<Mesh>(null);

  // This agent's visual state (colour from its last run's severity).
  const agent = agents[agentKey];
  // isHovered / isClicked / isActive flags.
  const isHovered = hoveredAgent === agentKey;
  const isClicked = clickedAgent === agentKey;
  const isActive = isHovered || isClicked;

  // Show the pointer cursor while hovered.
  useCursor(isHovered);

  // Per frame: ease the node's scale (1.22x when active) and its emissive glow.
  useFrame((state, delta) => {
    if (meshRef.current) {
      const targetScale = isActive ? 1.22 : 1;
      const s = MathUtils.damp(meshRef.current.scale.x, targetScale, 6, delta);
      meshRef.current.scale.setScalar(s);
      const mat = meshRef.current.material as import("three").MeshPhysicalMaterial;
      mat.emissiveIntensity = MathUtils.damp(mat.emissiveIntensity, isActive ? 1.6 : 0.5, 6, delta);
    }
    // Ring: spins faster when active and pulses (sin wave) while clicked.
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * (isActive ? 1.4 : 0.3);
      const pulse = isClicked ? 1 + Math.sin(state.clock.elapsedTime * 12) * 0.12 : 1;
      ringRef.current.scale.setScalar(pulse);
    }
  });

  // Pointer handlers: stop propagation, then update the shared hovered agent.
  function handlePointerOver(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    setHoveredAgent(agentKey);
  }
  function handlePointerOut(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    if (hoveredAgent === agentKey) setHoveredAgent(null);
  }
  // Click: start the 'clicked' state (it navigates after a short pulse).
  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    triggerClick(agentKey);
  }

  // Return the 3D group at this node's position.
  return (
    <group position={position}>
      {/* The node body: a small icosahedron with emissive colour of the agent's severity. */}
      <mesh
        ref={meshRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        {/* Geometry: radius 0.42, subdivided once. */}
        <icosahedronGeometry args={[0.42, 1]} />
        {/* Dark metallic material with an agent-coloured glow. */}
        <meshPhysicalMaterial
          color="#161622"
          roughness={0.25}
          metalness={0.1}
          clearcoat={0.6}
          emissive={agent.color}
          emissiveIntensity={0.5}
        />
      </mesh>
      {/* Ring: a thin torus around the node, rotated to lie flat; more opaque when active. */}
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.58, 0.02, 8, 48]} />
        <meshBasicMaterial color={agent.color} toneMapped={false} transparent opacity={isActive ? 0.9 : 0.45} />
      </mesh>
      {/* Billboard keeps the label facing the camera whatever the camera does. */}
      <Billboard position={[0, -0.85, 0]}>
        {/* Agent label text. */}
        <Text fontSize={0.16} color="#edeff7" anchorX="center" anchorY="middle">
          {agent.label}
        </Text>
      </Billboard>
    </group>
  );
}
