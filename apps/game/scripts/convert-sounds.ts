/**
 * Rebuilds the recorded sounds in src/audio/sounds/ from the original downloads, with ffmpeg.
 *
 *   bun scripts/convert-sounds.ts <folder>
 *
 * <folder> holds the downloads, unpacked:
 * - kenney_casino-audio.zip, "54 Casino sound effects" by Kenney (CC0):
 *   https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips
 *   (its Audio/ folder, as <folder>/Audio/card-slide-4.ogg and so on)
 * - 360703_eguobyte_large-crowd-medium-distance-stereo.wav by eguobyte (CC0), from Freesound:
 *   https://commons.wikimedia.org/wiki/File:360703_eguobyte_large-crowd-medium-distance-stereo.wav
 * - Drunk_german_neighbors_party_01.ogg by stephan (public domain), from PDSounds:
 *   https://commons.wikimedia.org/wiki/File:Drunk_german_neighbors_party_01.ogg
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

// The café: a full room murmuring, as a seamless loop (its last 3 seconds fade into its first 3,
// so the end of the file runs on into its start), with livelier voices and laughter on top.
// Those come from the neighbours' party, but only from the parts without their music: between
// 35 and 90 seconds a beat thumps through the wall, which would clash with the game's own music.
// The high-pass takes out what is left of that thump. Both parts are set to the same loudness,
// a little under the murmur, and fade in and out inside the loop so it still joins up.
const CROWD = "360703_eguobyte_large-crowd-medium-distance-stereo.wav";
const PARTY = "Drunk_german_neighbors_party_01.ogg";
ffmpeg([
  "-i",
  join(source, CROWD),
  "-i",
  join(source, PARTY),
  "-filter_complex",
  "[0]aresample=44100,asplit[c1][c2];" +
    "[c1]atrim=3,asetpts=N/SR/TB[body];[c2]atrim=0:3,asetpts=N/SR/TB[head];" +
    "[body][head]acrossfade=d=3:c1=tri:c2=tri[crowd];" +
    "[1]aresample=44100,highpass=f=250,asplit[p1][p2];" +
    "[p1]atrim=0:29,asetpts=N/SR/TB,volume=-8.5dB[early];" +
    "[p2]atrim=91.6:110.5,asetpts=N/SR/TB,volume=-3.3dB[late];" +
    "[early][late]acrossfade=d=2:c1=tri:c2=tri," +
    "afade=t=in:d=2,afade=t=out:st=42.9:d=3,adelay=2000:all=1[party];" +
    "[crowd][party]amix=inputs=2:duration=first:normalize=0," +
    "acompressor=threshold=-26dB:ratio=2:attack=20:release=300," +
    "alimiter=limit=0.6,lowpass=f=9000,loudnorm=I=-24:TP=-3",
  "-ar",
  "44100",
  "-b:a",
  "64k",
  join(out, "cafe.mp3"),
]);

console.log(`Sounds written to ${out}`);
