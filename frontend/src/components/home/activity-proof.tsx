// FILE: src/components/home/activity-proof.tsx - a compact 'proof' panel: the 5 most recent runs
// and a link to the full history. KEYWORDS: Zustand selector + slice, reuse of ActivityTable
// (variant='compact').
// 'use client'.
"use client";

// useRouter for the 'View full history' button.
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
// The shared run table.
import { ActivityTable } from "@/components/activity/activity-table";
// History store.
import { useActivityStore } from "@/lib/activity-store";

// ActivityProof: no props.
export function ActivityProof() {
  const router = useRouter();
  // Take the latest 5 entries (the store is newest-first).
  const entries = useActivityStore((s) => s.entries).slice(0, 5);

  // RENDER: a panel containing the compact table and a footer action.
  return (
    <div className="panel-deep rounded-[20px] border p-5">
      {/* Compact table: time, agent, outcome. */}
      <ActivityTable entries={entries} variant="compact" />
      {/* Footer: right-aligned button to /activity. */}
      <div className="mt-4 flex justify-end border-t border-border/60 pt-4">
        <Button variant="outline" className="gap-1.5" onClick={() => router.push("/activity")}>
          View full history
          <ArrowRight size={15} />
        </Button>
      </div>
    </div>
  );
}
