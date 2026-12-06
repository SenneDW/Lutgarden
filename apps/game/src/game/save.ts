import type { GameState } from "@lutgarden/engine";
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
    return { ...state, players } as GameState;
  } catch {
    return null;
  }
}
