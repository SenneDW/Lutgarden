import type { Pattern, Repl } from "@strudel/web";
import type { AudioGraph } from "./context";

/**
 * Background music: a quiet piano trio in the corner of a bar, playing a slow ballad with a soft
 * swing, written with Strudel (https://strudel.cc). Gentle chords with room between them, a soft
 * bass on one and three, brushes and a hi-hat, and only now and then the tune itself, quietly.
 * Strudel and the recordings load only once the music is switched on: the library from this
 * site, the recordings from GitHub.
 *
 * The piano (also the bass: its low notes, muffled and plucked short like an upright) is the
 * Salamander Grand Piano by Alexander Holm (CC BY 3.0); the hi-hat comes from the Versilian
 * Community Sample Library (CC0); the brushes are soft noise. See the README.
 */

const PIANO =
  "https://raw.githubusercontent.com/felixroos/dough-samples/main/piano.json";
const VCSL = "https://raw.githubusercontent.com/sgossner/VCSL/master/";
const HIHAT = "Idiophones/Struck%20Idiophones/Hi-Hat%20Cymbal/HiHat_";

/** Slow: 66 beats a minute, one bar of four beats per Strudel cycle. */
const CYCLES_PER_SECOND = 66 / 4 / 60;

/**
 * The tune, one bar per line: the chord in the right hand, the bass (on one and three, now and
 * then a note that leads into the next bar) and the melody, in eighth notes (`~` is a rest, `@3`
 * holds a note for three eighths).
 */
// biome-ignore format: one bar per line
const BARS: readonly [chord: string, bass: string, melody: string][] = [
  ["a3,c4,e4,g4", "f2 c2", "~@2 c5@2 a4@4"], // Fmaj9
  ["f3,a3,c4,e4", "d2 a1", "e5@4 d5@4"], // Dm9
  ["f3,a3,bb3,d4", "g2 d2", "~@2 bb4@2 a4@4"], // Gm9
  ["e3,a3,bb3,d4", "c2 [e2@3 g#1]", "g4@8"], // C13
  ["g3,b3,c4,e4", "a1 e2", "~@2 e5@2 c5@4"], // Am9
  ["f#3,a3,c4,e4", "d2 f#2", "a4@4 f#4@4"], // D9
  ["f3,a3,bb3,d4", "g2 d2", "~@2 g4 a4 bb4@4"], // Gm9
  ["e3,a3,bb3,d4", "c2 [g1@3 a1]", "a4@8"], // C13
  ["a3,c4,d4,f4", "bb1 f2", "~@2 d5@2 c5@4"], // Bbmaj9
  ["g3,c4,db4,f4", "bb1 db2", "db5@4 c5@4"], // Bbm6/9
  ["g3,b3,c4,e4", "a1 e2", "~@2 b4@2 c5@4"], // Am9
  ["f#3,a3,c4,eb4", "d2 [a1@3 f#2]", "eb5@4 c5@4"], // D7b9
  ["f3,a3,bb3,d4", "g2 d2", "~@2 bb4@2 a4@4"], // Gm9
  ["e3,a3,bb3,d4", "c2 [bb1@3 e2]", "g4@4 a4@4"], // C13
  ["e3,g3,a3,c4", "f2 c2", "~@2 a4@2 g4@4"], // Fmaj9
  ["f3,bb3,d4,g4", "c2 [g1@3 e2]", "~@8"], // C9sus4
];

/**
 * How the right hand places its chords, a different way each bar for eight bars: mostly one
 * chord, on one or just after two, sometimes a second one. Plenty of room in between.
 */
const COMPING =
  "<[x@8] [~@3 x@5] [x@4 x@4] [~@2 x@6] [x@8] [x@3 x@5] [~@3 x@5] [x@8]>";

/**
 * Four times through the sixteen bars, about four minutes: first just the trio, then the tune,
 * then twice more with the hi-hat keeping time.
 */
const WITH_TUNE = "<0!16 1!16 0!32>";
const WITH_RIDE = "<0!32 1!32>";

/** One bar per cycle, in order. */
const bars = (parts: string[]) => `<${parts.map((p) => `[${p}]`).join(" ")}>`;

function arrangement(lib: typeof import("@strudel/web")): Pattern {
  const { note, s, stack, rand } = lib;
  const chords = note(bars(BARS.map((b) => b[0])))
    .struct(COMPING)
    .velocity(rand.range(0.22, 0.32));
  const melody = note(bars(BARS.map((b) => b[2])))
    .mask(WITH_TUNE)
    .velocity(rand.range(0.26, 0.32));
  const keys = stack(chords, melody)
    .s("piano")
    .release(1.2)
    .lpf(2800)
    .pan(0.44);
  // The piano's low notes, muffled, with a soft start and a short decay: a plucked upright.
  const bass = note(bars(BARS.map((b) => b[1])))
    .s("piano")
    .velocity(rand.range(0.5, 0.56))
    .attack(0.012)
    .decay(1.3)
    .sustain(0.12)
    .release(0.3)
    .lpf(360)
    .lpenv(1.5)
    .lpdecay(0.15)
    .lpsustain(0);
  const trio = stack(keys, bass)
    .swingBy(1 / 3, 4)
    // A few milliseconds late now and then, as a person plays.
    .nudge(rand.range(0, 0.012))
    .room(0.32)
    .roomsize(2);
  // The foot on the hi-hat, on two and four.
  const foot = s("hihat").n("<0 1>").struct("~ x ~ x").gain(0.16).pan(0.62);
  // Later on, a stick on the closed hi-hat: the "ting, ting-a" that keeps a jazz ballad moving.
  const ride = s("tap")
    .n("<0 1>")
    .struct("x ~ x x x ~ x x")
    .gain("0.055 0 0.08 0.045 0.055 0 0.08 0.045")
    .swingBy(1 / 3, 4)
    .mask(WITH_RIDE)
    .lpf(5000)
    .pan(0.66);
  // Brushes on the snare: a slow sweep on every beat and a soft pat on two and four.
  const sweep = s("pink")
    .struct("x x x x")
    .attack(0.18)
    .decay(0.45)
    .sustain(0)
    .gain("0.01 0.012 0.01 0.012")
    .hpf(1800)
    .lpf(4500)
    .pan("0.36 0.54 0.36 0.54");
  const pat = s("pink")
    .struct("~ x ~ x")
    .attack(0.002)
    .decay(0.07)
    .sustain(0)
    .gain(0.022)
    .hpf(1400)
    .lpf(4500)
    .pan(0.46);
  const kit = stack(foot, ride, sweep, pat).room(0.12).roomsize(2);
  return stack(trio, kit);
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
          {
            hihat: [`${HIHAT}Close_rr1_Mid.wav`, `${HIHAT}Close_rr2_Mid.wav`],
            tap: [`${HIHAT}HitC_v1_rr1_Mid.wav`, `${HIHAT}HitC_v1_rr2_Mid.wav`],
          },
          VCSL,
        ),
      ]),
  });
  await lib.initAudio();
  const out = lib.getSuperdoughAudioController().output.destinationGain;
  out.disconnect();
  out.connect(g.music);
  // Strudel plays softly. With the softer touch above, this puts each chord about 3.5 dB under
  // the old piano, and the whole trio some 6 to 7 dB lower on average, as it plays fewer notes.
  out.gain.value = 1.15;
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
