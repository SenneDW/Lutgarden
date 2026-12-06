/**
 * The Web Audio graph that every sound goes through: recordings (cards, café), Strudel's
 * music and a few synthesised sounds (a knock, glasses). Browsers only allow sound after the player clicks or presses a key, so the graph is made on
 * the first such gesture (see `unlockAudio`).
 *
 *   music ──────────────┐
 *   ambience ───────────┼─→ master → limiter → speakers
 *   effects → warmth ───┘       ↑
 *   room (send) → reverb
 */
export interface AudioGraph {
  ctx: AudioContext;
  music: GainNode;
  ambience: GainNode;
  effects: GainNode;
  /** Send to a small room's reverb, so the sounds share one café. */
  room: GainNode;
  /** Two seconds of pink noise: softer than white noise, for the wood of a knock. */
  soft: AudioBuffer;
}

let graph: AudioGraph | null = null;

/** The audio graph, or null until the player has clicked or pressed a key. */
export function getAudio(): AudioGraph | null {
  return graph;
}

/** Pink noise (Paul Kellet's filter on white noise), scaled to a peak of 1. */
function makeSoftNoise(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    const pink = b0 + b1 + b2 + white * 0.1848;
    data[i] = pink;
    peak = Math.max(peak, Math.abs(pink));
  }
  for (let i = 0; i < length; i++) data[i] = (data[i] ?? 0) / peak;
  return buffer;
}

/** The echo of a small café with wooden walls: decaying noise, a little different per ear. */
function makeRoom(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 1.4);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;
    }
  }
  return buffer;
}

function create(): AudioGraph | null {
  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Context) return null;
  const ctx = new Context();

  // A soft limiter, so a whole deck of cards at once never clips.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  limiter.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(limiter);

  const reverb = ctx.createConvolver();
  reverb.buffer = makeRoom(ctx);
  const reverbLevel = ctx.createGain();
  reverbLevel.gain.value = 0.5;
  reverb.connect(reverbLevel).connect(master);
  const room = ctx.createGain();
  room.connect(reverb);

  // The buses start silent; the settings turn them up (see sound.ts).
  const bus = (to: AudioNode = master) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(to);
    return gain;
  };
  // Takes the sharpest top off the card sounds, as if heard across a table, not up close.
  const warmth = ctx.createBiquadFilter();
  warmth.type = "lowpass";
  warmth.frequency.value = 7000;
  warmth.Q.value = 0.5;
  warmth.connect(master);
  return {
    ctx,
    music: bus(),
    ambience: bus(),
    effects: bus(warmth),
    room,
    soft: makeSoftNoise(ctx),
  };
}

/** Makes the audio graph on the first gesture and wakes it up after that. */
export function unlockAudio(): AudioGraph | null {
  graph ??= create();
  if (graph && graph.ctx.state === "suspended" && !document.hidden) {
    void graph.ctx.resume();
  }
  return graph;
}
