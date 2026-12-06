import { create } from "zustand";

/** Which sounds play. Kept in this browser, like the game itself. */
export interface SoundSettings {
  /** A quiet piano trio playing a slow jazz ballad. */
  music: boolean;
  /** Cards, shuffling, knocking and the toast after a round. */
  effects: boolean;
}

export type SoundKind = keyof SoundSettings;

const KEY = "lutgarden:sound";

function load(): SoundSettings {
  const all = { music: true, effects: true };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return all;
    const saved = JSON.parse(raw) as Partial<SoundSettings>;
    return {
      music: saved.music !== false,
      effects: saved.effects !== false,
    };
  } catch {
    return all;
  }
}

interface SoundStore extends SoundSettings {
  toggle: (kind: SoundKind) => void;
}

export const useSound = create<SoundStore>((set, get) => ({
  ...load(),
  toggle: (kind) => set({ [kind]: !get()[kind] }),
}));

useSound.subscribe(({ music, effects }) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ music, effects }));
  } catch {
    // Private mode or full storage: the choice holds until the page closes.
  }
});
