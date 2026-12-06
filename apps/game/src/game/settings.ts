import { create } from "zustand";
import type { HandSort } from "./layout";

/**
 * How much the game helps you. Standard lifts the cards that fit and greys out the rest, and
 * says when nothing fits. Hard shows none of that, like at a real table: put down cards that
 * aren't allowed and you get them back.
 */
export type Level = "standard" | "hard";

interface Saved {
  /** The grandmothers take their time before each move. */
  thinking: boolean;
  level: Level;
  handSort: HandSort;
}

interface Settings extends Saved {
  toggleThinking: () => void;
  setLevel: (level: Level) => void;
  toggleHandSort: () => void;
}

const KEY = "lutgarden:settings";
const DEFAULTS: Saved = {
  thinking: true,
  level: "standard",
  handSort: "suit",
};

function load(): Saved {
  try {
    const saved = JSON.parse(
      localStorage.getItem(KEY) ?? "{}",
    ) as Partial<Saved>;
    return {
      thinking: saved.thinking !== false,
      level: saved.level === "hard" ? "hard" : "standard",
      handSort: saved.handSort === "rank" ? "rank" : "suit",
    };
  } catch {
    return DEFAULTS;
  }
}

/** The game settings, kept in this browser. The sounds have their own in audio/settings.ts. */
export const useSettings = create<Settings>((set, get) => ({
  ...load(),
  toggleThinking: () => set({ thinking: !get().thinking }),
  setLevel: (level) => set({ level }),
  toggleHandSort: () =>
    set({ handSort: get().handSort === "suit" ? "rank" : "suit" }),
}));

useSettings.subscribe(({ thinking, level, handSort }) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ thinking, level, handSort }));
  } catch {
    // Storage blocked: the choice holds until the page closes.
  }
});
