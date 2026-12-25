/**
 * Rebuilds public/og-image.jpg, the 1200 × 630 picture messengers and social sites show when
 * someone shares a link to the game. It is the café hero (scripts/og/hero.svg, the same art as
 * on the Lab site) hung on the wooden wall, with the tagline under it, in the game's own fonts.
 *
 *   bun scripts/og-image.ts
 *
 * Renders with headless Chrome (set CHROME to its path if it isn't in the usual place), then
 * ffmpeg makes it a JPEG: messengers skip preview images much over 300 kB.
 */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dir;
const out = join(here, "../public/og-image.jpg");

const chrome =
  process.env.CHROME ??
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find(existsSync);
if (!chrome) {
  console.error("Chrome not found: set CHROME to its path.");
  process.exit(1);
}

const font = (pkg: string, file: string) =>
  pathToFileURL(join(here, "../node_modules/@fontsource", pkg, "files", file))
    .href;

// Inline, not in an <img>, so the SVG's text picks up the fonts below. Animations off: every
// element then sits in its final pose.
const hero = readFileSync(join(here, "og/hero.svg"), "utf8").replace(
  "</style>",
  "* { animation: none !important; }</style>",
);

const html = `<!doctype html>
<html lang="nl-BE"><head><meta charset="utf-8"><style>
@font-face { font-family: Caprasimo; src: url(${font("caprasimo", "caprasimo-latin-400-normal.woff2")}); }
@font-face { font-family: Alegreya; font-weight: 400; src: url(${font("alegreya", "alegreya-latin-400-normal.woff2")}); }
@font-face { font-family: Alegreya; font-style: italic; src: url(${font("alegreya", "alegreya-latin-400-italic.woff2")}); }
@font-face { font-family: Alegreya; font-weight: 700; src: url(${font("alegreya", "alegreya-latin-700-normal.woff2")}); }
@font-face { font-family: "Reenie Beanie"; src: url(${font("reenie-beanie", "reenie-beanie-latin-400-normal.woff2")}); }
html, body { margin: 0; }
body {
  width: 1200px; height: 630px; overflow: hidden; position: relative;
  background:
    radial-gradient(ellipse at 50% 40%, transparent 55%, rgba(0,0,0,.5)),
    repeating-linear-gradient(90deg, transparent 0 108px, rgba(20,10,4,.5) 108px 110px),
    repeating-linear-gradient(90deg, rgba(255,220,180,.035) 0 3px, transparent 3px 17px),
    linear-gradient(#4a2f1f, #2e1c11);
}
.hero { position: absolute; left: 48px; top: 40px; width: 1104px; height: 386px;
  border-radius: 26px; overflow: hidden; box-shadow: 0 14px 30px rgba(0,0,0,.55), 0 0 0 6px #241509; }
.hero svg { display: block; width: 100%; height: 100%; }
.text { position: absolute; left: 0; right: 0; top: 452px; text-align: center; color: #f3e6cc; }
.tag { font-family: Caprasimo, serif; font-size: 52px; line-height: 1; letter-spacing: .5px;
  text-shadow: 0 2px 6px rgba(0,0,0,.5); }
.url { margin-top: 22px; font-family: Alegreya, serif; font-size: 30px; color: #d9b98a; letter-spacing: 1px; }
</style></head><body>
<div class="hero">${hero}</div>
<div class="text"><div class="tag">Speel gratis in je browser</div>
<div class="url">lutgarden.sennedewever.be</div></div>
</body></html>`;

const dir = mkdtempSync(join(tmpdir(), "lutgarden-og-"));
const page = join(dir, "og.html");
const png = join(dir, "og.png");
writeFileSync(page, html);

const run = Bun.spawnSync([
  chrome,
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1200,630",
  "--virtual-time-budget=2000",
  `--screenshot=${png}`,
  pathToFileURL(page).href,
]);
if (run.exitCode !== 0 || !existsSync(png)) {
  console.error(run.stderr.toString());
  process.exit(1);
}

const jpeg = Bun.spawnSync([
  "ffmpeg",
  "-v",
  "error",
  "-y",
  "-i",
  png,
  "-q:v",
  "3",
  out,
]);
if (jpeg.exitCode !== 0) {
  console.error(jpeg.stderr.toString());
  process.exit(1);
}
console.log(`Wrote ${out}`);
