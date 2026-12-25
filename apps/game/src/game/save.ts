import {
  type GameState,
  STRENGTHS,
  type Strength,
  viewFor,
} from "@lutgarden/engine";
import {
  viewFor as viewWippen,
  type GameState as WippenState,
  type Strength as WippenStrength,
} from "@lutgarden/wippen";
import { currentName } from "./opponents";

/**
 * The one place that stores a game. On the web that's localStorage; a desktop build can swap
 * in another store here without the rest of the game noticing.
 */
const KEY = "lutgarden:save";

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked (private mode): the game still works, it just won't resume.
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as Partial<GameState>;
    if (state.version !== 4 || !Array.isArray(state.players)) return null;
    // A grandmother who was renamed plays on under her new name.
    const players = state.players.map((p) => ({
      ...p,
      name: currentName(p.name),
    }));
    const saved = { ...state, players } as GameState;
    // A damaged save must not take the whole site down: better a new game.
    viewFor(saved, 0);
    return saved;
  } catch {
    return null;
  }
}

/** How well the grandmothers play in the saved game, kept next to it. */
const STRENGTH_KEY = "lutgarden:save:strength";

export function saveStrength(strength: Strength): void {
  try {
    localStorage.setItem(STRENGTH_KEY, strength);
  } catch {
    // As above: the game still works.
  }
}

/** Null for a game saved before the grandmothers had strengths. */
export function loadStrength(): Strength | null {
  try {
    const saved = localStorage.getItem(STRENGTH_KEY);
    return (STRENGTHS as readonly (string | null)[]).includes(saved)
      ? (saved as Strength)
      : null;
  } catch {
    return null;
  }
}

/** Your game of Wippen, and how well each player in it plays. */
const WIPPEN_KEY = "lutgarden:wippen";

export interface SavedWippen {
  state: WippenState;
  strengths: WippenStrength[];
}

export function saveWippen(saved: SavedWippen): void {
  try {
    localStorage.setItem(WIPPEN_KEY, JSON.stringify(saved));
  } catch {
    // As above: the game still works, it just won't resume.
  }
}

export function loadWippen(): SavedWippen | null {
  try {
    const raw = localStorage.getItem(WIPPEN_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<SavedWippen>;
    if (
      saved.state?.version !== 1 ||
      !Array.isArray(saved.state.players) ||
      saved.state.players.length < 2 ||
      !Array.isArray(saved.strengths)
    ) {
      return null;
    }
    // A damaged save must not take the whole site down: better a new game.
    viewWippen(saved.state, 0);
    return saved as SavedWippen;
  } catch {
    return null;
  }
}
