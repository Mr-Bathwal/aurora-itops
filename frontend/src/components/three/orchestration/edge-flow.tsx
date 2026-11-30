// =====================================================================================
// FILE: three/orchestration/edge-flow.tsx  -  THE 'CABLE' between the core and one agent: a faint
// curved line with small particles flowing along it (more and faster when that agent is active)
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// KEYWORDS: CatmullRomCurve3 (smooth curve through points), InstancedMesh (32 particles drawn in
// ONE draw call, positions written as matrices each frame), per-particle progress t in [0,1)
// advanced by delta*speed, MathUtils.damp for the visible-count, useState lazy initialiser for one-
// time random setup.
// CROSS-Q: WHY an InstancedMesh?  A: many identical small objects cost one draw call instead of 32.
// WHY useState(() => ...) for the random particles and not useMemo?  A: useMemo factories should be
// pure; random setup must run once. WHY scale a hidden particle to 0 instead of removing it?  A:
// the instance count is fixed; scale 0 = invisible.
// 'use client': WebGL.
"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
// drei <Line> draws the curve; three.js math classes for the particle maths.
import { Line } from "@react-three/drei";
import { CatmullRomCurve3, Color, MathUtils, Matrix4, Vector3, type InstancedMesh } from "three";
import { useOrchestrationActivity, type SatelliteKey } from "./use-orchestration-activity";

// MAX_PARTICLES = capacity of the instanced mesh; IDLE_COUNT = how many are visible when the agent
// is idle.
const MAX_PARTICLES = 32;
const IDLE_COUNT = 10;

export function EdgeFlow({
  agentKey,
  start,
  end,
}: {
  agentKey: SatelliteKey;
  start: [number, number, number];
  end: [number, number, number];
}) {
  // Shared active-agent state.
  const { agents, hoveredAgent, clickedAgent } = useOrchestrationActivity();
  // Ref to the instanced mesh.
  const instRef = useRef<InstancedMesh>(null);
  const lineColorRef = useRef(new Color());

  // This edge is active if its agent is hovered or clicked.
  const isActive = hoveredAgent === agentKey || clickedAgent === agentKey;
  // Smoothed visible-particle count (starts at the idle count).
  const activeCountRef = useRef(IDLE_COUNT);

  // The curve: start -> an offset midpoint -> end (a gentle arc), memoised.
  const curve = useMemo(() => {
    const s = new Vector3(...start);
    const e = new Vector3(...end);
    const mid = s.clone().lerp(e, 0.5);
    // perpendicular offset for a gentle arc, mirroring the SVG's asymmetric bezier feel
    // Offset the midpoint perpendicular to the edge direction so the cable bows instead of being
    // straight.
    const dir = e.clone().sub(s).normalize();
    const perp = new Vector3(-dir.y, dir.x, 0.15).normalize().multiplyScalar(0.5);
    mid.add(perp);
    return new CatmullRomCurve3([s, mid, e]);
  }, [start, end]);

  // 48 points sampled along the curve for the drawn line.
  const linePoints = useMemo(() => curve.getPoints(48), [curve]);

  // useState's lazy initializer (not useMemo) is the correct place for one-time
  // non-deterministic setup — useMemo factories are expected to be pure/idempotent.
  // Each particle has a random starting progress t and speed (created once).
  const [particles] = useState(() =>
    Array.from({ length: MAX_PARTICLES }, () => ({
      t: Math.random(),
      speed: 0.15 + Math.random() * 0.1,
    }))
  );

  // Per frame...
  useFrame((_, delta) => {
    // Cable colour follows the agent's severity colour.
    const color = agents[agentKey].color;
    lineColorRef.current.set(color);

    // Target particle count: all 32 when active, otherwise 10; eased with damp so they fade in/out.
    const targetCount = isActive ? MAX_PARTICLES : IDLE_COUNT;
    activeCountRef.current = MathUtils.damp(activeCountRef.current, targetCount, 5, delta);
    const visibleCount = Math.round(activeCountRef.current);

    if (!instRef.current) return;
    const m = new Matrix4();
    // Particles move 2.2x faster when active.
    const speedMul = isActive ? 2.2 : 1;
    // For each particle: advance t (wrapping 0..1), place it on the curve and scale it; hidden ones
    // get scale 0.
    particles.forEach((p, i) => {
      p.t = (p.t + delta * p.speed * speedMul) % 1;
      if (i < visibleCount) {
        const pos = curve.getPointAt(p.t);
        const scale = 0.05 * (isActive ? 1.3 : 1);
        m.makeScale(scale, scale, scale);
        m.setPosition(pos);
      } else {
        m.makeScale(0, 0, 0);
      }
      // Write this particle's transform into the instanced mesh.
      instRef.current!.setMatrixAt(i, m);
    });
    // Tell three.js the instance matrices changed.
    instRef.current.instanceMatrix.needsUpdate = true;
    (instRef.current.material as import("three").MeshBasicMaterial).color.set(color);
  });

  // Return the 3D group.
  return (
    <group>
      {/* The faint cable line. */}
      <Line points={linePoints} color={agents[agentKey].color} transparent opacity={0.35} lineWidth={1} />
      {/* Instanced mesh for the particles (up to MAX_PARTICLES). */}
      <instancedMesh ref={instRef} args={[undefined, undefined, MAX_PARTICLES]}>
        {/* Tiny sphere geometry shared by all instances. */}
        <sphereGeometry args={[1, 6, 6]} />
        {/* Unlit bright material (toneMapped false so it can bloom). */}
        <meshBasicMaterial toneMapped={false} transparent opacity={0.9} />
      </instancedMesh>
    </group>
  );
}
