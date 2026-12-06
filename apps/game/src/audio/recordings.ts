import type { AudioGraph } from "./context";

/**
 * Real card recordings from Kenney's "54 Casino sound effects" (CC0), made smaller by
 * scripts/convert-sounds.ts. They are a few kB each and load as soon as sound starts.
 */
const FILES = import.meta.glob<string>("./sounds/cards/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});

export type CardSound = "land" | "flick" | "shuffle";

export interface Recording {
  buffer: AudioBuffer;
  /** Seconds from the start to the loudest moment: where the card touches down. */
  hit: number;
}

const sets: Record<CardSound, Recording[]> = {
  land: [],
  flick: [],
  shuffle: [],
};
const last: Partial<Record<CardSound, Recording>> = {};
let loading: Promise<void> | null = null;

function loudestAt(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  let at = 0;
  let peak = 0;
  for (let i = 0; i < data.length; i++) {
    const v = Math.abs(data[i] ?? 0);
    if (v > peak) {
      peak = v;
      at = i;
    }
  }
  return at / buffer.sampleRate;
}

/** Fetches and decodes the card recordings once. */
export function loadCardSounds(g: AudioGraph): Promise<void> {
  loading ??= Promise.all(
    Object.entries(FILES).map(async ([path, url]) => {
      // "./sounds/cards/land-2.mp3" belongs to the set "land".
      const kind = path.split("/").pop()?.split("-")[0]?.replace(".mp3", "");
      if (kind !== "land" && kind !== "flick" && kind !== "shuffle") return;
      const data = await fetch(url).then((r) => r.arrayBuffer());
      const buffer = await g.ctx.decodeAudioData(data);
      sets[kind].push({ buffer, hit: loudestAt(buffer) });
    }),
  )
    .then(() => undefined)
    .catch((error: unknown) => {
      console.warn("Lutgarden: the card sounds could not load", error);
      loading = null;
    });
  return loading;
}

/** One recording of a kind, never the same one twice in a row; null until they've loaded. */
export function pickRecording(kind: CardSound): Recording | null {
  const options = sets[kind];
  const fresh =
    options.length > 1 ? options.filter((r) => r !== last[kind]) : options;
  const choice = fresh[Math.floor(Math.random() * fresh.length)] ?? null;
  if (choice) last[kind] = choice;
  return choice;
}
