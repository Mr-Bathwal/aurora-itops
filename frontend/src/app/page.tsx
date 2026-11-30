// =====================================================================================
// FILE: src/app/page.tsx  -  THE LANDING PAGE ("/"): hero + chaptered bands
// =====================================================================================
// KEYWORDS: Server Component (no 'use client' - it only composes client components), composition of
// full-bleed SectionBand chapters, alternating 'floor' / 'raised' tones, negative bottom margin
// (-mb-36) to cancel the shell's padding, Fragment root.
// CHAPTERS: Hero -> Designed for (who it is for) -> The fleet (constellation + link to /agents) ->
// How it works (StepFlow) -> The outcome (ring) -> Final call to action.
// Link: client-side navigation.
import Link from "next/link";
// Arrow icon for the 'View the whole fleet' link.
import { ArrowRight } from "lucide-react";
// Home-page building blocks (each is its own file in components/home).
import { Hero } from "@/components/home/hero";
import { FleetConstellation } from "@/components/home/fleet-constellation";
import { OutcomeRing } from "@/components/home/outcome-ring";
import { DesignedFor } from "@/components/home/designed-for";
import { StepFlow } from "@/components/home/step-flow";
import { FinalCta } from "@/components/home/final-cta";
// Shared heading and band components.
import { SectionHeading } from "@/components/aurora/section-heading";
import { SectionBand } from "@/components/aurora/section-band";

// WHY the bands alternate tones (cross-Q, see the note): the page reads as chapters rather than one
// scroll.
/** The landing page, built to the reference's section storyboard.
 *
 * Every block below the hero is a full-bleed band that announces itself with the same
 * centred, shimmer heading, and the bands alternate between the near-black floor and the
 * raised surface so the page reads as chapters rather than one scroll. The old page stacked
 * differently-styled sections with tiny left-aligned labels; the whole point of this pass is
 * that the sections now share a single grammar with the hero and with each other.
 *
 * The left-aligned SectionLabels and the vertical "anchor" threads are gone: the reference's
 * cohesion comes from that shared heading grammar and the consistent rhythm, not from drawn
 * connectors between blocks.
 */
// Default export for '/'. (The function is named DashboardPage for historical reasons; the real
// dashboard is /activity.)
export default function DashboardPage() {
  // RENDER: Fragment root (no extra DOM node) holding the hero and five bands.
  return (
    <>
      {/* Hero: the first screen (animated constellation, headline and calls to action). */}
      <Hero />

      {/* Who it's for. Floor tone: the diagram is a dark space scene and wants the page's own
          near-black behind it, not a raised plate. */}
      {/* CHAPTER 1 - who it is for (floor tone). */}
      <SectionBand tone="floor">
        <DesignedFor />
      </SectionBand>

      {/* The fleet — the reference's feature grid. */}
      {/* CHAPTER 2 - the fleet (raised tone): heading, the constellation, and a link to the */}
      {/* full roster. */}
      <SectionBand tone="raised">
        {/* Centred section heading with eyebrow and sub-line. */}
        <SectionHeading
          eyebrow="Deployed sentinels"
          sub="Each one owns a corner of the stack — watching, reading, and acting the moment its patch of the world goes wrong."
        >
          Meet the fleet that never sleeps.
        </SectionHeading>

        {/* Interactive constellation of agents. */}
        <div className="mt-16">
          <FleetConstellation />
        </div>

        {/* The reference closes this composition with a 3rem spacer before its last line;
            here that gap sits between the constellation and the way through to the roster. */}
        {/* Link row to the /agents page. */}
        <div className="mt-12 flex justify-center">
          <Link
            href="/agents"
            className="group inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            View the whole fleet
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </SectionBand>

      {/* How it works. Floor tone is not a choice — the step card *is* `--bg-2`, so on a
          raised band it would be the same colour as the band it sits on and survive only as
          an outline. The reference does the same thing: its card is #0c0f14 on a #050707
          body. Everything below shifts a tone to keep the alternation going. */}
      {/* CHAPTER 3 - how it works (floor tone; `steps-glass` styles the card). */}
      <SectionBand tone="floor" className="steps-glass">
        <StepFlow />
      </SectionBand>

      {/* The outcome. Pure black rather than a tone from the ramp: both pieces of art here
          composite with `mix-blend-mode: screen` and were floored to true black on export, so
          on #000 they leave the band untouched and read as light with no plate under them. */}
      {/* CHAPTER 4 - the outcome on pure black (the artwork uses mix-blend-mode: screen, */}
      {/* which needs true black underneath). */}
      <SectionBand tone="floor" className="bg-black">
        <OutcomeRing />
      </SectionBand>

      {/* The close. `-mb-36` cancels the shell's `pb-36`: main pads its bottom for the ordinary
          content pages, but a full-bleed band has already carried its own `py-24`, so that
          padding would land as a strip of page floor between the last band and the footer. */}
      {/* CHAPTER 5 - final call to action; `-mb-36` cancels the shell's bottom padding so no */}
      {/* strip of page floor shows above the footer. */}
      <SectionBand tone="raised" className="-mb-36">
        <FinalCta />
      </SectionBand>
    </>
  );
}
