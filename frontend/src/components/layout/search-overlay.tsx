// =====================================================================================
// FILE: src/components/layout/search-overlay.tsx  -  THE COMMAND-PALETTE STYLE SEARCH OVERLAY
// (opened from the navbar)
// =====================================================================================
// KEYWORDS: modal overlay (fixed inset-0), controlled input + client-side filtering, useRef +
// delayed focus, Escape-to-close keydown listener with cleanup, programmatic navigation
// (router.push), hover state in a child component, early `return null` when closed.
// HONEST NOTE: the footer hint shows '↑↓ navigate  ↵ select' but only Escape is handled in this
// file - arrow-key selection is not implemented; items are chosen by mouse click.
// 'use client'.
"use client";

// useRef to focus the input, useState for the query.
import { useEffect, useRef, useState } from "react";
// useRouter: navigate without a page reload.
import { useRouter } from "next/navigation";
import { HeartPulse, FileText, Database, LayoutDashboard, RefreshCw, Sparkles, Activity, Search, X } from "lucide-react";
import type { IconType } from "@/lib/icon-type";

// A result row: label, icon, destination and an optional right-hand tag.
interface OverlayItem {
  label: string;
  icon: IconType;
  href: string;
  tag?: string;
}

// Two static result lists: runnable agents (deep links like /run?tab=health&autorun=1 start the
// agent immediately) and navigation targets.
const AGENT_ITEMS: OverlayItem[] = [
  { label: "Run System Health", icon: HeartPulse, href: "/run?tab=health&autorun=1", tag: "→ cpu·mem·disk" },
  { label: "Run Log Analyzer",  icon: FileText,    href: "/run?tab=log&autorun=1",    tag: "→ error scan" },
  { label: "Run Backup & DR",   icon: Database,    href: "/run?tab=backup&autorun=1", tag: "→ protect data" },
  { label: "Auto-remediate",    icon: RefreshCw,   href: "/auto-remediate",           tag: "→ self-heal" },
];

// Navigation targets.
const NAV_ITEMS: OverlayItem[] = [
  { label: "Dashboard",         icon: LayoutDashboard, href: "/" },
  { label: "Smart orchestrator",icon: Sparkles,        href: "/run?tab=orchestrator" },
  { label: "Activity & audit",  icon: Activity,        href: "/activity" },
];

