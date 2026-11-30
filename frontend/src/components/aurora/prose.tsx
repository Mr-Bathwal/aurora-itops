// FILE: src/components/aurora/prose.tsx - SAFE RENDERING OF LLM TEXT: paragraphs + **bold** only
// KEYWORDS: no dangerouslySetInnerHTML (model output can never inject HTML/scripts), String.split
// with a capturing regex, Fragment, keys, deliberately minimal markdown (a full parser would add
// weight and attack surface).
// WHY (cross-Q): agent reports are model-generated text; treating them as plain text + React
// elements means React escapes everything, so XSS through the report is impossible.
// Fragment: group elements without adding a DOM node.
import { Fragment } from "react";

// renderInline: turns one line into an array of text and <strong> elements.
function renderInline(line: string) {
  // Split on **...** with a CAPTURING group, so the bold segments are kept in the array;
  // filter(Boolean) drops empty strings.
  const parts = line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  // Map each piece to an element (index as key is fine: the list is derived from a static string
  // and never reordered).
  return parts.map((part, i) => {
    // A piece wrapped in ** ** is bold...
    if (part.startsWith("**") && part.endsWith("**")) {
      // ...render it as <strong> with the asterisks removed (slice(2, -2)).
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    // Everything else is plain text (a Fragment with a key).
    return <Fragment key={i}>{part}</Fragment>;
  });
}

// Prose: splits the text into paragraphs and renders each as <p>.
/** Minimal rendering for LLM prose: paragraph breaks + **bold** spans, no full markdown parser. */
export function Prose({ text, className }: { text: string; className?: string }) {
  // Split on one or more newlines, trim each paragraph and drop empty ones.
  const paragraphs = text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  // RENDER: a wrapper div (className passed by the caller) containing the paragraphs.
  return (
    <div className={className}>
      {/* One <p> per paragraph (`last:mb-0` removes the bottom margin on the last). */}
      {paragraphs.map((p, i) => (
        <p key={i} className="mb-3 last:mb-0">
          {/* Inline content with bold spans. */}
          {renderInline(p)}
        </p>
      ))}
    </div>
  );
}
