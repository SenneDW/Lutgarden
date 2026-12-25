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
import { markPlayed } from "../save";
import { useGame } from "../store";
import {
  chosenCards,
  fittingCards,
  givenCards,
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
  /** Your game against the grandmothers here; it stays as it was while you play at a table. */
  state: GameState;
  /** How well each player plays in that game (yours is unused). */
  strengths: Strength[];
  /** What you see: of your game here, or of the game at a table with other people. */
  view: GameView;
  /** At a table with other people: the table plays the grandmothers and checks your moves. */
  remote: boolean;
  /** Goes up by one whenever the cards are dealt, so the table gathers and deals them. */
  dealId: number;
  /** Everyone gave their cards: for a moment they lie in the middle of the table. */
  exchangePending: boolean;
  /** You sorted your hand this round; the cards are dealt as they come. */
  sorted: boolean;
  /** The moves of the last two rounds of turns, oldest first. */
  recent: RecentMove[];
  selected: CardId[];
  /** Your last try was refused, and why; cleared when you change your choice. */
  refused: Refusal;
  /** There is a game to go back to from the home screen. */
  resumable: boolean;
  /** Makes a move in the game here, for any player. */
  dispatch: (player: number, action: Action) => ApplyError | null;
  toggleCard: (id: CardId) => void;
  clearSelection: () => void;
  /** Puts your hand in order, from the lowest card to the highest. */
  sortHand: () => void;
  playSelection: () => ApplyError | null;
  pass: () => ApplyError | null;
  /** The cards of the exchange go from the middle to their new hands. */
  finishExchange: () => void;
  nextRound: () => void;
  rematch: () => void;
  /** Starts the game you were playing (null), or a new one against these grandmothers. */
  startGame: (opponents: readonly string[] | null) => void;
  /** Shows your view of a table's game; `send` passes your moves to the table. */
  showTable: (view: GameView, send: (action: Action) => void) => void;
  /** Back to your own game, after leaving a table. */
  leaveTable: () => void;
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
      saved.state?.version !== 3 ||
      !Array.isArray(saved.state.players) ||
      !Array.isArray(saved.strengths)
    ) {
      return null;
    }
    // A damaged save must not take the whole site down: better a new game.
    viewFor(saved.state as GameState, ME);
    return saved as Saved;
  } catch {
    return null;
  }
}

function save(saved: Saved): void {
  markPlayed("presidenten");
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the game still works, it just won't resume.
  }
}

/** Where your moves go at a table. */
let sendToTable: ((action: Action) => void) | null = null;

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

/** The most moves shown beside the table: more would lie on top of your hand. */
const MOST_MOVES = 7;

/**
 * The moves so far with the newest one, oldest first: the last two rounds of turns, or a bit
 * less with five players.
 */
function withMove(recent: RecentMove[], view: GameView): RecentMove[] {
  const keep = Math.min(MOST_MOVES, 2 * view.players.length - 1);
  return view.lastMove ? [...recent, ...recentOf(view)].slice(-keep) : [];
}

/** The last one has chosen what to give, and nobody has played yet. */
const givingIsDone = (before: GameView, now: GameView) =>
  before.phase === "exchange" &&
  now.phase === "playing" &&
  now.lastMove === null;

/** A new deal: the cards are gathered and dealt. */
function dealt(state: GameState, dealId: number) {
  const view = viewFor(state, ME);
  return {
    ...withState(state),
    recent: recentOf(view),
    dealId: dealId + 1,
    exchangePending: false,
    sorted: false,
  };
}

/** Two views that show exactly the same, so the table needn't move. */
const sameView = (a: GameView, b: GameView) =>
  JSON.stringify(a) === JSON.stringify(b);

export const usePresidenten = create<PresidentenStore>((set, get) => ({
  ...withState(initial),
  strengths:
    saved?.strengths ?? strengthsOf(initial.players.map((p) => p.name)),
  remote: false,
  recent: [],
  dealId: 0,
  exchangePending: false,
  sorted: false,
  resumable: saved !== null && saved.state.phase !== "match-over",
  dispatch: (player, action) => {
    const { state, recent } = get();
    const result = applyAction(state, player, action);
    if (!result.ok) return result.error;
    const next = withState(result.state);
    set({
      ...next,
      recent: withMove(recent, next.view),
      exchangePending: givingIsDone(viewFor(state, ME), next.view),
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
    if (!mine) return;
    // One card too many to give away takes the place of the first one you chose.
    const most = view.options.kind === "give" ? view.options.count : Infinity;
    set({ selected: [...selected, id].slice(-most), refused: null });
  },
  clearSelection: () => set({ selected: [], refused: null }),
  sortHand: () => set({ sorted: true }),
  playSelection: () => {
    const { view, selected } = get();
    if (selected.length === 0) return "illegal-move";
    const refused = refusalOf(view, chosenCards(view, selected));
    if (refused) {
      set({ refused });
      return "illegal-move";
    }
    const type = view.options.kind === "give" ? "give" : "play";
    return act({ type, cardIds: selected });
  },
  pass: () => act({ type: "pass" }),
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
  showTable: (view, send) => {
    sendToTable = send;
    const before = get();
    const prev = before.remote ? before.view : null;
    if (prev && sameView(prev, view)) return;
    // A new round, a new match at the same table, or the first view of this table's game:
    // the cards are dealt.
    const newRound =
      !prev || view.round !== prev.round || prev.phase === "match-over";
    const moved = newRound || view.turn !== prev.turn;
    let recent = before.recent;
    if (newRound) recent = recentOf(view);
    else if (moved) recent = withMove(before.recent, view);
    set({
      view,
      remote: true,
      recent,
      dealId: before.dealId + (newRound ? 1 : 0),
      sorted: before.sorted && !newRound,
      // Only when you saw the last one choose: after a reload the cards have long changed hands.
      exchangePending:
        !newRound &&
        (moved ? givingIsDone(prev, view) : before.exchangePending),
      ...(moved ? { selected: [], refused: null } : {}),
    });
  },
  leaveTable: () => {
    sendToTable = null;
    const { state, remote, dealId } = get();
    if (!remote) return;
    const own = withState(state);
    set({
      ...own,
      remote: false,
      recent: recentOf(own.view),
      exchangePending: false,
      sorted: false,
      dealId: dealId + 1,
    });
  },
}));

/** Makes your move: here in your own game, or by sending it to the table. */
function act(action: Action): ApplyError | null {
  const { remote, dispatch } = usePresidenten.getState();
  if (!remote) return dispatch(ME, action);
  if (!sendToTable) return "not-your-turn";
  sendToTable(action);
  usePresidenten.setState({ selected: [], refused: null });
  return null;
}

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
  // Only your own game is saved, and only when it changed (not for a table's views).
  if (store.state === before.state) return;
  save({ state: store.state, strengths: store.strengths });
  if (
    store.state.phase === "match-over" &&
    before.state.phase !== "match-over"
  ) {
    usePresidentenProgress
      .getState()
      .record(beatenIn(viewFor(store.state, ME)));
  }
});

export { chosenCards, fittingCards, givenCards, type Refusal, toBeat };
