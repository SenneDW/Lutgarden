import {
  type Action,
  type ApplyError,
  applyAction,
  type CardId,
  createGame,
  type GameState,
  type GameView,
  startNextRound,
  viewFor,
} from "@lutgarden/engine";
import { create } from "zustand";
import { loadGame, saveGame } from "./save";
import { toggleSelection } from "./selection";

/** The player at this device. */
export const ME = 0;
export const PLAYER_NAMES = ["Jij", "Lutgarde"];

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now();
}

function freshGame(): GameState {
  return createGame({ seed: randomSeed(), playerNames: PLAYER_NAMES });
}

interface GameStore {
  state: GameState;
  view: GameView;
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
  newGame: () => void;
}

const initial = loadGame() ?? freshGame();

function withState(state: GameState) {
  return { state, view: viewFor(state, ME), selected: [] };
}

export const useGame = create<GameStore>((set, get) => ({
  ...withState(initial),
  dispatch: (player, action) => {
    const result = applyAction(get().state, player, action);
    if (!result.ok) return result.error;
    set(withState(result.state));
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
    if (view.options.kind === "jump") {
      return dispatch(ME, { type: "jump", cardId: selected[0] as CardId });
    }
    return dispatch(ME, { type: "play", cardIds: selected });
  },
  pass: () => get().dispatch(ME, { type: "pass" }),
  nextRound: () => set(withState(startNextRound(get().state))),
  newGame: () => set(withState(freshGame())),
}));

useGame.subscribe((store) => saveGame(store.state));