// GlowItem: one result row that glows on hover.
function GlowItem({ item, onSelect }: { item: OverlayItem; onSelect: () => void }) {
  // hovered drives the inline styles (gradient background, colours) - state in JS because the
  // colours are set via style props.
  const [hovered, setHovered] = useState(false);
  // router.push navigates client-side.
  const router = useRouter();
  // Icon component in a variable.
  const Icon = item.icon;

  // RENDER: a full-width button; on hover a left-to-right gradient fills it and fading edge strips
  // appear.
  return (
    <button
      type="button"
      className="group relative w-full overflow-hidden rounded-xl px-5 py-3.5 text-left transition-all duration-200"
      style={{
        background: hovered
          ? "linear-gradient(90deg, transparent 0%, rgba(62,156,255,0.18) 30%, rgba(62,156,255,0.14) 70%, transparent 100%)"
          : "transparent",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => { router.push(item.href); onSelect(); }}
    >
      {/* Left gradient fade on hover */}
      {/* Left edge fade (only while hovered). */}
      {hovered && (
        <div className="pointer-events-none absolute inset-y-0 left-0 w-8" style={{ background: "linear-gradient(90deg, transparent, rgba(52,245,197,0.06))" }} />
      )}
      {/* Right gradient fade on hover */}
      {/* Right edge fade. */}
      {hovered && (
        <div className="pointer-events-none absolute inset-y-0 right-0 w-8" style={{ background: "linear-gradient(270deg, transparent, rgba(0,240,255,0.06))" }} />
      )}

      {/* Content row: icon, label, optional tag. */}
      <div className="relative flex items-center gap-3">
        {/* Icon colour changes on hover. */}
        <Icon className="shrink-0 transition-colors" size={17} style={{ color: hovered ? "#2f7fe0" : "#5C6582" }} />
        <span className="flex-1 font-medium transition-colors" style={{ color: hovered ? "#EDEFF7" : "#969DB4" }}>
          {item.label}
        </span>
        {/* Tag text like '→ cpu·mem·disk' (rendered only if present). */}
        {item.tag && (
          <span className="font-mono text-[10px] transition-colors" style={{ color: hovered ? "#34F5C5" : "#3a3f55" }}>
            {item.tag}
          </span>
        )}
      </div>
    </button>
  );
}

// SearchOverlay: `open` and `onClose` are controlled by the app shell.
export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  // query = what the user typed.
  const [query, setQuery] = useState("");
  // Ref to focus the input when the overlay opens.
  const inputRef = useRef<HTMLInputElement>(null);

  // Effect: when it opens, focus the input after 50 ms (after the element has mounted).
  useEffect(() => {
    // Only when open.
    if (!open) return;
    // Focus after mount — no state call, safe in effect
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    // Cleanup cancels the timer if it closes first.
    return () => clearTimeout(t);
  }, [open]);

  // Effect: global Escape-to-close.
  useEffect(() => {
    // Keydown handler.
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    // Listen on the whole document so Escape works wherever focus is.
    document.addEventListener("keydown", onKey);
    // Cleanup: remove the listener (re-registered if onClose changes).
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // EARLY RETURN: when closed render nothing at all (no DOM).
  if (!open) return null;

  // Lower-case query for case-insensitive matching.
  const lq = query.toLowerCase();
  // Filter agents by label (an empty query shows everything).
  const filteredAgents = AGENT_ITEMS.filter((i) => !lq || i.label.toLowerCase().includes(lq));
  // Filter navigation items the same way.
  const filteredNav = NAV_ITEMS.filter((i) => !lq || i.label.toLowerCase().includes(lq));

  // RENDER: dark blurred backdrop; clicking the BACKDROP closes it (target === currentTarget
  // check); inside: input, two result columns, key hints.
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center pt-[12vh]"
      style={{ background: "rgba(4,4,12,0.82)", backdropFilter: "blur(14px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Search box: floating (no card). The icon is absolutely positioned inside the */}
      {/* input's padding. */}
      {/* Search input — floating, no box */}
      <div className="relative w-full max-w-xl px-4">
        <Search className="absolute left-8 top-1/2 -translate-y-1/2 text-faint" size={17} />
        {/* CONTROLLED input: value from state; onChange updates it. */}
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search agents, runs, activity…"
          className="w-full rounded-[20px] bg-transparent py-4 pl-12 pr-12 text-[14px] text-foreground placeholder:text-faint focus:outline-none"
          style={{ border: "1px solid rgba(62,156,255,0.4)", boxShadow: "0 0 30px rgba(52,245,197,0.12)" }}
        />
        {/* Close (X) button. */}
        <button type="button" onClick={onClose} title="Close search" aria-label="Close search" className="absolute right-8 top-1/2 -translate-y-1/2 text-faint hover:text-foreground">
          <X size={17} />
        </button>
      </div>

      {/* Two column results — floating, no box */}
      {/* Two columns of results. */}
      <div className="mt-8 grid w-full max-w-2xl grid-cols-2 gap-2 px-4">
        {/* Column 1: Run agents */}
        <div>
          <div className="mb-2 px-5 font-mono text-[9.5px] uppercase tracking-[0.2em] text-brand/60">Run agents</div>
          {/* Filtered agents -> a GlowItem each (key = the href, unique). */}
          {filteredAgents.map((item) => (
            <GlowItem key={item.href} item={item} onSelect={onClose} />
          ))}
        </div>

        {/* Column 2: Navigate */}
        <div>
          <div className="mb-2 px-5 font-mono text-[9.5px] uppercase tracking-[0.2em] text-cyan/60">Navigate</div>
          {/* Filtered navigation -> GlowItems. Selecting closes the overlay via onSelect = */}
          {/* onClose. */}
          {filteredNav.map((item) => (
            <GlowItem key={item.href} item={item} onSelect={onClose} />
          ))}
        </div>
      </div>

      {/* Keyboard hints (<kbd> elements). */}
      {/* Bottom hint */}
      <div className="mt-8 font-mono text-[11px] text-faint">
        <kbd className="rounded border border-border/60 bg-card px-1.5 py-0.5 text-[10px]">↑↓</kbd> navigate &nbsp;
        <kbd className="rounded border border-border/60 bg-card px-1.5 py-0.5 text-[10px]">↵</kbd> select &nbsp;
        <kbd className="rounded border border-border/60 bg-card px-1.5 py-0.5 text-[10px]">esc</kbd> dismiss
      </div>
    </div>
  );
}
