// =====================================================================================
// FILE: components/run/report-card.tsx  -  THE REPORT CARD (status chip + report text + exact
// numbers)
// =====================================================================================
// KEYWORDS: props with an optional prop (kv?), conditional rendering, list rendering with
// key={row.label},
//           `cn` for severity colours, Prose (a minimal renderer for the model's text: paragraphs
// and bold only, NO
//           dangerouslySetInnerHTML, so model output can never inject markup).
// WHAT YOU SEE: title + outcome chip (from inferOutcome), the report text, and below it key-value
// rows parsed from the
// tools' raw output.
// cn(): conditional class names.
import { cn } from "@/lib/utils";
// StatusBadge: the coloured chip for ok / warn / crit.
import { StatusBadge } from "@/components/aurora/status";
// Prose: renders model text safely (paragraphs and bold).
import { Prose } from "@/components/aurora/prose";
// Severity type.
import type { Severity } from "@/lib/outcome";
// KvRow type from parse-trace.
import type { KvRow } from "@/lib/parse-trace";

// ReportCard: props are destructured in the parameter list.
// PRESENTATIONAL component (no state, no effects): the same props always give the same output.
export function ReportCard({
  title,
  severity,
  label,
  report,
  kv,
}: {
  title: string;
  severity: Severity;
  label: string;
  report: string;
  // kv is OPTIONAL (the ? means it may be undefined); only health and backup have rows.
  kv?: KvRow[];
}) {
  // RENDER: a panel with a glowing top line; a header with the title and the StatusBadge showing
  // the outcome label; the body with the report as Prose; and, if there are rows, a list built with
  // kv.map where each row shows a label on the left and a value on the right whose colour comes
  // from its severity (green, amber or red via cn). key={row.label} is safe because labels are
  // unique within a report.
  // RENDER STRUCTURE: [glow line] [header: title + severity chip] [body: report text + key/value
  // rows].
  return (
    // Outer panel: `overflow-hidden` + rounded corners clip the glow line to the card shape.
    <div className="panel-deep overflow-hidden rounded-[20px] border">
      {/* Decorative glowing top edge: a 2px-high bar with a horizontal gradient that fades */}
      {/* at both ends, plus a coloured box-shadow glow. */}
      <div className="h-[2px] w-full" style={{
        background: "linear-gradient(90deg, transparent 0%, #3e9cff 25%, #5ac8ff 75%, transparent 100%)",
        boxShadow: "0 0 14px rgba(124,107,255,0.8), 0 0 28px rgba(63,208,224,0.5)",
      }} />
      {/* Header row: title on the left, severity chip on the right. */}
      <div className="flex items-center justify-between border-b border-white/8 px-4.5 py-3.5">
        <h3 className="font-heading text-[14px] font-semibold">{title}</h3>
        {/* StatusBadge colours itself from the severity ('ok' / 'warn' / 'crit') and shows */}
        {/* the label (e.g. 'Resolved'). */}
        <StatusBadge severity={severity}>{label}</StatusBadge>
      </div>
      <div className="p-4.5">
        {/* Prose renders the model's text safely: it splits into paragraphs and bold spans, */}
        {/* WITHOUT dangerouslySetInnerHTML (so model output can never inject HTML). */}
        <Prose text={report} className="text-[13.5px] leading-relaxed" />
        {/* Key/value summary rows only when the parser found some (`kv && kv.length > 0`). */}
        {kv && kv.length > 0 && (
          <div className="mt-3 border-t border-border/60">
            {/* One row per exact reading. key={row.label} assumes labels are unique within */}
            {/* one report. */}
            {kv.map((row) => (
              <div key={row.label} className="flex justify-between border-b border-border/60 py-2.25 text-[13px] last:border-0">
                <span className="text-muted-foreground">{row.label}</span>
                {/* The value is coloured by ITS severity using cn(): the `cond && 'class'` */}
                {/* pattern adds a class only when true. */}
                <span
                  className={cn(
                    "font-mono",
                    row.severity === "ok" && "text-ok",
                    row.severity === "warn" && "text-warn",
                    row.severity === "crit" && "text-crit"
                  )}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
