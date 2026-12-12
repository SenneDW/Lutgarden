import { create } from "zustand";

/**
 * The games of the café. Lutgarde was the first and is the default; each game has its own
 * address (`/presidenten`), its own saved game and its own grandmothers beaten.
 */
export const GAMES = ["lutgarde", "presidenten"] as const;
export type GameId = (typeof GAMES)[number];

export const GAME_NAMES: Record<GameId, string> = {
  lutgarde: "Lutgarde",
  presidenten: "Presidenten",
};

/** The address of each game. A table link (/t/KLAVR) keeps its own address. */
const PATHS: Record<GameId, string> = {
  lutgarde: "/",
  presidenten: "/presidenten",
};

const KEY = "lutgarden:game";

/** The game an address asks for, or null when it doesn't name one. */
export function gameFromPath(path: string): GameId | null {
  const clean = path.replace(/\/+$/, "").toLowerCase();
  if (clean === "/presidenten") return "presidenten";
  if (clean === "/lutgarde") return "lutgarde";
  return null;
}

function isGameId(value: unknown): value is GameId {
  return (GAMES as readonly unknown[]).includes(value);
}

function initialGame(): GameId {
  const fromPath =
    typeof window === "undefined"
      ? null
      : gameFromPath(window.location.pathname);
  if (fromPath) return fromPath;
  // A table's link: playing together is Lutgarde, for now.
  if (
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/t/")
  ) {
    return "lutgarde";
  }
  try {
    const saved = localStorage.getItem(KEY);
    if (isGameId(saved)) return saved;
  } catch {
    // Storage blocked: start with Lutgarde.
  }
  return "lutgarde";
}

interface Hub {
  game: GameId;
  setGame: (game: GameId) => void;
}

/** Which game the café table is set for. */
export const useHub = create<Hub>((set) => ({
  game: initialGame(),
  setGame: (game) => set({ game }),
}));

useHub.subscribe(({ game }) => {
  try {
    localStorage.setItem(KEY, game);
  } catch {
    // Storage blocked: the choice holds until the page closes.
  }
  // The address follows the game, except on a table's own link.
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  if (path.startsWith("/t/")) return;
  if (path !== PATHS[game]) {
    window.history.replaceState(null, "", PATHS[game] + window.location.search);
  }
});
