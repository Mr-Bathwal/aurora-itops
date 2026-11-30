// FILE: src/lib/utils.ts - the standard shadcn/ui helper `cn()`. KEYWORDS: clsx (conditional class
// names), tailwind-merge (resolve conflicting Tailwind utilities).
// clsx: builds a class string from strings / arrays / {class: boolean} objects, dropping falsy
// values.
import { clsx, type ClassValue } from "clsx"
// tailwind-merge: when two Tailwind classes conflict (e.g. 'px-2' and 'px-4'), keeps the LAST one
// so overrides from props win.
import { twMerge } from "tailwind-merge"

// cn('p-2', cond && 'bg-red-500', className) -> a clean, de-duplicated class string. WHY wrap both
// (cross-Q): clsx alone would leave 'px-2 px-4' and the CSS cascade order, not your intent, would
// decide the result.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
