// FILE: src/app/agents/page.tsx - the /agents route: 'The fleet' grid of all eight agents.
// KEYWORDS: data-driven grid (.map over AGENT_CATALOG), derived counts (live vs standby),
// responsive columns (1/2/4).
// 'use client': FleetCard uses hooks and animation.
"use client";

import { motion } from "framer-motion";
import { PageHeader } from "@/components/aurora/page-header";
// The roster data.
import { AGENT_CATALOG } from "@/components/agents/agent-catalog";
import { FleetCard } from "@/components/agents/fleet-card";

// Computed ONCE at module load: how many agents are wired to a real endpoint (runnable is not
// null).
const LIVE = AGENT_CATALOG.filter((a) => a.runnable).length;

// AgentsPage: the default export for /agents.
export default function AgentsPage() {
  // RENDER: header, a summary strip, then the grid.
  return (
    <div>
      {/* Shared page header. */}
      <PageHeader
        eyebrow="Deployed sentinels"
        title="The fleet"
        subtitle="Every agent runs its own tools against your infrastructure and reports back in plain language. Three are wired to live endpoints today; the rest are provisioned and waiting on rollout."
      />

      {/* Summary strip: live count, standby count (total - live) and a hint. */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-[20px] border border-white/8 bg-[rgba(10,11,22,0.6)] px-5 py-3.5 font-mono text-[11px] uppercase tracking-[0.14em] text-faint backdrop-blur-xl"
      >
        <span>
          <span className="text-ok">{LIVE}</span> live
        </span>
        <span>
          <span className="text-foreground">{AGENT_CATALOG.length - LIVE}</span> standby
        </span>
        <span className="ml-auto normal-case tracking-normal">Click any live tile to run it end-to-end</span>
      </motion.div>

      {/* Responsive grid: 1 column on phones, 2 on small screens, 4 on extra-large. */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* One FleetCard per agent; key = agent.key; index staggers the entrance animation. */}
        {AGENT_CATALOG.map((agent, i) => (
          <FleetCard key={agent.key} agent={agent} index={i} />
        ))}
      </div>
    </div>
  );
}
