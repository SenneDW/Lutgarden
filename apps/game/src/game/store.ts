import {
  type Action,
  type ApplyError,
  type ApplyOptions,
  applyAction,
  type CardId,
  createGame,
  type GameState,
  type GameView,
  isValidSequence,
  type LastMove,
  type Strength,
  startNextRound,
  viewFor,
} from "@lutgarden/engine";
import { create } from "zustand";
import { beatenIn, strengthFor, useProgress } from "./opponents";
import { loadGame, loadStrength, saveGame, saveStrength } from "./save";
import { isJump, toggleSelection } from "./selection";
import { type Level, useSettings } from "./settings";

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
function recentOf(game: GameState | GameView): RecentMove[] {
  return game.lastMove ? [{ turn: game.turn, move: game.lastMove }] : [];
}

/**
 * After a move: the last two rounds of moves. At your turn you see what the others did since
 * your turn before last, and your own move in between: every note stays for two of your turns.
 */
function withMove(
  recent: RecentMove[],
  game: GameState | GameView,
): RecentMove[] {
  if (!game.lastMove) return [];
  const keep = Math.max(1, 2 * game.players.length - 1);
  const before = game.lastMove.kind === "redeal" ? [] : recent;
  return [...before, { turn: game.turn, move: game.lastMove }].slice(-keep);
}

interface GameStore {
  /** Your game against the grandmothers here; it stays as it was while you play at a table. */
  state: GameState;
  /** How well the grandmothers play in that game. */
  strength: Strength;
  /** What the table shows: your game here, or your view of the game at a table. */
  view: GameView;
  /** The view is a table's: the table plays the grandmothers and checks your moves. */
  remote: boolean;
  /**
   * Playing here against the grandmothers, or at a table with other people. Like `tableLevel`
   * and `screen` this holds for every game of the café, not only for Lutgarde.
   */
  mode: "local" | "table";
  /** At a table, its level, which counts instead of your own setting. */
  tableLevel: Level | null;
  /** The home screen with the menu, or the table. */
  screen: "home" | "game";
  /** There is a game to go back to from the home screen. */
  resumable: boolean;
  /** Goes up by one whenever the cards are dealt (again), so the table can show it. */
  dealId: number;
  /** The moves of the last two rounds, oldest first, so you can follow every grandmother. */
  recent: RecentMove[];
  /** The cards you have chosen to put down, in order. */
  selected: CardId[];
  /** Applies a move; returns the reason when the move isn't allowed. */
  dispatch: (
    player: number,
    action: Action,
    options?: ApplyOptions,
  ) => ApplyError | null;
  /**
   * Your last try to open was refused: the cards you chose don't fit the start card. Cleared as
   * soon as you change your choice.
   */
  openingRefused: boolean;
  /** Chooses a hand card, or takes it back. */
  toggleCard: (id: CardId) => void;
  clearSelection: () => void;
  /**
   * Puts the chosen cards down: a play, or a jump with the one chosen card. In standard mode
   * the game knows which one it is beforehand. In hard mode, as at a real table, you just put
   * them down and the rules decide: cards that fit are a play, and only when the first card
   * doesn't fit is it a jump (see `applyAction`). Except while opening: then only cards that
   * fit go down, and other cards are refused.
   */
  playSelection: () => ApplyError | null;
  pass: () => ApplyError | null;
  nextRound: () => void;
  /** A new game against the same grandmothers. */
  rematch: () => void;
  /**
   * Leaves the home screen: with the game you were playing (null), or a new one. `strength`
   * counts when more than one grandmother sits at the table; one alone plays at her own.
   */
  startGame: (opponents: readonly string[] | null, strength?: Strength) => void;
  goHome: () => void;
  /**
   * You sit at a table, whichever game it plays: its level counts, and the game is on the
   * screen while `playing`. Not while it waits for players, or while a grandmother plays for you.
   */
  sitAtTable: (level: Level, playing: boolean) => void;
  /** You left the table: back to the menu and your own settings. */
  getUp: () => void;
  /** Shows your view of a table's Lutgarde; `send` passes your moves to the table. */
  showTable: (view: GameView, send: (action: Action) => void) => void;
  /** Back to your own Lutgarde, when no table shows you one any more. */
  leaveTable: () => void;
}

/** Where your moves go at a table. */
let sendToTable: ((action: Action) => void) | null = null;

const saved = loadGame();
const initial = saved ?? freshGame(["Lut"]);
/** A game saved before the strengths: each grandmother alone at her own, more at "hard". */
const initialStrength =
  (saved && loadStrength()) ?? strengthFor(opponentsOf(initial), "hard");

function withState(state: GameState) {
  return {
    state,
    view: viewFor(state, ME),
    selected: [],
    openingRefused: false,
    recent: recentOf(state),
  };
}

/** Hard mode plays like a real table: your moves aren't checked before you make them. */
const isHard = (): boolean =>
  (useGame.getState().tableLevel ?? useSettings.getState().level) === "hard";
