// FILE: src/components/layout/footer.tsx - the site footer: logo, three links and the backend
// online/offline indicator. KEYWORDS: shared hook useBackendStatus, data-driven links (LINKS array
// + .map), cn() conditional dot colour.
// 'use client': uses a polling hook.
"use client";

// Link = client-side navigation.
import Link from "next/link";
import { Orbit } from "lucide-react";
// Backend status hook (same one the navbar uses).
import { useBackendStatus } from "@/hooks/use-backend-status";
import { cn } from "@/lib/utils";

// Footer links as data. `as const` keeps the literal strings.
const LINKS = [
  { href: "/run", label: "Run an agent" },
  { href: "/run?tab=orchestrator", label: "Orchestrator" },
  { href: "/activity", label: "Dashboard" },
] as const;

// Footer: no props.
export function Footer() {
  // online: null (checking) | true | false.
  const online = useBackendStatus();

  // WHY no margin-top on the footer (cross-Q, see the note): the gap above belongs to the content
  // that ends above it; `main` owns the spacing alone so one negative margin can close it for full-
  // bleed bands.
  // No top margin here. The gap above the footer belongs to the content that ends above it,
  // not to the footer itself — with the margin on this element there were two separate values
  // to cancel before a full-bleed band could meet the rule, and the home page's last band
  // cancelled one of them and left an 80px strip of page floor showing. `main` owns that
  // spacing alone now, so a single negative margin closes it.
  // RENDER: <footer> with a top border; inside, a row (stacks on small screens) of brand | nav |
  // status.
  return (
    <footer className="relative z-1 border-t border-white/8">
      <div className="mx-auto flex max-w-screen-2xl flex-col gap-6 px-7 py-10 sm:flex-row sm:items-center sm:justify-between">
        {/* Brand block: gradient square with an icon, the product name and a tagline. */}
        <div className="flex items-center gap-3">
          <div className="grid size-8 place-items-center rounded-[8px] bg-grad">
            <Orbit className="text-[#0a0b14]" size={16} />
          </div>
          <div>
            <div className="font-heading text-[13px] font-semibold leading-none">Aurora Ops</div>
            <div className="mt-1 text-[11px] text-faint">Agentic IT operations console</div>
          </div>
        </div>

        {/* Footer links. */}
        <nav className="flex items-center gap-6 text-[13px] text-muted-foreground">
          {/* One Link per LINKS row; key = href. */}
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="transition-colors hover:text-foreground">
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Backend status: a coloured dot and 'Backend offline / Connecting… / Backend */}
        {/* online'. */}
        <div className="flex items-center gap-2 text-[12px] text-faint">
          <span className={cn("dot", online === false ? "dot-crit" : online === null ? "size-2 rounded-full bg-faint" : "dot-ok")} />
          {online === false ? "Backend offline" : online === null ? "Connecting…" : "Backend online"}
        </div>
      </div>
    </footer>
  );
}
