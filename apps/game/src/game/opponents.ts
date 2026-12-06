import type { GameView } from "@lutgarden/engine";
import { create } from "zustand";

/** The four grandmothers of the café. Beat each of them to win the game. */
export const GRANDMOTHERS = ["Lut", "Annie", "Lilianne", "Janine"] as const;
export type Grandmother = (typeof GRANDMOTHERS)[number];

/** At most this many grandmothers at the table at once, so four players with you. */
export const MAX_OPPONENTS = 3;

export function isGrandmother(name: string): name is Grandmother {
  return (GRANDMOTHERS as readonly string[]).includes(name);
}

/** Names a grandmother had before, as older saves still have them: Lut was "Lutgarde". */
const FORMER_NAMES = new Map<string, Grandmother>([["Lutgarde", "Lut"]]);

/** A saved name as it is now: a grandmother's former name becomes her current one. */
export function currentName(name: string): string {
  return FORMER_NAMES.get(name) ?? name;
}

/** `count` different grandmothers in random order, the order they sit in from your left. */
export function randomOpponents(
  count: number,
  random: () => number = Math.random,
): Grandmother[] {
  const pool: Grandmother[] = [...GRANDMOTHERS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j] as Grandmother, pool[i] as Grandmother];
  }
  return pool.slice(0, Math.min(count, MAX_OPPONENTS));
}

/**
 * The grandmothers you beat in a finished match: every one who ended with more penalty points
 * than you (fewer is better). Nobody is beaten before the match is over.
 */
export function beatenIn(view: GameView): Grandmother[] {
  if (view.phase !== "match-over") return [];
  const mine = view.players[view.me]?.score ?? 0;
  return view.players.flatMap((p, i) =>
    i !== view.me && p.score > mine && isGrandmother(p.name) ? [p.name] : [],
  );
}

const KEY = "lutgarden:beaten";

function loadBeaten(): Grandmother[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    const names = saved
      .filter((n): n is string => typeof n === "string")
      .map(currentName)
      .filter(isGrandmother);
    return [...new Set(names)];
  } catch {
    return [];
  }
}

interface Progress {
  /** The grandmothers you have beaten at least once, in the order you beat them. */
  beaten: Grandmother[];
  record: (names: readonly Grandmother[]) => void;
}

/** Who you have beaten so far, kept in this browser. */
export const useProgress = create<Progress>((set, get) => ({
  beaten: loadBeaten(),
  record: (names) => {
    const fresh = names.filter((n) => !get().beaten.includes(n));
    if (fresh.length > 0) set({ beaten: [...get().beaten, ...fresh] });
  },
}));

useProgress.subscribe(({ beaten }) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(beaten));
  } catch {
    // Storage blocked: the progress lasts until the page closes.
  }
});
