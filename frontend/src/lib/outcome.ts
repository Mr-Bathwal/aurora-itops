// =====================================================================================
// FILE: lib/outcome.ts  -  inferOutcome: A SEVERITY FROM FREE-FORM LLM TEXT (with a NEGATION check)
// =====================================================================================
// KEYWORDS: regex, text.includes, negation window (look back 44 characters for 'not', 'no',
// 'never'...),
//           priority order of rules (errors > critical > unresolved > incomplete > warnings >
// healthy),
//           'in an ops tool a false amber is better than a false green'.
// THE REAL INCIDENT: a report ending 'the issue appears not to be resolved' used to score RESOLVED
// in green.
// `includes('resolved')` cannot see the 'not'. Also a run that threw ('hit an error mid-run') used
// to score Healthy.
// HONEST LIMIT: this is heuristic text scanning. The proper fix is a structured status from the
// backend.
// The three severities used for colours: green, amber, red.
// WHY the frontend infers the outcome (cross-Q): the backend returns LLM prose by design, so the
// chip colour is derived by READING it. Trade-off: heuristics can misjudge unusual wording; a
// structured `status` field from the backend would be more robust (the evaluate() findings in
// probes.py already provide that for the host pages).
export type Severity = "ok" | "warn" | "crit";

// The result of the inference: a severity and a short label for the chip.
export type Outcome = {
  severity: Severity;
  label: string;
};

// NEGATION words as one regex: \b means a word boundary, `isn'?t` allows isnt and isn't. Used to
// catch 'not resolved'.
const NEGATION = /\b(not|no|never|isn'?t|wasn'?t|cannot|can'?t|couldn'?t|failed|unable|without)\b/;

// negated(): is `term` present AND preceded by a negation word within `window` characters?
/** True when `term` appears in `text` but is negated by something shortly before it.
 *
 * Written for one specific miss: a supervisor report ending "the issue appears not to be
 * resolved" was scoring **Resolved**, in green, at the top of the workflow chart — the
 * loudest possible way to say the opposite of what the agent wrote. A plain `includes` cannot
 * see the "not" four words upstream; a window can. */
// Default window of 44 characters looks back about 6-8 words.
// `window` = how many characters before the term to inspect for a negation (default 44 = roughly
// 6-8 words).
function negated(text: string, term: string, window = 44): boolean {
  // Where does the term first appear?
  const i = text.indexOf(term);
  // Not present at all: not negated.
  if (i === -1) return false;
  // Take the slice of text just BEFORE the term (not going below 0) and test it against the
  // negation regex.
  return NEGATION.test(text.slice(Math.max(0, i - window), i));
}

// inferOutcome: the backend returns free-form LLM prose, not a status code, so this scans for the
// same signals a person skimming would.
/**
 * The backend returns free-form LLM prose, not a structured status code.
 * This scans for the same signals a human skimming the report would: explicit
 * error/warning counts first, then risk language, then a healthy default.
 */
// Public function: report text in, {severity, label} out.
// RULE ORDER IS PRIORITY: the first rule that matches wins, so the most alarming/most specific
// signals are checked first and the 'healthy' default comes last.
export function inferOutcome(report: string): Outcome {
  // Lower-case once so every check is case-insensitive.
  const text = report.toLowerCase();

  // RULE 1: an explicit error COUNT, e.g. '3 errors'. The regex captures the number.
  const errorMatch = text.match(/(\d+)\s+errors?/);
  // Only if the number is greater than zero.
  if (errorMatch && Number(errorMatch[1]) > 0) {
    // Red, with a singular/plural label ('1 error' vs '3 errors').
    return { severity: "crit", label: `${errorMatch[1]} error${errorMatch[1] === "1" ? "" : "s"}` };
  }
  // RULE 2: risk language: 'critical' or 'at risk' is red.
  if (text.includes("critical") || text.includes("at risk")) {
    // Label is 'At risk' if that phrase was used, otherwise 'Critical'.
    return { severity: "crit", label: text.includes("at risk") ? "At risk" : "Critical" };
  }
// WHY unresolved/negation is checked before 'healthy' words (cross-Q): a report like 'healthy
// overall but the issue was not resolved' must NOT show green.

  // RULE 3: an EXPLICITLY DENIED resolution beats every positive word later in the report.
  // Explicitly-denied resolution outranks every positive word later in the same report.
  // 'unresolved', or the word 'resolved' preceded by a negation.
  if (text.includes("unresolved") || negated(text, "resolved")) {
    // Amber: Unresolved.
    return { severity: "warn", label: "Unresolved" };
  }

  // RULE 4: a run that fell over midway has not earned a verdict. These phrases are what a failed
  // tool call looks like once the supervisor has written it up.
  // A run that fell over mid-way has not earned a verdict either way. This is the shape a
  // failed tool call takes by the time the supervisor has written it up.
  // Any of the 'incomplete' phrases (listed below, including the exact text agents.py returns when
  // a run throws).
  if (
    text.includes("incomplete") ||
    text.includes("error code") ||
    text.includes("was not possible") ||
    text.includes("could not be completed") ||
    text.includes("prevented a complete") ||
    // The exact wording `agents.py` returns when a run throws. Without it, "the agent hit an
    // error mid-run and couldn't finish" scored **Healthy**, in green — a failed run
    // presented as a clean bill of health.
    text.includes("hit an error mid-run") ||
    text.includes("couldn't finish") ||
    text.includes("could not finish")
  ) {
    // Amber: Incomplete.
    return { severity: "warn", label: "Incomplete" };
  }

  // RULE 5: a warnings COUNT.
  const warnMatch = text.match(/(\d+)\s+warnings?/);
  // More than zero warnings.
  if (warnMatch && Number(warnMatch[1]) > 0) {
    // Amber: Advisory.
    return { severity: "warn", label: "Advisory" };
  }
  // RULE 6: softer risk words: partial, nearing, watch, warning, advisory.
  if (
    text.includes("partially resolved") ||
    text.includes("partial") ||
    text.includes("nearing") ||
    text.includes("watch") ||
    text.includes("warning") ||
    text.includes("advisory")
  ) {
    // Amber: Advisory.
    return { severity: "warn", label: "Advisory" };
  }
// Only reached when nothing alarming matched.

  // RULE 7 (the happy path, only reached if nothing above matched): protected, healthy, or resolved
  // are green.
  if (text.includes("protected")) return { severity: "ok", label: "Protected" };
  if (text.includes("healthy")) return { severity: "ok", label: "Healthy" };
  if (text.includes("resolved")) return { severity: "ok", label: "Resolved" };
  // Default: green Healthy. Because the earlier rules are the cautious ones, reaching here means no
  // bad signal was found.
  // Default = green. KNOWN LIMITATION: an unusual failure phrase not listed above would fall
  // through to Healthy, so the incomplete-run phrases above are kept as an explicit list.
  return { severity: "ok", label: "Healthy" };
}
