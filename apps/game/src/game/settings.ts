import { STRENGTHS, type Strength } from "@lutgarden/engine";
import { create } from "zustand";
import type { HandSort } from "./layout";

/**
 * How much the game helps you. "standard" (shown as Makkelijk) lifts the cards that fit and
 * greys out the rest, and says when nothing fits. "hard" (shown as Standaard, the default)
 * shows none of that, like at a real table. The codes stay as they were, so saved games and
 * tables keep their meaning; only the names the player sees changed.
 */
export type Level = "standard" | "hard";

interface Saved {
  /** The grandmothers take their time before each move. */
  thinking: boolean;
  level: Level;
  handSort: HandSort;
  /** How well the grandmothers play at a table with more than one of them. */
  strength: Strength;
}

interface Settings extends Saved {
  toggleThinking: () => void;
  setLevel: (level: Level) => void;
  setStrength: (strength: Strength) => void;
  toggleHandSort: () => void;
}

const KEY = "lutgarden:settings";
/**
 * Version 2 made "hard" the default. A level saved before that was mostly the old default,
 * not a choice, so it is ignored once and everyone starts on the new default.
 */
const VERSION = 2;
const DEFAULTS: Saved = {
  thinking: true,
  level: "hard",
  handSort: "suit",
  strength: "medium",
};

function isStrength(value: unknown): value is Strength {
  return (STRENGTHS as readonly unknown[]).includes(value);
}

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<
      Saved & { v: number }
    >;
    return {
      thinking: saved.thinking !== false,
      level:
        saved.v === VERSION && saved.level === "standard" ? "standard" : "hard",
      handSort: saved.handSort === "rank" ? "rank" : "suit",
      strength: isStrength(saved.strength) ? saved.strength : DEFAULTS.strength,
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
  setStrength: (strength) => set({ strength }),
  toggleHandSort: () =>
    set({ handSort: get().handSort === "suit" ? "rank" : "suit" }),
}));

useSettings.subscribe(({ thinking, level, handSort, strength }) => {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ v: VERSION, thinking, level, handSort, strength }),
    );
  } catch {
    // Storage blocked: the choice holds until the page closes.
  }
});
