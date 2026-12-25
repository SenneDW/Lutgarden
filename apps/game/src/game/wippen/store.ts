import {
  type Action,
  type ApplyError,
  applyAction,
  type CardId,
  createGame,
  type GameState,
  type GameView,
  type LastMove,
  type MoveProblem,
  type Strength,
  startNextRound,
  viewFor,
} from "@lutgarden/wippen";
import { create } from "zustand";
import {
  type Grandmother,
  isGrandmother,
  STRENGTH_OF,
  useWippenProgress,
} from "../opponents";
import { loadWippen, saveWippen } from "../save";
import { useGame } from "../store";
import { type Choice, NOTHING, refusalOf, toggled } from "./choice";

/** The player at this device. */
export const ME = 0;
export const MY_NAME = "Jij";

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now();
}

/** Every grandmother plays Wippen at her own level, from Janine to Lut. */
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

interface WippenStore {
  /** Your game against the grandmothers here; it stays as it was while you play at a table. */
  state: GameState;
  /** How well each player plays in that game (yours is unused). */
  strengths: Strength[];
  /** What you see: of your game here, or of the game at a table with other people. */
  view: GameView;
  /** At a table with other people: the table plays the grandmothers and checks your moves. */
  remote: boolean;
  /** Goes up by one whenever a round is dealt, so the table gathers and deals the cards. */
  dealId: number;
  /** The moves of the last two rounds of turns, oldest first. */
  recent: RecentMove[];
  /** The card you play and the cards from the pot you play it on. */
  choice: Choice;
  /** Your last try was refused, and why; cleared when you change your choice. */
  refused: { action: Action; problem: MoveProblem } | null;
  /** There is a game to go back to from the home screen. */
  resumable: boolean;
  /** Makes a move in the game here, for any player. */
  dispatch: (player: number, action: Action) => ApplyError | null;
  toggleCard: (id: CardId) => void;
  clearSelection: () => void;
  /** Makes your move, here or at the table; a move that isn't allowed says why. */
  act: (action: Action) => ApplyError | null;
  nextRound: () => void;
  rematch: () => void;
  /** Starts the game you were playing (null), or a new one against these grandmothers. */
  startGame: (opponents: readonly string[] | null) => void;
  /** Shows your view of a table's game; `send` passes your moves to the table. */
  showTable: (view: GameView, send: (action: Action) => void) => void;
  /** Back to your own game, after leaving a table. */
  leaveTable: () => void;
}

/** Where your moves go at a table. */
let sendToTable: ((action: Action) => void) | null = null;

const saved = loadWippen();
const initial = saved?.state ?? freshGame(["Annie", "Lilianne"]);

function withState(state: GameState) {
  return {
    state,
    view: viewFor(state, ME),
    choice: NOTHING,
    refused: null,
  };
}

function recentOf(view: GameView): RecentMove[] {
  return view.lastMove ? [{ turn: view.turn, move: view.lastMove }] : [];
}

/** The moves so far with the newest one, oldest first: the last two rounds of turns. */
function withMove(recent: RecentMove[], view: GameView): RecentMove[] {
  const keep = 2 * view.players.length - 1;
  return [...recent, ...recentOf(view)].slice(-keep);
}

/** A new round: the cards are gathered and dealt. */
function dealt(state: GameState, dealId: number) {
  const next = withState(state);
  return { ...next, recent: recentOf(next.view), dealId: dealId + 1 };
}

/** Two views that show exactly the same, so the table needn't move. */
const sameView = (a: GameView, b: GameView) =>
  JSON.stringify(a) === JSON.stringify(b);

export const useWippen = create<WippenStore>((set, get) => ({
  ...withState(initial),
  strengths:
    saved?.strengths ?? strengthsOf(initial.players.map((p) => p.name)),
  remote: false,
  recent: [],
  dealId: 0,
  resumable: saved !== null && saved.state.phase !== "match-over",
  dispatch: (player, action) => {
    const { state, recent, choice } = get();
    const result = applyAction(state, player, action);
    if (!result.ok) return result.error;
    const next = withState(result.state);
    set({
      ...next,
      recent: withMove(recent, next.view),
      // What you were thinking about while the others played stays chosen, if it is still there.
      choice: player === ME ? NOTHING : stillThere(next.view, choice),
    });
    return null;
  },
  toggleCard: (id) => {
    const { choice, view } = get();
    if (view.phase !== "playing") return;
    set({ choice: toggled(view, choice, id), refused: null });
  },
  clearSelection: () => set({ choice: NOTHING, refused: null }),
  act: (action) => {
    const { view, remote, dispatch } = get();
    const problem = refusalOf(view, action);
    if (problem) {
      set({ refused: { action, problem } });
      return "illegal-move";
    }
    if (!remote) return dispatch(ME, action);
    if (!sendToTable) return "not-your-turn";
    sendToTable(action);
    set({ choice: NOTHING, refused: null });
    return null;
  },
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
      set({
        choice: NOTHING,
        refused: null,
        // Those moves are from before you left.
        recent: [],
        dealId: get().dealId + 1,
      });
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
    const mine = view.lastMove?.player === view.me;
    set({
      view,
      remote: true,
      recent,
      dealId: before.dealId + (newRound ? 1 : 0),
      choice:
        newRound || (moved && mine) ? NOTHING : stillThere(view, before.choice),
      ...(moved ? { refused: null } : {}),
    });
  },
  leaveTable: () => {
    sendToTable = null;
    const { state, remote, dealId } = get();
    if (!remote) return;
    set({ ...dealt(state, dealId), remote: false });
  },
}));

/** Your choice without the cards that are gone, or that became part of a build. */
export function stillThere(view: GameView, { card, pot }: Choice): Choice {
  const mine = view.players[view.me]?.hand.some((c) => c.id === card);
  const whole = view.pot.filter((s) =>
    s.cards.every((c) => pot.includes(c.id)),
  );
  return {
    card: mine ? card : null,
    pot: whole.flatMap((s) => s.cards.map((c) => c.id)),
  };
}

/**
 * The grandmothers you beat in a finished match: every one who ended with fewer points than
 * you. Nobody is beaten before the match is over.
 */
export function beatenIn(view: GameView): Grandmother[] {
  if (view.phase !== "match-over") return [];
  const mine = view.players[view.me]?.score ?? 0;
  return view.players.flatMap((p, i) =>
    i !== view.me && p.score < mine && isGrandmother(p.name) ? [p.name] : [],
  );
}

useWippen.subscribe((store, before) => {
  // Only your own game is saved, and only when it changed (not for a table's views).
  if (store.state === before.state) return;
  saveWippen({ state: store.state, strengths: store.strengths });
  if (
    store.state.phase === "match-over" &&
    before.state.phase !== "match-over"
  ) {
    useWippenProgress.getState().record(beatenIn(viewFor(store.state, ME)));
  }
});
