// =====================================================================================
// FILE: lib/parse-trace.ts  -  EXACT NUMBERS FROM THE TOOL OUTPUTS (not from the LLM's prose)
// =====================================================================================
// KEYWORDS: trace (the list of tool_call / tool_result steps), discriminated-union narrowing
// (s.type === ...),
//           regular expressions with capture groups, Array.find, for...of with destructuring,
// severityForPercent.
// WHY: the numbers on the report card (CPU, memory, disk, backup age) come from the tools' RAW
// output, which is a
// deterministic string from psutil. The model's text can paraphrase or round. COST: regex that
// breaks if a tool's
// wording changes; the proper fix is structured JSON from the backend plus unit tests on these
// functions.
// Types only: TraceStep (a tool_call or tool_result) and Severity ('ok' | 'warn' | 'crit').
// WHY parse the TOOL OUTPUTS and not the model's prose (cross-Q): tool results are deterministic
// strings from psutil, so the numbers are exact; LLM text can round, reword or omit them. The
// report card shows both: prose for explanation, parsed rows for facts.
import type { TraceStep } from "@/lib/api";
import type { Severity } from "@/lib/outcome";

// toolResult: find the OUTPUT of a named tool in the trace, or null.
// CONTRACT NOTE: these regexes depend on the exact text the backend tools return (agents.py). If a
// tool's output format changes, the matching parser here must change too - the tool name strings
// are the coupling.
function toolResult(trace: TraceStep[], name: string): string | null {
  // Find the first step that is a tool_result for this tool name.
  const step = trace.find((s) => s.type === "tool_result" && s.name === name);
  // TypeScript NARROWING: after checking step.type === 'tool_result', .content is known to exist.
  return step && step.type === "tool_result" ? step.content : null;
}

// severityForPercent: 90 or more is critical, 70 or more is warning, otherwise ok. (The console's
// own colour rule, separate from the backend's thresholds.)
// Same thresholds as the backend's defaults would give (70 warn / 90 crit are the console's display
// rules).
function severityForPercent(value: number): Severity {
  if (value >= 90) return "crit";
  if (value >= 70) return "warn";
  return "ok";
}

// KvRow: one 'label: value' row on the report card plus its severity colour.
export interface KvRow {
  label: string;
  value: string;
  severity: Severity;
}

// parseHealthKv: build the CPU / Memory / Disk rows from the System Health agent's raw tool
// outputs.
/** Built from the agent's raw tool outputs (deterministic strings from psutil), not the LLM prose — so the numbers are exact. */
export function parseHealthKv(trace: TraceStep[]): KvRow[] {
  // Collect the rows here.
  const rows: KvRow[] = [];
  // Which tool maps to which label: an array of [toolName, label] tuples.
  const specs: Array<[string, string]> = [
    ["get_cpu_usage", "CPU"],
    ["get_memory_usage", "Memory"],
    ["get_disk_usage", "Disk"],
  ];
  // for...of with array destructuring: `tool` and `label` for each pair.
  for (const [tool, label] of specs) {
    // Find that tool's raw output in the trace.
    const raw = toolResult(trace, tool);
    // The agent did not call it: skip this row.
    if (!raw) continue;
    // Regex with a capture group: `([\d.]+)%` captures the number before a percent sign.
    // Regex `([\d.]+)%`: one or more digits/dots followed by a percent sign; parentheses capture
    // just the number.
    const match = raw.match(/([\d.]+)%/);
    // Convert the captured text to a number, or null if there was no match.
    const pct = match ? Number(match[1]) : null;
    // Colour from the percentage (ok if unknown).
    const severity = pct === null ? "ok" : severityForPercent(pct);
    // Tag text: OK / Watch / Critical.
    const tag = severity === "ok" ? "OK" : severity === "warn" ? "Watch" : "Critical";
    // Add the row: '73.4% · OK' or the raw text if no number was found.
    rows.push({ label, value: pct !== null ? `${pct}% · ${tag}` : raw, severity });
  }
  // Return all rows.
  return rows;
}

// parseBackupKv: rows for the Backup & DR agent from create_backup and check_dr_status outputs.
export function parseBackupKv(trace: TraceStep[]): KvRow[] {
  const rows: KvRow[] = [];
  // Output of the create_backup tool.
  const backup = toolResult(trace, "create_backup");
  // Output of the check_dr_status tool.
  const dr = toolResult(trace, "check_dr_status");

  // If a backup was attempted.
  if (backup) {
    // Case-insensitive test for the word 'error'.
    const failed = /error/i.test(backup);
    // Row: the message itself if it failed, otherwise 'Created'.
    rows.push({ label: "Backup", value: failed ? backup : "Created", severity: failed ? "warn" : "ok" });
  }
  // If DR status was checked.
  if (dr) {
    // Does it say 'AT RISK'?
    const atRisk = /at risk/i.test(dr);
    // Does it say 'HEALTHY'?
    const healthy = /healthy/i.test(dr);
    // DR status row.
    rows.push({ label: "DR status", value: atRisk ? "AT RISK" : healthy ? "HEALTHY" : dr, severity: atRisk ? "warn" : "ok" });

    // Extract '(5.2 hours ago)' from the text.
    const ageMatch = dr.match(/\(([\d.]+)\s*hours?\s*ago\)/i);
    // Add a 'Last backup' row.
    if (ageMatch) rows.push({ label: "Last backup", value: `${ageMatch[1]}h ago`, severity: "ok" });

    // Extract 'Total backups: 3'.
    const totalMatch = dr.match(/Total backups:\s*(\d+)/i);
    // Add a 'Total backups' row.
    if (totalMatch) rows.push({ label: "Total backups", value: totalMatch[1], severity: "ok" });
  }
  // Return the rows.
  return rows;
}
