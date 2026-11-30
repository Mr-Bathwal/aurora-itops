// =====================================================================================
// FILE: scripts/extract-posters.mjs  -  ONE-OFF ASSET SCRIPT: pull one still JPEG frame from each
// stock video clip, to use as the backdrop of the agent cards (public/media/images/cards/*.jpg)
// =====================================================================================
// USAGE: node scripts/extract-posters.mjs [--origin http://localhost:3000]
// KEYWORDS: no ffmpeg -> use the browser instead: create a <video>, seek it, draw the frame onto a
// <canvas>, read it back with toDataURL('image/jpeg'); load over http (not file://) so the canvas
// isn't tainted (SecurityError); 'cover' scaling; clamp the seek time.
// CROSS-Q: WHY a still instead of a <video> on the page?  A: three autoplaying videos for blurred
// backdrops is a lot of decode work for what is effectively an image. WHY http and not file://?  A:
// file:// documents and videos are opaque origins to each other, which taints the canvas.
/** Pulls a single still frame out of each stock clip, for use as a card backdrop.
 *
 * The sentinel cards are glass, and glass needs something behind it — the reference shows
 * dark data-centre imagery sitting under each card's frosting. The clips for that already
 * live in `public/media/video/library`, but mounting three <video> elements on the landing
 * page to show three essentially-static blurred backdrops is a lot of decode work for an
 * image. One frame each is the same picture at a fraction of the cost.
 *
 * There is no ffmpeg on this machine, so the extraction runs through the browser that is
 * already here: seek a <video>, draw it to a canvas, read the JPEG back out. The frames are
 * pulled over http from the dev server rather than file:// on purpose — a file:// document
 * and a file:// video are opaque origins to each other, which taints the canvas and makes
 * toDataURL throw SecurityError.
 *
 *   node scripts/extract-posters.mjs [--origin http://localhost:3000]
 */

// Node fs/path helpers and playwright-core.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

// Candidate browser paths (Windows, Linux, macOS).
const CHROME_CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

// WANTED: which clip, output name and timestamp (seconds) to grab; mid-clip because many clips open
// on a fade from black.
/** clip -> output name, and the timestamp that has the best frame in it. Mid-clip rather
 * than t=0: these clips open on a fade from black often enough that frame zero is just a
 * dark rectangle. */
const WANTED = [
  { clip: "server-cables-blue.mp4", out: "health", at: 3.2 },
  { clip: "cpu-rack-blue.mp4", out: "log", at: 2.6 },
  { clip: "drive-bay-hands.mp4", out: "backup", at: 2.0 },
];

// Output size 900 x 620.
const WIDTH = 900;
const HEIGHT = 620;

// arg(name, fallback): read an optional --flag value.
function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}

// Dev-server origin (clips are fetched over http) and the output folder.
const origin = arg("origin", "http://localhost:3000");
const outDir = resolve(process.cwd(), "public/media/images/cards");

// First existing browser; stop with a helpful error if none.
const exe = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!exe) {
  console.error("No Chrome or Edge found. Looked in:\n  " + CHROME_CANDIDATES.join("\n  "));
  process.exit(1);
}

// Create the output folder.
mkdirSync(outDir, { recursive: true });

// Launch Chrome allowing video autoplay.
const browser = await chromium.launch({
  executablePath: exe,
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
// Open the site once so we have a page from the same origin.
await page.goto(`${origin}/`, { waitUntil: "domcontentloaded", timeout: 90_000 });

// For each wanted clip...
for (const { clip, out, at } of WANTED) {
  // Run in the page: create a video element, wait for its metadata, seek, draw to a canvas, return
  // a JPEG data URL.
  const dataUrl = await page.evaluate(
    async ({ src, at, w, h }) => {
      const v = document.createElement("video");
      v.src = src;
      v.muted = true;
      v.crossOrigin = "anonymous";
      v.preload = "auto";

      // Wait until metadata is loaded (reject on error).
      await new Promise((ok, fail) => {
        v.onloadedmetadata = ok;
        v.onerror = () => fail(new Error(`cannot load ${src}`));
      });

      // Clamp the timestamp so a short clip doesn't seek past its end.
      // Clamp: a clip shorter than the requested timestamp would otherwise seek to the end
      // and sit on whatever the last frame happens to be.
      v.currentTime = Math.min(at, Math.max(0, v.duration - 0.1));
      // Wait for the seek to finish.
      await new Promise((ok) => (v.onseeked = ok));

      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");

      // 'Cover' scaling: scale up to fill the canvas and centre (the clips are 16:9, the cards
      // aren't).
      // Cover, not stretch — these clips are 16:9 and the cards are not.
      const scale = Math.max(w / v.videoWidth, h / v.videoHeight);
      const dw = v.videoWidth * scale;
      const dh = v.videoHeight * scale;
      ctx.drawImage(v, (w - dw) / 2, (h - dh) / 2, dw, dh);

      // Encode as JPEG, quality 0.74.
      return c.toDataURL("image/jpeg", 0.74);
    },
    { src: `${origin}/media/video/library/${clip}`, at, w: WIDTH, h: HEIGHT }
  );

  // Decode the base64 part to bytes and write the file.
  const bytes = Buffer.from(dataUrl.split(",")[1], "base64");
  const file = resolve(outDir, `${out}.jpg`);
  writeFileSync(file, bytes);
  console.log(`  ${clip} @${at}s -> ${out}.jpg  (${(bytes.length / 1024).toFixed(0)} KB)`);
}

// Close the browser and print a summary.
await browser.close();
console.log(`\n${WANTED.length} posters -> ${outDir}`);
