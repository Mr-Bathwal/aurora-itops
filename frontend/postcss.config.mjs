// FILE: postcss.config.mjs - PostCSS configuration: registers the Tailwind CSS v4 PostCSS plugin so
// Tailwind utility classes (and the @theme tokens in globals.css) are compiled into CSS at build
// time.
// CROSS-Q (brief): WHY a PostCSS plugin?  A: Tailwind v4 ships as @tailwindcss/postcss; Next runs
// PostCSS over every imported stylesheet automatically.
// config: the plugin map PostCSS reads.
const config = {
  plugins: {
    // '@tailwindcss/postcss': Tailwind v4's plugin (no tailwind.config.js needed; configuration
    // lives in CSS).
    "@tailwindcss/postcss": {},
  },
};

export default config;
// Export for the build tool.
