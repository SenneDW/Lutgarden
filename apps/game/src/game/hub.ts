import { GAMES, type GameId, isGameId } from "@lutgarden/table";
import { create } from "zustand";
import { useGame } from "./store";

/**
 * The games of the café and where you are in it. The hub (`/`) shows every game; each game has
 * its own menu at its own address (`/koehandel`), its own saved game and its own grandmothers
 * beaten. The address is the truth: the browser's back and forward buttons walk through the same
 * places as the buttons on the chalkboard, and a reload keeps you where you were.
 */
export { GAMES, type GameId };

/** The first game carries the name of the café; in the code and its address it is `lutgarde`. */
export const GAME_NAMES: Record<GameId, string> = {
  lutgarde: "Lutgarden",
  presidenten: "Presidenten",
  koehandel: "Koehandel",
  wippen: "Wippen",
};

/** The address of a game's menu. A table's link (/t/KLAVR) keeps its own address. */
export const gamePath = (game: GameId): string => `/${game}`;

/** The game an address asks for, or null when it doesn't name one. */
export function gameFromPath(path: string): GameId | null {
  const name = path.replace(/^\/+|\/+$/g, "").toLowerCase();
  return isGameId(name) ? name : null;
}

/** What the chalkboard shows: the menu itself, choosing whom to play, or playing together. */
export type Panel = "menu" | "choose" | "together";

export interface Place {
  /** The game whose menu you are at, or null at the hub, where every game is on the board. */
  menu: GameId | null;
  panel: Panel;
}

/**
 * What an entry in the browser's history holds besides its address: the panel that was open, or
 * that you were playing. Back from a game leads to that game's menu.
 */
type Entry = Exclude<Panel, "menu"> | "game";

function entryOf(state: unknown): Entry | null {
  const entry =
    typeof state === "object" && state !== null
      ? (state as { lutgarden?: unknown }).lutgarden
      : null;
  return entry === "choose" || entry === "together" || entry === "game"
    ? entry
    : null;
}

/**
 * The place an address and its history entry stand for. An invitation (/t/KLAVR) opens playing
 * together: the table knows its own game, so there is none to choose first.
 */
export function placeFrom(path: string, state: unknown): Place {
  if (path.startsWith("/t/")) return { menu: null, panel: "together" };
  const menu = gameFromPath(path);
  const entry = entryOf(state);
  if (entry === "together") return { menu, panel: "together" };
  // Whom to play is only a question once the game is chosen.
  if (entry === "choose" && menu) return { menu, panel: "choose" };
  return { menu, panel: "menu" };
}

const KEY = "lutgarden:game";

/** The game you last opened: its cards lie on the table at the hub. */
function lastGame(): GameId {
  try {
    const saved = localStorage.getItem(KEY);
    if (isGameId(saved)) return saved;
  } catch {
    // Storage blocked: start with Lutgarde.
  }
  return "lutgarde";
}

/** Goes somewhere: a new entry in the browser's history, or another one in place of this one. */
function visit(path: string, entry: Entry | null, replace = false) {
  const state = entry && { lutgarden: entry };
  const url = path + window.location.search;
  if (replace) window.history.replaceState(state, "", url);
  else window.history.pushState(state, "", url);
}

interface Hub extends Place {
  /** The game whose cards lie on the table, and which is played there. */
  game: GameId;
  /**
   * Lays another game's cards on the table, without going anywhere: while you look over the
   * games at the hub, or sit at a table with other people that plays it.
   */
  setGame: (game: GameId) => void;
  openMenu: (game: GameId) => void;
  openHub: () => void;
  openPanel: (panel: Exclude<Panel, "menu">) => void;
  /** From a panel back to the menu (or the hub) it was opened from. */
  closePanel: () => void;
  /** To the table with this code, as if you opened its link: your name, and you can sit down. */
  openInvitation: (code: string) => void;
}

const start: Place =
  typeof window === "undefined"
    ? { menu: null, panel: "menu" }
    : placeFrom(window.location.pathname, window.history.state);

/** Where you are in the café, and which game the table is set for. */
export const useHub = create<Hub>((set, get) => ({
  ...start,
  game: start.menu ?? lastGame(),
  setGame: (game) => set({ game }),
  openMenu: (game) => {
    visit(gamePath(game), null);
    set({ menu: game, panel: "menu", game });
  },
  openHub: () => {
    visit("/", null);
    set({ menu: null, panel: "menu" });
  },
  openPanel: (panel) => {
    const { menu } = get();
    visit(menu ? gamePath(menu) : "/", panel);
    set({ panel });
  },
  closePanel: () => {
    if (entryOf(window.history.state)) {
      // The entry before this one is the menu it was opened from.
      window.history.back();
      return;
    }
    // Straight from an invitation: there is nothing to go back to but the hub.
    get().openHub();
  },
  openInvitation: (code) => {
    visit(`/t/${code}`, null);
    set({ menu: null, panel: "together" });
  },
}));

useHub.subscribe(({ menu }, before) => {
  if (!menu || menu === before.menu) return;
  try {
    localStorage.setItem(KEY, menu);
  } catch {
    // Storage blocked: the choice holds until the page closes.
  }
});

/**
 * Keeps the address and the screen together: back and forward move through the café, and
 * leaving a game leads to that game's menu. `tableCode` gives the code of the table with other
 * people you sit at, if any.
 */
export function followAddress(tableCode: () => string | null): void {
  // A reload in the middle of a game opens its menu, so this entry is the menu from now on.
  if (entryOf(window.history.state) === "game") {
    visit(window.location.pathname, null, true);
  }

  window.addEventListener("popstate", () => {
    const code = tableCode();
    if (code) {
      // At a table you keep your chair: you only leave it with the button that asks first.
      visit(`/t/${code}`, null);
      return;
    }
    const { screen, goHome } = useGame.getState();
    if (screen === "game") goHome();
    if (entryOf(window.history.state) === "game") {
      // Forward to a game you left: its menu, where you can play on.
      visit(window.location.pathname, null, true);
    }
    const place = placeFrom(window.location.pathname, window.history.state);
    useHub.setState({ ...place, ...(place.menu && { game: place.menu }) });
  });

  useGame.subscribe((now, before) => {
    if (now.mode === "table") return;
    const { game } = useHub.getState();
    if (before.mode === "table") {
      // Up from the table: to the menu of the game that was played there.
      useHub.setState({ menu: game, panel: "menu" });
    } else if (now.screen === "game" && before.screen === "home") {
      // The game comes in place of choosing whom to play, so back leads to the menu.
      const choosing = entryOf(window.history.state) === "choose";
      visit(gamePath(game), "game", choosing);
      useHub.setState({ menu: game, panel: "menu" });
    } else if (now.screen === "home" && before.screen === "game") {
      useHub.setState({ menu: game, panel: "menu" });
      if (entryOf(window.history.state) === "game") window.history.back();
    }
  });
}
