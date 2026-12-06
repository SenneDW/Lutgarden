import type { AudioGraph } from "./context";
import cafeUrl from "./sounds/cafe.mp3";

/**
 * The café around the table, nearly empty: a few people talking at a table or two, with quiet
 * pauses, over the faint hum of the room. Real recordings (voices by stephan, public domain; the
 * room from eguobyte's crowd, CC0, muffled until it is only a hum), mixed into one seamless loop
 * by scripts/convert-sounds.ts. It loads only once the café is switched on, and plays a little
 * muffled, as from the next tables.
 */

let recording: Promise<AudioBuffer> | null = null;

function loadCafe(g: AudioGraph): Promise<AudioBuffer> {
  recording ??= fetch(cafeUrl)
    .then((r) => r.arrayBuffer())
    .then((data) => g.ctx.decodeAudioData(data));
  recording.catch(() => {
    recording = null;
  });
  return recording;
}

/** Starts the café sounds on the ambience bus. Returns a function that fades them out. */
export function startAmbience(g: AudioGraph): () => void {
  const { ctx } = g;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(g.ambience);
  const send = ctx.createGain();
  send.gain.value = 0.3;
  out.connect(send).connect(g.room);
  const muffle = ctx.createBiquadFilter();
  muffle.type = "lowpass";
  muffle.frequency.value = 3200;
  muffle.Q.value = 0.5;
  muffle.connect(out);

  let source: AudioBufferSourceNode | null = null;
  let stopped = false;
  loadCafe(g)
    .then((buffer) => {
      if (stopped) return;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(muffle);
      // Start somewhere in the loop, so it isn't the same moment every time.
      source.start(0, Math.random() * buffer.duration);
      out.gain.setTargetAtTime(1, ctx.currentTime, 1.5);
    })
    .catch((error: unknown) => {
      console.warn("Lutgarden: the café sound could not load", error);
    });

  return () => {
    stopped = true;
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    setTimeout(() => {
      source?.stop();
      out.disconnect();
    }, 2000);
  };
}
