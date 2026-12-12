import {
  type Action,
  type ApplyError,
  applyAction,
  type CardId,
  createGame,
  type GameState,
  type GameView,
  type LastMove,
  type Strength,
  startNextRound,
  viewFor,
} from "@lutgarden/presidenten";
import { create } from "zustand";
import {
  type Grandmother,
  isGrandmother,
  STRENGTH_OF,
  usePresidentenProgress,
} from "../opponents";
import { useGame } from "../store";
import {
  beforeExchange,
  chosenCards,
  fittingCards,
  type Refusal,
  refusalOf,
  toBeat,
} from "./hand";

/** The player at this device. */
export const ME = 0;
export const MY_NAME = "Jij";

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now();
}

/** Every grandmother plays Presidenten at her own level, from Janine to Lut. */
export function strengthsOf(names: readonly string[]): Strength[] {
  return names.map((name) =>
    isGrandmother(name) ? STRENGTH_OF[name] : "medium",
  );
}

function freshGame(opponents: readonly string[]): GameState {
  return createGame({
    seed: randomSeed(),
    playerNames: [MY_NAME, ...opponents],
  });
}

export interface RecentMove {
  turn: number;
  move: LastMove;
}

interface PresidentenStore {
  state: GameState;
  /** How well each player plays (yours is unused). */
  strengths: Strength[];
  /** What you see of the game. */
  view: GameView;
  /** Goes up by one whenever the cards are dealt, so the table gathers and deals them. */
  dealId: number;
  /** Right after the deal, the cards of the exchange still lie in the giver's hand. */
  exchangePending: boolean;
  /** The moves of the last two rounds of turns, oldest first. */
  recent: RecentMove[];
  selected: CardId[];
  /** Your last try was refused, and why; cleared when you change your choice. */
  refused: Refusal;
  /** There is a game to go back to from the home screen. */
  resumable: boolean;
  dispatch: (player: number, action: Action) => ApplyError | null;
  toggleCard: (id: CardId) => void;
  clearSelection: () => void;
  playSelection: () => ApplyError | null;
  pass: () => ApplyError | null;
  /** The exchange has been shown: the cards move to their new hands. */
  finishExchange: () => void;
  nextRound: () => void;
  rematch: () => void;
  /** Starts the game you were playing (null), or a new one against these grandmothers. */
  startGame: (opponents: readonly string[] | null) => void;
}

const KEY = "lutgarden:presidenten";

interface Saved {
  state: GameState;
  strengths: Strength[];
}

function load(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<Saved>;
    if (
      saved.state?.version !== 1 ||
      !Array.isArray(saved.state.players) ||
      !Array.isArray(saved.strengths)
    ) {
      return null;
    }
    return saved as Saved;
  } catch {
    return null;
  }
}

function save(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the game still works, it just won't resume.
  }
}

const saved = load();
const initial = saved?.state ?? freshGame(["Annie", "Lilianne"]);

function withState(state: GameState) {
  return {
    state,
    view: viewFor(state, ME),
    selected: [],
    refused: null,
  };
}

function recentOf(view: GameView): RecentMove[] {
  return view.lastMove ? [{ turn: view.turn, move: view.lastMove }] : [];
}

/** A new deal: the cards are gathered and dealt, and the exchange is shown after. */
function dealt(state: GameState, dealId: number) {
  const view = viewFor(state, ME);
  return {
    ...withState(state),
    recent: recentOf(view),
    dealId: dealId + 1,
    exchangePending: view.exchange.length > 0,
  };
}

export const usePresidenten = create<PresidentenStore>((set, get) => ({
  ...withState(initial),
  strengths:
    saved?.strengths ?? strengthsOf(initial.players.map((p) => p.name)),
  recent: [],
  dealId: 0,
  exchangePending: false,
  resumable: saved !== null && saved.state.phase !== "match-over",
  dispatch: (player, action) => {
    const result = applyAction(get().state, player, action);
    if (!result.ok) return result.error;
    const next = withState(result.state);
    const move = next.view.lastMove;
    const keep = Math.max(1, 2 * next.view.players.length - 1);
    set({
      ...next,
      recent: move
        ? [...get().recent, { turn: next.view.turn, move }].slice(-keep)
        : [],
    });
    return null;
  },
  toggleCard: (id) => {
    const { selected, view } = get();
    if (view.options.kind === "wait") return;
    const at = selected.indexOf(id);
    if (at >= 0) {
      set({ selected: selected.filter((s) => s !== id), refused: null });
      return;
    }
    const mine = view.players[view.me]?.hand.some((c) => c.id === id);
    if (mine) set({ selected: [...selected, id], refused: null });
  },
  clearSelection: () => set({ selected: [], refused: null }),
  playSelection: () => {
    const { view, selected } = get();
    if (selected.length === 0) return "illegal-move";
    const refused = refusalOf(view, chosenCards(view, selected));
    if (refused) {
      set({ refused });
      return "illegal-move";
    }
    return get().dispatch(ME, { type: "play", cardIds: selected });
  },
  pass: () => get().dispatch(ME, { type: "pass" }),
  finishExchange: () => set({ exchangePending: false }),
  nextRound: () => set(dealt(startNextRound(get().state), get().dealId)),
  rematch: () => {
    const names = get().state.players.flatMap((p, i) =>
      i === ME ? [] : [p.name],
    );
    set({ ...dealt(freshGame(names), get().dealId), resumable: true });
  },
  startGame: (opponents) => {
    if (opponents) {
      const state = freshGame(opponents);
      set({
        ...dealt(state, get().dealId),
        strengths: strengthsOf(state.players.map((p) => p.name)),
        resumable: true,
      });
    } else {
      set({ selected: [], refused: null, dealId: get().dealId + 1 });
    }
    useGame.setState({ screen: "game" });
  },
}));

/**
 * The grandmothers you beat in a finished match: every one who ended with fewer points than
 * you (more is better here). Nobody is beaten before the match is over.
 */
export function beatenIn(view: GameView): Grandmother[] {
  if (view.phase !== "match-over") return [];
  const mine = view.players[view.me]?.score ?? 0;
  return view.players.flatMap((p, i) =>
    i !== view.me && p.score < mine && isGrandmother(p.name) ? [p.name] : [],
  );
}

usePresidenten.subscribe((store, before) => {
  if (store.state !== before.state) {
    save({ state: store.state, strengths: store.strengths });
  }
  if (
    store.state.phase === "match-over" &&
    before.state.phase !== "match-over"
  ) {
    usePresidentenProgress.getState().record(beatenIn(store.view));
  }
});

export { beforeExchange, chosenCards, fittingCards, type Refusal, toBeat };
