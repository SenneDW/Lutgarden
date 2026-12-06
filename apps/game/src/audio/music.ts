import type { Pattern, Repl } from "@strudel/web";
import type { AudioGraph } from "./context";

/**
 * Background music: a slow, swinging jazz ballad on a piano with soft brushes and a hi-hat,
 * written with Strudel (https://strudel.cc). Strudel and the recordings load only once the
 * music is switched on: the library from this site, the recordings from GitHub.
 *
 * The piano is the Salamander Grand Piano by Alexander Holm (CC BY 3.0), the hi-hat comes
 * from the Versilian Community Sample Library (CC0). See the README.
 */

const PIANO =
  "https://raw.githubusercontent.com/felixroos/dough-samples/main/piano.json";
const VCSL = "https://raw.githubusercontent.com/sgossner/VCSL/master/";
const HIHAT = "Idiophones/Struck%20Idiophones/Hi-Hat%20Cymbal/HiHat_Close";

/** Slow: 70 beats a minute, one bar of four beats per Strudel cycle. */
const CYCLES_PER_SECOND = 70 / 4 / 60;

/**
 * The tune, one bar per line: the chord in the right hand, the bass on beats one and three,
 * and the melody in eighth notes (`~` is a rest, `@3` holds a note for three eighths).
 * It plays the melody once, then sixteen bars of just the chords, and starts again.
 */
// biome-ignore format: one bar per line
const BARS: readonly [chord: string, bass: string, melody: string][] = [
  ["a3,c4,e4,g4", "f2 c2", "~@2 a4 c5 e5@4"], // Fmaj9
  ["f3,a3,c4,e4", "d2 a1", "d5@2 c5 a4@5"], // Dm9
  ["f3,a3,bb3,d4", "g2 d2", "~@2 bb4 d5 f5@3 e5"], // Gm9
  ["e3,a3,bb3,d4", "c2 e2", "d5@3 a4@5"], // C13
  ["g3,b3,c4,e4", "a1 e2", "~@2 e5 g5 e5@2 c5 b4"], // Am9
  ["f#3,a3,c4,e4", "d2 f#2", "a4@3 f#4@5"], // D9
  ["f3,a3,bb3,d4", "g2 d2", "~@2 g4 a4 bb4 d5@3"], // Gm9
  ["e3,a3,bb3,d4", "c2 e2", "e5@2 d5 c5 a4@4"], // C13
  ["a3,c4,d4,f4", "bb1 f2", "~@2 f5 e5 d5@2 c5 a4"], // Bbmaj9
  ["g3,c4,db4,f4", "bb1 db2", "db5@3 c5@5"], // Bbm6/9
  ["g3,b3,c4,e4", "a1 e2", "~@2 c5 e5 g5@3 e5"], // Am9
  ["f#3,a3,c4,eb4", "d2 a1", "f#5@2 eb5 c5 a4@4"], // D7b9
  ["f3,a3,bb3,d4", "g2 d2", "bb4@2 a4 g4 f4@2 g4 a4"], // Gm9
  ["e3,a3,bb3,d4", "c2 e2", "bb4@3 a4@5"], // C13
  ["e3,g3,a3,c4", "f2 a2", "~@2 c5 e5 g5@2 e5 c5"], // Fmaj9
  ["f3,bb3,d4,g4", "c2 g2", "~@4 g4@2 a4 c5"], // C9sus4
];

/** One bar per cycle, in order. */
const bars = (parts: string[]) => `<${parts.map((p) => `[${p}]`).join(" ")}>`;

function arrangement(lib: typeof import("@strudel/web")): Pattern {
  const { note, s, stack, rand } = lib;
  const chords = note(bars(BARS.map((b) => b[0])))
    // On one and the "and" of two; next bar on one, three and the "and" of four.
    .struct("<[x@3 x@5] [x@4 x@3 x]>")
    .velocity(rand.range(0.3, 0.42));
  const bass = note(bars(BARS.map((b) => b[1]))).velocity(
    rand.range(0.42, 0.5),
  );
  const melody = note(bars(BARS.map((b) => b[2])))
    .mask("<1!16 0!16>")
    .velocity(rand.range(0.4, 0.5));
  const piano = stack(chords, bass, melody)
    .s("piano")
    .swingBy(1 / 3, 4)
    .release(0.7)
    .lpf(3800)
    .room(0.3)
    .roomsize(2);
  const hihat = s("hihat").n("<0 1>").struct("~ x ~ x").gain(0.22).pan(0.62);
  const brush = s("pink")
    .struct("x*8")
    .swingBy(1 / 3, 4)
    .gain("[0.025 0.015 0.04 0.015]*2")
    .attack(0.012)
    .decay(0.08)
    .sustain(0)
    .hpf(2800)
    .lpf(6500)
    .pan(0.4);
  return stack(piano, hihat, brush);
}

interface Player {
  repl: Repl;
  tune: Pattern;
}

let player: Promise<Player> | null = null;

/** Loads Strudel once and plays it through the music bus of the game's own audio graph. */
async function load(g: AudioGraph): Promise<Player> {
  const lib = await import("@strudel/web");
  const repl = await lib.initStrudel({
    audioContext: g.ctx,
    prebake: () =>
      Promise.all([
        lib.samples(PIANO),
        lib.samples(
          { hihat: [`${HIHAT}_rr1_Mid.wav`, `${HIHAT}_rr2_Mid.wav`] },
          VCSL,
        ),
      ]),
  });
  await lib.initAudio();
  const out = lib.getSuperdoughAudioController().output.destinationGain;
  out.disconnect();
  out.connect(g.music);
  // Strudel plays softly; this puts the piano a little under the old music.
  out.gain.value = 1.3;
  repl.setCps(CYCLES_PER_SECOND);
  return { repl, tune: arrangement(lib) };
}

/** Starts the music on the music bus. Returns a function that stops it. */
export function startMusic(g: AudioGraph): () => void {
  let stopped = false;
  player ??= load(g);
  player
    .then(({ repl, tune }) => {
      if (!stopped) void repl.setPattern(tune, true);
    })
    .catch((error: unknown) => {
      // Offline, or the recordings can't be reached: the game goes on without music.
      console.warn("Lutgarden: the music could not start", error);
      player = null;
    });
  return () => {
    stopped = true;
    void player?.then(({ repl }) => repl.stop());
  };
}
