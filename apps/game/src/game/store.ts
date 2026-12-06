import {
  type Action,
  type ApplyError,
  applyAction,
  type CardId,
  createGame,
  type GameState,
  type GameView,
  type LastMove,
  startNextRound,
  viewFor,
} from "@lutgarden/engine";
import { create } from "zustand";
import { beatenIn, useProgress } from "./opponents";
import { loadGame, saveGame } from "./save";
import { isJump, toggleSelection } from "./selection";

/** The player at this device. */
export const ME = 0;
export const MY_NAME = "Jij";

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now();
}

/** A new game against these grandmothers, who sit from your left in this order. */
function freshGame(opponents: readonly string[]): GameState {
  return createGame({
    seed: randomSeed(),
    playerNames: [MY_NAME, ...opponents],
  });
}

/** The grandmothers in a game, in the order they sit. */
export function opponentsOf(state: GameState): string[] {
  return state.players.flatMap((p, i) => (i === ME ? [] : [p.name]));
}

export interface RecentMove {
  turn: number;
  move: LastMove;
}

/** What a game shows of the moves before it: the last one, if there was one. */
function recentOf(state: GameState): RecentMove[] {
  return state.lastMove ? [{ turn: state.turn, move: state.lastMove }] : [];
}

interface GameStore {
  state: GameState;
  view: GameView;
  /** The home screen with the menu, or the table. */
  screen: "home" | "game";
  /** There is a game to go back to from the home screen. */
  resumable: boolean;
  /** Goes up by one whenever the cards are dealt (again), so the table can show it. */
  dealId: number;
  /** The moves since your last turn, oldest first, so you can follow every grandmother. */
  recent: RecentMove[];
  /** The cards you have chosen to put down, in order. */
  selected: CardId[];
  /** Applies a move; returns the reason when the move isn't allowed. */
  dispatch: (player: number, action: Action) => ApplyError | null;
  /** Chooses a hand card, or takes it back. */
  toggleCard: (id: CardId) => void;
  clearSelection: () => void;
  /** Puts the chosen cards down: a play, or a jump with the one chosen card. */
  playSelection: () => ApplyError | null;
  pass: () => ApplyError | null;
  nextRound: () => void;
  /** A new game against the same grandmothers. */
  rematch: () => void;
  /** Leaves the home screen: with the game you were playing (null), or a new one. */
  startGame: (opponents: readonly string[] | null) => void;
  goHome: () => void;
}

const saved = loadGame();
const initial = saved ?? freshGame(["Lutgarde"]);

function withState(state: GameState) {
  return {
    state,
    view: viewFor(state, ME),
    selected: [],
    recent: recentOf(state),
  };
}

export const useGame = create<GameStore>((set, get) => ({
  ...withState(initial),
  screen: "home",
  resumable: saved !== null && saved.phase !== "match-over",
  dealId: 0,
  dispatch: (player, action) => {
    const result = applyAction(get().state, player, action);
    if (!result.ok) return result.error;
    const next = result.state;
    const redealt = next.lastMove?.kind === "redeal";
    // Keep one move per other player: everything that happened since your own turn.
    const keep = Math.max(1, next.players.length - 1);
    const recent = next.lastMove
      ? [
          ...(redealt ? [] : get().recent),
          { turn: next.turn, move: next.lastMove },
        ].slice(-keep)
      : [];
    set({
      ...withState(next),
      recent,
      dealId: get().dealId + (redealt ? 1 : 0),
    });
    return null;
  },
  toggleCard: (id) => {
    const { view, selected } = get();
    set({ selected: toggleSelection(view, selected, id) });
  },
  clearSelection: () => set({ selected: [] }),
  playSelection: () => {
    const { view, selected, dispatch } = get();
    if (selected.length === 0) return "illegal-move";
    if (isJump(view, selected)) {
      return dispatch(ME, { type: "jump", cardId: selected[0] as CardId });
    }
    return dispatch(ME, { type: "play", cardIds: selected });
  },
  pass: () => get().dispatch(ME, { type: "pass" }),
  nextRound: () =>
    set({
      ...withState(startNextRound(get().state)),
      dealId: get().dealId + 1,
    }),
  rematch: () =>
    set({
      ...withState(freshGame(opponentsOf(get().state))),
      dealId: get().dealId + 1,
    }),
  startGame: (opponents) =>
    set({
      ...(opponents ? withState(freshGame(opponents)) : { selected: [] }),
      screen: "game",
      resumable: true,
      dealId: get().dealId + 1,
    }),
  goHome: () => set({ screen: "home", selected: [] }),
}));

useGame.subscribe((store, before) => {
  saveGame(store.state);
  // A match just ended: every grandmother with more penalty points than you is beaten.
  if (
    store.state.phase === "match-over" &&
    before.state.phase !== "match-over"
  ) {
    useProgress.getState().record(beatenIn(store.view));
  }
});
