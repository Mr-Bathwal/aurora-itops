// FILE: src/components/run/agent-tabs.tsx - THE TAB BAR ON /run (System Health | Log Analyzer |
// Backup & DR | Orchestrator)
// KEYWORDS: base-ui Tabs primitive (accessible: keyboard arrows, roles), `as const` + derived union
// types, TYPE GUARDS (`value is X`), framer-motion `layoutId` (shared-element animation of the
// active pill), controlled component.
// 'use client': interactive + animated.
"use client";

// base-ui's unstyled, accessible Tabs (renamed TabsPrimitive). WHY a primitive library (cross-Q):
// keyboard navigation, ARIA roles and focus handling come for free; we only add styling.
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
// framer-motion for the sliding highlight.
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

// WHY the orchestrator is last and separated (cross-Q): it is not a fourth agent, it is a way INTO
// the other three.
/** Three specialists and, at the end, the one that picks a specialist for you. The
 * orchestrator sits last and behind a separator because it is a different kind of thing —
 * not a fourth agent, but a way into the other three. */
// TABS: the single source of truth for tab values and labels. `as const` makes TypeScript keep the
// exact literal strings instead of widening them to `string`.
const TABS = [
  { value: "health", label: "System Health" },
  { value: "log", label: "Log Analyzer" },
  { value: "backup", label: "Backup & DR" },
  { value: "orchestrator", label: "Orchestrator" },
] as const;

// DERIVED UNION TYPE: `(typeof TABS)[number]['value']` = 'health' | 'log' | 'backup' |
// 'orchestrator'. Add a tab to TABS and the type updates automatically (no second list to keep in
// sync).
export type RunTabValue = (typeof TABS)[number]["value"];

// WHY a second type (cross-Q): only three tabs are real agents - useRunAgent and the
// plan/suggestion tables are keyed by exactly those.
/** The three that are actually agents — `useRunAgent` and the plan/suggestion tables are
 * keyed by this, and the orchestrator has none of those. */
// Exclude<Union, 'x'> = the union without 'x'.
export type AgentTabValue = Exclude<RunTabValue, "orchestrator">;

// TYPE PREDICATE `value is AgentTabValue`: when this returns true TypeScript NARROWS the variable's
// type in the calling code (no casts needed).
export function isAgentTab(value: RunTabValue): value is AgentTabValue {
  return value !== "orchestrator";
}

// Runtime validation of a URL string (?tab=...): `.some` checks it is one of the known tab values.
// The predicate narrows string | null to RunTabValue.
export function isRunTab(value: string | null): value is RunTabValue {
  return TABS.some((t) => t.value === value);
}

// Controlled component: the parent owns `value`; this only reports changes via onValueChange.
export function AgentTabs({ value, onValueChange }: { value: RunTabValue; onValueChange: (value: RunTabValue) => void }) {
  // RENDER: Root (state) > List (the pill container) > one Tab per entry, with an animated
  // background pill under the active one.
  return (
    // base-ui reports a plain string; we cast it back to our union (safe because every Tab value
    // comes from TABS).
    <TabsPrimitive.Root value={value} onValueChange={(v) => onValueChange(v as RunTabValue)}>
      {/* The rounded container that holds all tabs. */}
      <TabsPrimitive.List className="mb-5 inline-flex flex-wrap rounded-[12px] border border-border bg-card p-1">
        {/* One Tab per TABS entry (.map). key = the unique tab value. */}
        {TABS.map((tab) => (
          <TabsPrimitive.Tab
            key={tab.value}
            value={tab.value}
            className={
              "relative flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium text-muted-foreground transition-colors data-active:text-[#0c0f14] " +
              (tab.value === "orchestrator" ? "ml-1 border-l border-border/80 pl-4" : "")
            }
          >
            {/* Active tab only: render the highlight pill. SAME `layoutId` on every render */}
            {/* means framer-motion animates the pill SLIDING from the previous tab to the */}
            {/* new one (a 'shared layout' animation) instead of popping. */}
            {value === tab.value && (
              <motion.span
                layoutId="agent-tab-pill"
                className="absolute inset-0 -z-10 rounded-lg bg-grad shadow-[0_6px_16px_-8px_var(--brand)]"
                transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
              />
            )}
            {/* The Orchestrator tab gets a sparkles icon. */}
            {tab.value === "orchestrator" && <Sparkles size={14} className="relative" />}
            {/* Tab label text. */}
            {tab.label}
          </TabsPrimitive.Tab>
        ))}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}
