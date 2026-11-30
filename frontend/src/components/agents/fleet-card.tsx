// =====================================================================================
// FILE: src/components/agents/fleet-card.tsx  -  ONE AGENT TILE ON THE /agents PAGE
// =====================================================================================
// KEYWORDS: props from data (CatalogAgent), Zustand selector with .find to show the LAST RUN of
// this agent, framer-motion whileInView entrance + animated meter bars, CSS custom property set via
// style (--tint), group-hover effects, navigation to a deep link that auto-runs the agent
// (router.push('/run?tab=..&autorun=1')),
//           conditional UI for live vs standby agents.
// 'use client'.
"use client";

// useRouter for client-side navigation.
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Play, Lock } from "lucide-react";
// AgentIcon: the illustrated icon component.
import { AgentIcon } from "@/components/agents/agent-icon";
import type { CatalogAgent } from "@/components/agents/agent-catalog";
import { StatusBadge } from "@/components/aurora/status";
import { Button } from "@/components/ui/button";
// Global run history.
import { useActivityStore } from "@/lib/activity-store";
import type { AgentKey } from "@/lib/activity-store";
import { timeAgo } from "@/lib/format";

// Meter: one labelled progress bar whose fill animates to `value`% when it scrolls into view.
function Meter({ label, value, color }: { label: string; value: number; color: string }) {
  // RENDER: label + value on one line, then a track with an animated fill.
  return (
    <div className="space-y-1">
      {/* Label (left) and percentage (right, in the agent colour). */}
      <div className="flex items-baseline justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-faint">
        <span>{label}</span>
        <span style={{ color }}>{value}%</span>
      </div>
      {/* Track (rounded, clipped). */}
      <div className="h-1 overflow-hidden rounded-full bg-white/8">
        {/* The fill: width animates from 0 to value% once, when visible (whileInView + */}
        {/* viewport once); gradient + glow in the agent colour. */}
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${color}55, ${color})`, boxShadow: `0 0 8px ${color}` }}
          initial={{ width: 0 }}
          whileInView={{ width: `${value}%` }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
        />
      </div>
    </div>
  );
}

// FleetCard: `index` staggers the entrance.
export function FleetCard({ agent, index }: { agent: CatalogAgent; index: number }) {
  // Router for the 'Run agent' button.
  const router = useRouter();
  // SELECTOR with find(): returns this agent's most recent history entry (or undefined). Standby
  // agents have no key so they get undefined. The selector keeps the card re-rendering only when
  // ITS result changes.
  const last = useActivityStore((s) =>
    agent.runnable ? s.entries.find((e) => e.agentKey === (agent.runnable as AgentKey)) : undefined
  );

  // RENDER: an animated <article> (a self-contained card = the right semantic element). Entrance
  // delay = min(index, 7) x 0.05 s so the grid cascades in.
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, delay: Math.min(index, 7) * 0.05, ease: [0.2, 0.7, 0.2, 1] }}
      className="group relative flex flex-col overflow-hidden rounded-[20px] border border-white/10 bg-[rgba(10,11,22,0.72)] p-5 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5"
      // CSS custom property --tint set from the agent colour (cast because CSSProperties does not
      // know custom props).
      style={{ ["--tint" as string]: agent.color }}
    >
      {/* Accent wash that blooms on hover */}
      {/* Accent wash that appears on hover (opacity 0 -> 100 via `group-hover`). */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: `radial-gradient(340px circle at 50% -10%, ${agent.color}22, transparent 70%)` }}
      />
      {/* Hover ring: inset 1px border + outer glow in the agent colour. */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[20px] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ boxShadow: `inset 0 0 0 1px ${agent.color}55, 0 26px 60px -30px ${agent.color}` }}
      />

      {/* Top row: icon on the left, status badge on the right. */}
      <div className="relative z-1 mb-4 flex items-start justify-between gap-3">
        {/* The icon tilts and scales slightly when the card is hovered. */}
        <div className="transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-2">
          <AgentIcon name={agent.icon} size={84} live={Boolean(agent.runnable)} />
        </div>
        {/* Badge logic: live agent with a past run -> its outcome (Healthy / 3 errors ...); */}
        {/* live agent never run -> 'Ready'; standby agent -> 'Standby'. */}
        {agent.runnable ? (
          last ? (
            <StatusBadge severity={last.severity}>{last.outcomeLabel}</StatusBadge>
          ) : (
            <StatusBadge severity="ok">Ready</StatusBadge>
          )
        ) : (
          <StatusBadge severity="idle">Standby</StatusBadge>
        )}
      </div>

      {/* Agent name. */}
      <h3 className="relative z-1 font-heading text-[16px] font-semibold tracking-tight">{agent.name}</h3>
      {/* Description (min-height so cards in a row stay aligned). */}
      <p className="relative z-1 mt-1.5 min-h-[54px] text-[12.5px] leading-[1.55] text-muted-foreground">{agent.blurb}</p>

      {/* Two meters (the demo numbers from the catalog). */}
      <div className="relative z-1 my-4 space-y-2.5">
        {agent.meters.map((m) => (
          <Meter key={m.label} label={m.label} value={m.value} color={agent.color} />
        ))}
      </div>

      {/* Footer row: last-run text on the left, action on the right. */}
      <div className="relative z-1 mt-auto flex items-center justify-between gap-3 border-t border-white/8 pt-3.5">
        <span className="font-mono text-[10.5px] text-faint">
          {/* 'ran 3m ago' / 'never run' / 'awaiting rollout' (for standby). */}
          {agent.runnable ? (last ? `ran ${timeAgo(last.timestamp)}` : "never run") : "awaiting rollout"}
        </span>
        {/* Live agents get a 'Run agent' button that navigates to /run?tab=<agent>&autorun=1 */}
        {/* - the run page reads those query params and starts the agent automatically. */}
        {/* Standby agents get a disabled-looking 'Not deployed' tag. */}
        {agent.runnable ? (
          <Button
            size="sm"
            onClick={() => router.push(`/run?tab=${agent.runnable}&autorun=1`)}
            className="gap-1.5 text-[#0c0f14]"
            style={{
              background: `linear-gradient(135deg, ${agent.color}, #ffffff30)`,
              boxShadow: `0 10px 24px -12px ${agent.color}`,
            }}
          >
            <Play size={14} fill="currentColor" />
            Run agent
          </Button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 font-mono text-[11px] text-faint">
            <Lock size={12} />
            Not deployed
          </span>
        )}
      </div>
    </motion.article>
  );
}
