import type { GameView, Strength } from "@lutgarden/engine";
import type { GameId } from "@lutgarden/table";
import { create } from "zustand";

/**
 * The four grandmothers of the café, from the easiest to beat to the hardest. Beat each of
 * them to win the game; Lut, the grandmaster, comes last.
 */
export const GRANDMOTHERS = ["Janine", "Lilianne", "Annie", "Lut"] as const;
export type Grandmother = (typeof GRANDMOTHERS)[number];

/** How well each grandmother plays when you play her one to one. */
export const STRENGTH_OF: Record<Grandmother, Strength> = {
  Janine: "easy",
  Lilianne: "medium",
  Annie: "hard",
  Lut: "master",
};

/** The strengths as the player sees them. */
export const STRENGTH_LABELS: Record<Strength, string> = {
  easy: "Makkelijk",
  medium: "Gemiddeld",
  hard: "Moeilijk",
  master: "Grootmeester",
};

/**
 * How well the grandmothers in a game play: one alone plays at her own strength; at a table
 * with more of them they all play at the strength you chose.
 */
export function strengthFor(
  opponents: readonly string[],
  chosen: Strength,
): Strength {
  const [only] = opponents;
  if (opponents.length === 1 && only !== undefined && isGrandmother(only)) {
    return STRENGTH_OF[only];
  }
  return chosen;
}

/** At most this many grandmothers in Lutgarde at once, so four players with you. */
export const MAX_OPPONENTS = 3;

/** With how many grandmothers you can play each game: at least two players, or three. */
export const OPPONENTS: Readonly<Record<GameId, { min: number; max: number }>> =
  {
    lutgarde: { min: 1, max: MAX_OPPONENTS },
    presidenten: { min: 2, max: 3 },
    koehandel: { min: 2, max: 4 },
    wippen: { min: 1, max: 3 },
  };

/** How many grandmothers sit ready when you open a game: as many as it is at its best with. */
const READY: Readonly<Record<GameId, number>> = {
  lutgarde: 1,
  presidenten: 3,
  koehandel: 2,
  wippen: 1,
};

/** Who sits ready at the table of a game: first the ones you still have to beat, easiest first. */
export function firstCompany(
  game: GameId,
  beaten: readonly Grandmother[],
  count = READY[game],
): Grandmother[] {
  const toBeat = GRANDMOTHERS.filter((name) => !beaten.includes(name));
  const others = GRANDMOTHERS.filter((name) => beaten.includes(name));
  return [...toBeat, ...others].slice(0, count);
}

export function isGrandmother(name: string): name is Grandmother {
  return (GRANDMOTHERS as readonly string[]).includes(name);
}

/** Names a grandmother had before, as older saves still have them: Lut was "Lutgarde". */
const FORMER_NAMES = new Map<string, Grandmother>([["Lutgarde", "Lut"]]);

/** A saved name as it is now: a grandmother's former name becomes her current one. */
export function currentName(name: string): string {
  return FORMER_NAMES.get(name) ?? name;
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

function loadBeaten(key: string): Grandmother[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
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

/** Who you have beaten so far in one game, kept in this browser under `key`. */
function progressStore(key: string) {
  const store = create<Progress>((set, get) => ({
    beaten: loadBeaten(key),
    record: (names) => {
      const fresh = names.filter((n) => !get().beaten.includes(n));
      if (fresh.length > 0) set({ beaten: [...get().beaten, ...fresh] });
    },
  }));
  store.subscribe(({ beaten }) => {
    try {
      localStorage.setItem(key, JSON.stringify(beaten));
    } catch {
      // Storage blocked: the progress lasts until the page closes.
    }
  });
  return store;
}

/** Who you have beaten at Lutgarde. */
export const useProgress = progressStore("lutgarden:beaten");

/** Who you have beaten at Presidenten: each game has its own. */
export const usePresidentenProgress = progressStore(
  "lutgarden:beaten:presidenten",
);

/** Who you have beaten at Koehandel. */
export const useKoehandelProgress = progressStore("lutgarden:beaten:koehandel");

/** Who you have beaten at Wippen. */
export const useWippenProgress = progressStore("lutgarden:beaten:wippen");