const myMoveOptions = (): ApplyOptions => (isHard() ? { unchecked: true } : {});

/** Hard mode, from the table you are at or else from your settings. */
export function useHard(): boolean {
  const table = useGame((s) => s.tableLevel);
  const own = useSettings((s) => s.level);
  return (table ?? own) === "hard";
}

/** Two views that show exactly the same, so the table needn't move. */
const sameView = (a: GameView, b: GameView) =>
  JSON.stringify(a) === JSON.stringify(b);

export const useGame = create<GameStore>((set, get) => ({
  ...withState(initial),
  strength: initialStrength,
  remote: false,
  mode: "local",
  tableLevel: null,
  screen: "home",
  resumable: saved !== null && saved.phase !== "match-over",
  dealId: 0,
  dispatch: (player, action, options) => {
    const result = applyAction(get().state, player, action, options);
    if (!result.ok) return result.error;
    const next = result.state;
    const redealt = next.lastMove?.kind === "redeal";
    set({
      ...withState(next),
      recent: withMove(get().recent, next),
      dealId: get().dealId + (redealt ? 1 : 0),
    });
    return null;
  },
  toggleCard: (id) => {
    const { view, selected } = get();
    set({
      selected: toggleSelection(view, selected, id, isHard()),
      openingRefused: false,
    });
  },
  clearSelection: () => set({ selected: [], openingRefused: false }),
  playSelection: () => {
    const { view, selected } = get();
    if (selected.length === 0) return "illegal-move";
    const jumping = !isHard() && isJump(view, selected);
    if (!jumping && !opens(view, selected)) {
      set({ openingRefused: true });
      return "illegal-move";
    }
    return move(
      jumping
        ? { type: "jump", cardId: selected[0] as CardId }
        : { type: "play", cardIds: selected },
    );
  },
  pass: () => move({ type: "pass" }),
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
  startGame: (opponents, strength = "medium") =>
    set({
      ...(opponents
        ? {
            ...withState(freshGame(opponents)),
            strength: strengthFor(opponents, strength),
          }
        : { selected: [] }),
      screen: "game",
      resumable: true,
      dealId: get().dealId + 1,
    }),
  goHome: () => set({ screen: "home", selected: [] }),
  sitAtTable: (tableLevel, playing) =>
    set({ mode: "table", tableLevel, screen: playing ? "game" : "home" }),
  getUp: () => set({ mode: "local", tableLevel: null, screen: "home" }),
  showTable: (game, send) => {
    sendToTable = send;
    const before = get();
    const prev = before.remote ? before.view : null;
    if (prev && sameView(prev, game)) return;
    // A new round, a new match at the same table, or the first view of this table's game:
    // the cards are dealt.
    const newRound =
      !prev || game.round !== prev.round || prev.phase === "match-over";
    const moved = prev !== null && game.turn !== prev.turn;
    const redealt = moved && game.lastMove?.kind === "redeal";
    let recent = before.recent;
    if (newRound) recent = recentOf(game);
    else if (moved) recent = withMove(before.recent, game);
    set({
      remote: true,
      view: game,
      recent,
      selected: moved || newRound ? [] : before.selected,
      openingRefused: moved || newRound ? false : before.openingRefused,
      dealId: before.dealId + (newRound || redealt ? 1 : 0),
    });
  },
  leaveTable: () => {
    sendToTable = null;
    const { state, remote, dealId } = get();
    if (!remote) return;
    set({ ...withState(state), remote: false, dealId: dealId + 1 });
  },
}));

/** Makes your move: here in your own game, or by sending it to the table. */
function move(action: Action): ApplyError | null {
  const { remote, dispatch } = useGame.getState();
  if (!remote) return dispatch(ME, action, myMoveOptions());
  if (!sendToTable) return "not-your-turn";
  sendToTable(action);
  useGame.setState({ selected: [] });
  return null;
}

useGame.subscribe((store, before) => {
  // Only your own game is saved, and only when it changed (not for a table's views).
  if (store.state !== before.state) {
    saveGame(store.state);
    saveStrength(store.strength);
  }
  // A match just ended: every grandmother with more penalty points than you is beaten.
  if (
    store.state.phase === "match-over" &&
    before.state.phase !== "match-over"
  ) {
    useProgress.getState().record(beatenIn(store.view));
  }
});

/**
 * Whether these cards may go down now, as far as the opening goes: while opening only cards
 * that fit the start card, in that order. Outside the opening anything goes (a mistake there is
 * a jump), so this is true.
 */
function opens(view: GameView, selected: readonly CardId[]): boolean {
  if (view.phase !== "opening") return true;
  const top = view.discardPile.at(-1)?.face;
  const hand = view.players[view.me]?.hand ?? [];
  const cards = selected.map((id) => hand.find((c) => c.id === id)?.face);
  if (!top || cards.some((c) => !c)) return false;
  return isValidSequence(top, cards as NonNullable<(typeof cards)[number]>[]);
}
