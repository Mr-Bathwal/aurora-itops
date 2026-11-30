// =====================================================================================
// FILE: scripts/hover-shot.mjs  -  DEV SCRIPT: hover an element and screenshot the result (so
// hover-only states can be reviewed)
// =====================================================================================
// USAGE: node scripts/hover-shot.mjs <url> <selector> <out.png> [--w 1440]
// KEYWORDS: playwright-core, locator.hover(), page.screenshot with a clip rectangle, hiding the
// Next dev overlay, waiting for fonts.
/** Hovers an element and screenshots the result, so hover-only states (which the plain
 * product shot can never show) can be reviewed the same way as everything else.
 *
 *   node scripts/hover-shot.mjs <url> <selector> <out.png> [--w 1440]
 */

import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright-core";

// Look for an installed Chrome/Edge (the first path that exists); playwright-core drives it, so no
// browser is downloaded.
const CHROME = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => existsSync(p));

// CLI args: page URL, CSS selector to hover, output file and optional viewport width.
const argv = process.argv.slice(2);
const url = argv[0];
const selector = argv[1];
const out = resolve(argv[2]);
const wIdx = argv.indexOf("--w");
const W = wIdx === -1 ? 1440 : Number(argv[wIdx + 1]);

// Headless Chrome (software WebGL, hidden scrollbars).
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--hide-scrollbars", "--mute-audio"],
});
// 1000px-tall viewport at scale 1.
const page = await browser.newPage({ viewport: { width: W, height: 1000 }, deviceScaleFactor: 1 });
// Load options: wait for DOMContentLoaded (not networkidle - the dev server keeps a websocket
// open).
const LOAD = { waitUntil: "domcontentloaded", timeout: 90_000 };
// Load twice: the first request makes the dev server compile the route.
await page.goto(url, LOAD);
await page.waitForTimeout(1000);
await page.goto(url, LOAD);
// Hide Next's dev overlay/toast so it doesn't appear in the picture.
await page.addStyleTag({ content: "nextjs-portal,[data-nextjs-toast]{display:none!important}" });
// Wait until web fonts are loaded.
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1800);

// Find the first match, scroll it into view and hover it.
const el = page.locator(selector).first();
await el.scrollIntoViewIfNeeded();
await page.waitForTimeout(400);
await el.hover();
// Give the hover animation and shadows time to settle.
await page.waitForTimeout(900); // let the flow animation + shadows settle

// Prefer to frame just the orchestration scene instead of the whole page.
// Frame the scene, not the whole page.
const scene = page.locator(".orchestration-scene").first();
const box = (await scene.count()) ? await scene.boundingBox() : null;

// Create the output folder if needed and take the screenshot (clipped to the scene's box when
// found).
mkdirSync(dirname(out), { recursive: true });
if (box) {
  await page.screenshot({ path: out, clip: { x: box.x, y: Math.max(0, box.y), width: box.width, height: box.height } });
} else {
  await page.screenshot({ path: out });
}
console.log(`hovered ${selector} -> ${out}`);
await browser.close();
