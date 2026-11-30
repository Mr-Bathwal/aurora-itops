// =====================================================================================
// FILE: components/run/reasoning-trace.tsx  -  THE "REASONING TRACE" PANEL (what the agent thought
// and called)
// =====================================================================================
// KEYWORDS: props typing, a Set for fast lookup, type-guard filter (s is {...}) to narrow a union,
// Array.map with
//           index + composite key, conditional rendering (&&), the `cn` class-merging helper, a
// small presentational
//           sub-component (Step), AI-generated-code display.
// WHAT YOU SEE: Reason (the plan) -> one 'Tool call' per tool the agent used (with its raw output
// underneath) ->
// 'Report ready'. For tools that run AI-written code, the code itself is shown in a block.
// ReactNode: the type for 'anything React can render' (used for children).
import type { ReactNode } from "react";
// Icons for the three step kinds.
import { Brain, Terminal, CheckCircle2 } from "lucide-react";
// cn(): merges Tailwind class names conditionally (clsx + tailwind-merge).
import { cn } from "@/lib/utils";
// TraceStep: the discriminated union from api.ts.
import type { TraceStep } from "@/lib/api";
// IconType: the type of an icon component.
import type { IconType } from "@/lib/icon-type";

// Names of tools that run model-written code. A Set gives O(1) `has` lookups.
const CODE_TOOLS = new Set(["run_custom_check", "save_custom_tool"]);

// formatArgs: turn a tool call's arguments into a compact '(a, b)' string.
function formatArgs(args: Record<string, unknown>) {
  // Object.entries gives [key, value] pairs. `args ?? {}` guards against null.
  const entries = Object.entries(args ?? {});
  // No arguments: show empty parentheses.
  if (entries.length === 0) return "()";
  // For code tools the raw code argument is skipped inline; it is rendered as a block below.
  // For code tools, skip the raw args inline — we render them as a block below
  // Build the '(...)' string.
  return `(${entries
    // Drop the python_code and code arguments.
    .filter(([k]) => k !== "python_code" && k !== "code")
    // Show strings as they are and everything else as JSON.
    .map(([, v]) => (typeof v === "string" ? v : JSON.stringify(v)))
    // Join with commas.
    .join(", ")})`;
}

// CodeBlock: a labelled <pre> for AI-generated code.
function CodeBlock({ code, label }: { code: string; label: string }) {
  // RENDER: a label above a scrollable monospace block.
  return (
    <div className="mt-2">
      <div className="mb-1 font-mono text-[9px] uppercase tracking-widest text-faint">{label}</div>
      <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-cyan/30 bg-black/40 px-3 py-2.5 font-mono text-[11px] leading-relaxed text-cyan">
        {code}
      </pre>
    </div>
  );
}

// Step: one row in the timeline. Props: an icon component (renamed Icon so it can be used as a
// tag), a kind label, a tone, children and isLast.
function Step({
  icon: Icon,
  kind,
  tone,
  children,
  isLast,
}: {
  icon: IconType;
  kind: string;
  tone: "think" | "tool" | "done";
  children: ReactNode;
  isLast?: boolean;
}) {
  // RENDER: a vertical line connecting steps (hidden on the last one), a round icon badge whose
  // colour depends on the tone (via cn), and the content with a small uppercase kind label.
  return (
    <div className="relative flex gap-3.5 px-4.5 py-2.5">
      {!isLast && <span className="absolute top-[35px] bottom-[-10px] left-[30px] w-px bg-border" />}
      <div
        className={cn(
          "z-1 grid size-6.5 shrink-0 place-items-center rounded-lg border border-border bg-secondary text-muted-foreground",
          tone === "think" && "border-brand/40 bg-grad-soft text-brand-2",
          tone === "tool" && "text-cyan",
          tone === "done" && "border-ok/40 bg-ok-soft text-ok"
        )}
      >
        <Icon size={14} />
      </div>
      <div className="min-w-0 flex-1 pb-1">
        <div className="mb-0.5 text-[10px] tracking-[0.1em] text-faint uppercase">{kind}</div>
        {children}
      </div>
    </div>
  );
}

