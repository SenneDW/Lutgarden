import { type AudioGraph, getAudio } from "./context";
import { type CardSound, pickRecording, type Recording } from "./recordings";
import { useSound } from "./settings";

/** The graph, when effects may play right now. */
function ready(): AudioGraph | null {
  const graph = getAudio();
  if (!graph || graph.ctx.state !== "running") return null;
  return useSound.getState().effects ? graph : null;
}

const vary = (amount: number) => 1 + (Math.random() * 2 - 1) * amount;

interface Burst {
  type: BiquadFilterType;
  freq: number;
  q: number;
  attack: number;
  decay: number;
  gain: number;
  out?: AudioNode;
}

/** A slice of soft noise through a filter and an envelope: the wood of a knock, the tick of glass. */
function noiseBurst(g: AudioGraph, when: number, b: Burst) {
  const { ctx } = g;
  const source = ctx.createBufferSource();
  source.buffer = g.soft;
  const filter = ctx.createBiquadFilter();
  filter.type = b.type;
  filter.Q.value = b.q;
  filter.frequency.value = b.freq;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(b.gain, when + b.attack);
  env.gain.exponentialRampToValueAtTime(0.0001, when + b.attack + b.decay);
  source
    .connect(filter)
    .connect(env)
    .connect(b.out ?? g.effects);
  source.start(when, Math.random() * 1.5, b.attack + b.decay + 0.05);
}

interface Tone {
  freq: number;
  freqEnd?: number;
  attack: number;
  decay: number;
  gain: number;
  out?: AudioNode;
}

/** A short tone that dies away: the body of a knock, a ring of a glass. */
function tone(g: AudioGraph, when: number, t: Tone) {
  const { ctx } = g;
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(t.freq, when);
  if (t.freqEnd) {
    osc.frequency.exponentialRampToValueAtTime(
      t.freqEnd,
      when + t.attack + t.decay,
    );
  }
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(t.gain, when + t.attack);
  env.gain.exponentialRampToValueAtTime(0.0001, when + t.attack + t.decay);
  osc.connect(env).connect(t.out ?? g.effects);
  osc.start(when);
  osc.stop(when + t.attack + t.decay + 0.05);
}

/**
 * Plays a recording so that its loudest moment falls at `hitAt` (or simply starts at `hitAt`
 * with `fromStart`). A slightly different speed each time keeps repeats from sounding alike.
 */
function playRecording(
  g: AudioGraph,
  kind: CardSound,
  hitAt: number,
  gain: number,
  fromStart = false,
) {
  const recording: Recording | null = pickRecording(kind);
  if (!recording) return;
  const { ctx } = g;
  const rate = vary(0.05);
  const source = ctx.createBufferSource();
  source.buffer = recording.buffer;
  source.playbackRate.value = rate;
  const level = ctx.createGain();
  level.gain.value = gain;
  source.connect(level).connect(g.effects);
  const lead = fromStart ? 0 : recording.hit / rate;
  source.start(Math.max(ctx.currentTime, hitAt - lead));
}

/** Choosing a hand card: the light flick of a card lifted from the others. */
function pick(g: AudioGraph, when: number) {
  playRecording(g, "flick", when, 0.2 * vary(0.15), true);
}

/** How long the shuffle takes, so it can end just as the dealing starts. */
export const SHUFFLE_MS = 1250;

/** Three riffles of the deck. */
function shuffle(g: AudioGraph, when: number) {
  playRecording(g, "shuffle", when, 0.35, true);
}

/** Knocking twice on the wooden table with a knuckle: "I can't open", "I pass". */
function knock(g: AudioGraph, when: number) {
  for (const at of [0, 0.18]) {
    tone(g, when + at, {
      freq: 190 * vary(0.05),
      freqEnd: 115,
      attack: 0.004,
      decay: 0.1,
      gain: 0.28,
    });
    tone(g, when + at, {
      freq: 470 * vary(0.05),
      attack: 0.003,
      decay: 0.04,
      gain: 0.06,
    });
    noiseBurst(g, when + at, {
      type: "lowpass",
      freq: 500,
      q: 0.5,
      attack: 0.003,
      decay: 0.04,
      gain: 0.18,
    });
  }
}

