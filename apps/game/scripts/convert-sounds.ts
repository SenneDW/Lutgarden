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
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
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

// The café: a nearly empty bar. A few people talk at a table or two, with quiet pauses between
// them, over the faint hum of the room. The voices are three short stretches of the neighbours'
// party where only a couple of people talk at once (0-9 s, 91-100 s and 100-106 s): not the
// busy middle, where their music thumps through the wall, nor the end, where it starts again.
// A steep high-pass takes out the drone of that music under the voices. The room is the large
// crowd, so muffled and so soft that it is no longer a crowd: a low hum that only fills the pauses.
// It loops seamlessly (its last 3 seconds fade into its first 3, so the end of the file runs on
// into its start), and the voices fade in and out inside the loop, so the whole file joins up.
const CROWD = "360703_eguobyte_large-crowd-medium-distance-stereo.wav";
const PARTY = "Drunk_german_neighbors_party_01.ogg";
/** Seconds: the loop's length. */
const LOOP = 40;
/** Where the room sits under the voices, in dB. */
const ROOM = -15;
/** Integrated loudness of the finished loop (EBU R128): the talking, not the pauses. */
const CAFE_LOUDNESS = -26;
const VOICES: {
  from: number;
  to: number;
  /** Level against the others, in dB: the second table is a little further away. */
  gain: number;
  fadeIn: number;
  fadeOut: number;
  /** Where it starts in the loop, in seconds. */
  at: number;
}[] = [
  { from: 0, to: 9.25, gain: 0, fadeIn: 1, fadeOut: 1.5, at: 1 },
  { from: 91.4, to: 100.4, gain: -1.6, fadeIn: 0.5, fadeOut: 1.5, at: 13 },
  { from: 100.4, to: 106.2, gain: 1.5, fadeIn: 1.5, fadeOut: 1.5, at: 26.5 },
];
const mono = "aresample=44100,pan=mono|c0=0.5*c0+0.5*c1";
const voices = VOICES.map(
  (v, i) =>
    `[p${i}]atrim=${v.from}:${v.to},asetpts=N/SR/TB,volume=${v.gain}dB,` +
    `afade=t=in:d=${v.fadeIn},` +
    `afade=t=out:st=${(v.to - v.from - v.fadeOut).toFixed(2)}:d=${v.fadeOut},` +
    `adelay=${Math.round(v.at * 1000)}[v${i}]`,
);
const mixed = join(tmpdir(), "lutgarden-cafe.wav");
ffmpeg([
  "-i",
  join(source, CROWD),
  "-i",
  join(source, PARTY),
  "-filter_complex",
  `[0]${mono},highpass=f=150,lowpass=f=700,lowpass=f=700,asplit[c1][c2];` +
    `[c1]atrim=3:${LOOP + 3},asetpts=N/SR/TB[body];` +
    "[c2]atrim=0:3,asetpts=N/SR/TB[head];" +
    `[body][head]acrossfade=d=3:c1=qsin:c2=qsin,volume=${ROOM}dB[room];` +
    `[1]${mono},highpass=f=320,highpass=f=320,lowpass=f=5000,` +
    `asplit=${VOICES.length}${VOICES.map((_, i) => `[p${i}]`).join("")};` +
    `${voices.join(";")};` +
    `[room]${VOICES.map((_, i) => `[v${i}]`).join("")}` +
    `amix=inputs=${VOICES.length + 1}:duration=first:normalize=0`,
  "-c:a",
  "pcm_f32le",
  mixed,
]);
// Set it to its loudness with plain gain, not loudnorm's compression, so the pauses stay quiet.
const measured = Bun.spawnSync([
  "ffmpeg",
  "-hide_banner",
  "-nostats",
  "-i",
  mixed,
  "-af",
  "ebur128",
  "-f",
  "null",
  "-",
]).stderr.toString();
const integrated = [...measured.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)?.[1];
if (!integrated) throw new Error(`Could not measure the café:\n${measured}`);
ffmpeg([
  "-i",
  mixed,
  "-af",
  `volume=${(CAFE_LOUDNESS - Number(integrated)).toFixed(1)}dB`,
  "-ac",
  "1",
  "-ar",
  "44100",
  "-b:a",
  "48k",
  join(out, "cafe.mp3"),
]);
rmSync(mixed);

console.log(`Sounds written to ${out}`);