// ReasoningTrace: the exported panel. Props: the trace, the plan text and the loading flag.
export function ReasoningTrace({ trace, plan, loading }: { trace: TraceStep[]; plan: string; loading: boolean }) {
  // Pick out only the tool_call steps. The filter callback is a TYPE GUARD (`s is {...}`) so the
  // result is typed as tool calls, not the whole union.
  const calls = trace.filter((s): s is { type: "tool_call"; name: string; args: Record<string, unknown> } => s.type === "tool_call");
  // Pick out only the tool_result steps the same way.
  const results = trace.filter((s): s is { type: "tool_result"; name: string; content: string } => s.type === "tool_result");
  // Show the final 'Report ready' step only when not loading and there is at least one step.
  const showDone = !loading && trace.length > 0;

  // RENDER: a panel with a glowing top line; a header with a live/idle dot and a count ('3 tool
  // calls', singular/plural handled); then the steps: first 'Reason' showing the plan; then
  // calls.map renders each tool call as a Step with the tool name, its arguments and, if available,
  // its raw output (results[i], matched by position); AI-generated code tools additionally show
  // their snippet in a CodeBlock; finally the 'Report ready' step.
  return (
    <div className="panel-deep overflow-hidden rounded-[20px] border">
      {/* Neon top accent line — visually lifts the panel above the rain */}
      <div className="h-[2px] w-full" style={{
        background: "linear-gradient(90deg, transparent 0%, #3E9CFF 25%, #34F5C5 75%, transparent 100%)",
        boxShadow: "0 0 14px rgba(62,156,255,0.8), 0 0 28px rgba(0,240,255,0.5)",
      }} />
      <div className="flex items-center justify-between border-b border-white/8 px-4.5 py-3.5">
        <h3 className="flex items-center gap-2 font-heading text-[14px] font-semibold">
          <span className={cn("dot", loading ? "bg-warn dot-live" : "dot-ok")} /> Reasoning trace
        </h3>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11.5px] text-muted-foreground">
          {loading ? "running…" : `${calls.length} tool call${calls.length === 1 ? "" : "s"}`}
        </span>
      </div>
      <div className="py-1.5">
        <Step icon={Brain} kind="Reason" tone="think">
          <p className="text-[13px]">{plan}</p>
        </Step>
        {calls.map((call, i) => {
          // Is this tool one that runs model-written code?
          const isCodeTool = CODE_TOOLS.has(call.name);
          // Find the code in either argument name (python_code or code), otherwise null.
          const codeArg =
            typeof call.args.python_code === "string"
              ? call.args.python_code
              : typeof call.args.code === "string"
              ? call.args.code
              : null;
          // Each Step gets a key made of the tool name plus the index, because the same tool can be
          // called twice.
          return (
            <Step key={`${call.name}-${i}`} icon={Terminal}
              kind={isCodeTool ? "AI-generated code" : "Tool call"}
              tone="tool"
            >
              <div className="font-mono text-[12px] text-brand-2">
                {call.name}
                {formatArgs(call.args)}
              </div>
              {isCodeTool && codeArg && (
                <CodeBlock
                  code={codeArg}
                  label={call.name === "save_custom_tool" ? "snippet to save" : "generated snippet"}
                />
              )}
              {results[i] && (
                <div className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-lg border border-border/60 bg-black/30 px-2.75 py-2 font-mono text-[11.5px] text-muted-foreground">
                  {results[i].content}
                </div>
              )}
            </Step>
          );
        })}
        {showDone && (
          <Step icon={CheckCircle2} kind="Report ready" tone="done" isLast>
            <p className="text-[13px]">Synthesized tool output into a report.</p>
          </Step>
        )}
      </div>
    </div>
  );
}
