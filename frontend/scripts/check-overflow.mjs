// =====================================================================================
// FILE: scripts/check-overflow.mjs  -  DEV/QA SCRIPT: fail if any route scrolls sideways at common
// widths (run with the app up: node scripts/check-overflow.mjs [baseUrl])
// =====================================================================================
// KEYWORDS: playwright-core (drives a real Chrome), responsive QA across viewport widths,
// document.scrollWidth vs clientWidth, offending-element detection via getBoundingClientRect,
// process exit code for CI use.
// CROSS-Q: WHY check scrollWidth > clientWidth?  A: that is exactly what produces a horizontal
// scrollbar. WHY leave scrollbars visible?  A: hiding them masks the 100vw-includes-scrollbar bug.
// NOTE: this is a developer tool, not part of the web app; the Chrome paths listed are Windows
// paths.
/** Fails if any route scrolls sideways at any common width.
 *
 * Horizontal overflow is the classic cost of full-bleed sections: escaping a padded
 * container with `w-screen` and a translate is the standard trick, and on a page that has a
 * vertical scrollbar `100vw` counts the scrollbar while the body does not — so the layout
 * is a scrollbar-width too wide and the whole page drifts. It is invisible on a trackpad
 * and immediately obvious on a phone, which is a bad combination to ship on.
 */

// node:fs existsSync + playwright-core's chromium launcher.
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

// Look for an installed Chrome/Edge (the first path that exists); playwright-core drives it, so no
// browser is downloaded.
const CHROME = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => existsSync(p));

// Base URL (CLI arg or localhost:3000), the routes to test and the viewport widths (phone to full
// HD).
const BASE = process.argv[2] ?? "http://localhost:3000";
const ROUTES = ["/", "/run", "/orchestrator", "/activity", "/agents", "/auto-remediate"];
const WIDTHS = [390, 768, 1024, 1440, 1920];

// Start a headless Chrome with software WebGL.
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio"],
});

// Count of failing route/width combinations.
let failures = 0;

// For each width: a new page with that viewport (scrollbars deliberately visible).
for (const width of WIDTHS) {
  // Scrollbars deliberately left visible: hiding them is what masks this class of bug.
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  // For each route: load it and let animations/layout settle.
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForTimeout(1400);

    // Inside the page: if the document is wider than the viewport, list up to 4 elements sticking
    // out beyond the right or left edge.
    const { scrollW, clientW, culprits } = await page.evaluate(() => {
      const doc = document.documentElement;
      const over = [];
      if (doc.scrollWidth > doc.clientWidth) {
        for (const el of document.querySelectorAll("body *")) {
          const r = el.getBoundingClientRect();
          if (r.right > doc.clientWidth + 1 || r.left < -1) {
            over.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`);
            if (over.length >= 4) break;
          }
        }
      }
      return { scrollW: doc.scrollWidth, clientW: doc.clientWidth, culprits: over };
    });

    // FAIL when scrollWidth exceeds clientWidth.
    const bad = scrollW > clientW;
    if (bad) failures++;
    // Print a one-line result per route/width.
    console.log(`${bad ? "FAIL" : "ok  "}  ${String(width).padStart(4)}px  ${route.padEnd(16)} ${scrollW}/${clientW}`);
    for (const c of culprits) console.log(`         ^ ${c}`);
  }
  await page.close();
}

// Close the browser and exit non-zero when anything overflowed (so CI can fail).
await browser.close();
console.log(failures ? `\n${failures} overflowing combination(s)` : "\nno horizontal overflow anywhere");
process.exit(failures ? 1 : 0);