/** One glass touching another. */
function clinkAt(g: AudioGraph, when: number, level: number, out: AudioNode) {
  const ratios = [1, 1.58, 2.21, 2.9];
  const gains = [0.14, 0.06, 0.03, 0.015];
  const decays = [1, 0.7, 0.45, 0.3];
  for (const [strike, base] of [
    [0, 1750 * vary(0.06)],
    [0.07, 1860 * vary(0.06)],
  ] as const) {
    ratios.forEach((ratio, i) => {
      tone(g, when + strike, {
        freq: base * ratio,
        attack: 0.001,
        decay: decays[i] ?? 0.3,
        gain: (gains[i] ?? 0.03) * level,
        out,
      });
    });
    noiseBurst(g, when + strike, {
      type: "bandpass",
      freq: 3500,
      q: 1,
      attack: 0.002,
      decay: 0.012,
      gain: 0.05 * level,
      out,
    });
  }
}

/** Two glasses raised after a round: santé. */
function clink(g: AudioGraph, when: number) {
  clinkAt(g, when, 1, g.effects);
  clinkAt(g, when, 0.6, g.room);
}

/** One blow of a wooden hammer on its block: a dry crack on top of a short, deep thump. */
function hammerBlow(g: AudioGraph, when: number, level: number) {
  tone(g, when, {
    freq: 150 * vary(0.04),
    freqEnd: 70,
    attack: 0.002,
    decay: 0.16,
    gain: 0.42 * level,
  });
  tone(g, when, {
    freq: 640 * vary(0.04),
    freqEnd: 420,
    attack: 0.001,
    decay: 0.055,
    gain: 0.12 * level,
  });
  noiseBurst(g, when, {
    type: "bandpass",
    freq: 1500,
    q: 0.7,
    attack: 0.001,
    decay: 0.03,
    gain: 0.4 * level,
  });
  // The crack in the room: an auction is held out loud.
  noiseBurst(g, when, {
    type: "lowpass",
    freq: 900,
    q: 0.5,
    attack: 0.002,
    decay: 0.05,
    gain: 0.25 * level,
    out: g.room,
  });
}

/** Sold! The auctioneer's hammer comes down, and bounces once. */
function hammer(g: AudioGraph, when: number) {
  hammerBlow(g, when, 1);
  hammerBlow(g, when + 0.13, 0.28);
}

/** One coin on another: a few high notes that don't quite fit together, soon gone. */
function coin(g: AudioGraph, when: number, level: number) {
  const base = 2900 * vary(0.16);
  for (const [ratio, gain, decay] of [
    [1, 0.085, 0.16],
    [1.51, 0.06, 0.11],
    [2.13, 0.03, 0.07],
  ] as const) {
    tone(g, when, {
      freq: base * ratio,
      attack: 0.001,
      decay: decay * vary(0.2),
      gain: gain * level,
    });
  }
  noiseBurst(g, when, {
    type: "highpass",
    freq: 4000,
    q: 0.7,
    attack: 0.001,
    decay: 0.012,
    gain: 0.05 * level,
  });
}

/** A handful of coins counted out on the table. */
function coins(g: AudioGraph, when: number) {
  let at = when;
  for (let i = 0; i < 6; i++) {
    coin(g, at, (1 - i * 0.09) * vary(0.2));
    at += 0.055 + Math.random() * 0.05;
  }
}

const EFFECTS = { pick, shuffle, knock, clink, hammer, coins };
export type Effect = keyof typeof EFFECTS;

/** Plays a sound once, after `delayMs`. Does nothing while effects are off or muted. */
export function playEffect(effect: Effect, delayMs = 0) {
  const g = ready();
  if (g) EFFECTS[effect](g, g.ctx.currentTime + delayMs / 1000);
}

// Card landings this close together play once: a deck gathered in one go should sound like
// cards sliding together, not like 52 cards hitting the table at the same instant.
const CARD_GAP = 0.05;
const cardSlots = new Set<number>();

/** A card flying from one spot to another lands on the felt after `delayMs + durationMs`. */
export function playCardMove(delayMs: number, durationMs: number) {
  const g = ready();
  if (!g) return;
  const now = g.ctx.currentTime;
  const landing = now + (delayMs + durationMs) / 1000;
  const slot = Math.round(landing / CARD_GAP);
  for (const s of cardSlots) if (s * CARD_GAP < now) cardSlots.delete(s);
  if (cardSlots.has(slot)) return;
  cardSlots.add(slot);
  playRecording(g, "land", landing, 0.3 * vary(0.2));
}
