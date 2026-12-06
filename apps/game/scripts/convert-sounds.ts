/**
 * Rebuilds the recorded sounds in src/audio/sounds/ from the original downloads, with ffmpeg.
 *
 *   bun scripts/convert-sounds.ts <folder>
 *
 * <folder> holds the download, unpacked:
 * - kenney_casino-audio.zip, "54 Casino sound effects" by Kenney (CC0):
 *   https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips
 *   (its Audio/ folder, as <folder>/Audio/card-slide-4.ogg and so on)
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const [source] = process.argv.slice(2);
if (!source) {
  console.error(
    "Usage: bun scripts/convert-sounds.ts <folder with the downloads>",
  );
  process.exit(1);
}
const out = join(import.meta.dir, "../src/audio/sounds");
mkdirSync(join(out, "cards"), { recursive: true });

function ffmpeg(args: string[]) {
  const run = Bun.spawnSync(["ffmpeg", "-v", "error", "-y", ...args]);
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
}

// Silence off both ends, a short fade so nothing clicks, then mono MP3: each file is a few kB.
const trim =
  "silenceremove=start_periods=1:start_threshold=-50dB,areverse," +
  "silenceremove=start_periods=1:start_threshold=-55dB,areverse," +
  "afade=t=in:d=0.004";

/** A card sliding over the felt into place, and the lighter flick of a card picked up. */
const CARDS = {
  "land-1": "card-slide-4",
  "land-2": "card-slide-5",
  "land-3": "card-slide-6",
  "land-4": "card-place-1",
  "land-5": "card-place-2",
  "flick-1": "card-slide-1",
  "flick-2": "card-slide-2",
};
for (const [name, file] of Object.entries(CARDS)) {
  ffmpeg([
    "-i",
    join(source, "Audio", `${file}.ogg`),
    "-af",
    trim,
    "-ac",
    "1",
    "-b:a",
    "96k",
    join(out, "cards", `${name}.mp3`),
  ]);
}

// The first three riffles of the shuffle: about 1.3 seconds, ending in a fade.
ffmpeg([
  "-i",
  join(source, "Audio", "card-shuffle.ogg"),
  "-af",
  "atrim=0.05:1.3,asetpts=N/SR/TB,afade=t=out:st=1.15:d=0.1",
  "-ac",
  "1",
  "-b:a",
  "96k",
  join(out, "cards", "shuffle.mp3"),
]);

console.log(`Sounds written to ${out}`);
