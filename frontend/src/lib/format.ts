// FILE: src/lib/format.ts - tiny PURE helpers that turn ISO date strings into display text.
// KEYWORDS: Date arithmetic, Math.floor, padStart. Pure = same input, same output, no side effects,
// easy to unit-test.
// timeAgo: ISO timestamp -> 'just now' / '12s ago' / '3m ago' / '5h ago' / '2d ago'.
export function timeAgo(iso: string): string {
  // Milliseconds between now and then (Date.now() is epoch ms; new Date(iso).getTime() parses the
  // ISO string).
  const diffMs = Date.now() - new Date(iso).getTime();
  // Convert to whole seconds (floor = round down, so '59.9 s' shows as 59).
  const sec = Math.floor(diffMs / 1000);
  // Under 5 s: say 'just now' (avoids a flickering '1s ago, 2s ago' on fresh items).
  if (sec < 5) return "just now";
  if (sec < 60) return `${sec}s ago`;
  // Then the same ladder: minutes -> hours -> days, each computed from the previous unit.
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

// formatClock: only the time of day (HH:MM) in the user's own locale (`undefined` = browser
// default).
export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

// formatTimestamp: fixed 'YYYY-MM-DD HH:MM:SS' format, useful for logs and tables.
export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  // pad(): left-pad a number to 2 digits with zeros (7 -> '07').
  const pad = (n: number) => String(n).padStart(2, "0");
  // NOTE: getMonth() is 0-based, so +1. Uses LOCAL time zone getters (not UTC).
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
