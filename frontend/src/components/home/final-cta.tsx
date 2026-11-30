// FILE: src/components/home/final-cta.tsx - THE CLOSING CALL TO ACTION: shared section heading +
// one filled pill button. KEYWORDS: composition (reuses SectionHeading), whileInView entrance,
// useRouter push.
// 'use client'.
"use client";

// useRouter for navigation.
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
// Same heading component as every other section (consistency).
import { SectionHeading } from "@/components/aurora/section-heading";

// WHY end on the plainest ask (cross-Q): a page that spent its length making a claim earns the
// right to end on one simple action.
/** The closing invitation, mirroring the reference's final "Start your best day — every
 * day." beat: the same heading treatment as every section above it, then one filled pill.
 * A landing page that has spent its length making a claim earns the right to end on the
 * plainest possible ask, and the reference ends on exactly that. */
// FinalCta: no props.
export function FinalCta() {
  const router = useRouter();

  // RENDER: heading then the button wrapper.
  return (
    <div className="text-center">
      {/* Heading: eyebrow + headline text + sub-line. */}
      <SectionHeading
        eyebrow="Ready when you are"
        sub="Point Aurora Ops at one box and watch it work. Nothing to install, nothing to configure — it reads what it can reach and starts from there."
      >
        Your first agent is one click away.
      </SectionHeading>

      {/* Button wrapper: fades up once when scrolled into view (whileInView + viewport */}
      {/* once). */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.2, 0.7, 0.2, 1] }}
        className="mt-9 flex justify-center"
      >
        {/* Primary pill: gradient background from a CSS variable; click navigates to /run. */}
        <button
          type="button"
          onClick={() => router.push("/run")}
          className="group inline-flex items-center gap-2.5 rounded-[var(--radius-pill)] px-8 py-4 text-body font-semibold text-[#0c0f14] transition-shadow duration-200 hover:shadow-[0_0_40px_-6px_rgba(62,156,255,0.75)]"
          style={{ backgroundImage: "var(--grad)" }}
        >
          Run your first agent
          <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
      </motion.div>
    </div>
  );
}
