import type { GameState } from "@lutgarden/engine";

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
    if (state.version !== 3 || !Array.isArray(state.players)) return null;
    return state as GameState;
  } catch {
    return null;
  }
}
