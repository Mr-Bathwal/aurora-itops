// FILE: eslint.config.mjs - ESLint 'flat config' (the new array-based format). It extends Next.js's
// recommended rule sets and ignores build output.
// CROSS-Q (brief): WHY core-web-vitals + typescript presets?  A: they enable the React/Next rules
// (hooks rules, no-img-element, a11y basics) plus TypeScript-aware rules with no hand-tuning. WHY
// flat config?  A: it is ESLint's current format (a plain exported array, no cascading .eslintrc
// files).
// defineConfig builds the config array; globalIgnores lists folders ESLint must skip.
import { defineConfig, globalIgnores } from "eslint/config";
// Next's core-web-vitals preset (React, hooks, Next-specific rules).
import nextVitals from "eslint-config-next/core-web-vitals";
// Next's TypeScript preset.
import nextTs from "eslint-config-next/typescript";

// The exported config is an array of preset objects, applied in order.
const eslintConfig = defineConfig([
  // Spread the two presets first...
  ...nextVitals,
  ...nextTs,
  // ...then add the ignore list.
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Folders never linted: Next's build output, static export and generated type file.
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
// ESLint reads the default export.
]);

export default eslintConfig;
