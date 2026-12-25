import {
  type Action,
  type ApplyError,
  applyAction,
  type CardId,
  createGame,
  type GameState,
  type GameView,
  type Strength,
  suggestPayment,
  type TradeOption,
  viewFor,
} from "@lutgarden/koehandel";
import { create } from "zustand";
import {
  type Grandmother,
  isGrandmother,
  STRENGTH_OF,
  useKoehandelProgress,
} from "../opponents";
import { markPlayed } from "../save";
import { useGame } from "../store";

/** The player at this device, in a game against the grandmothers. */
export const ME = 0;
export const MY_NAME = "Jij";

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now();
}

/** Every grandmother plays Koehandel at her own level, from Janine to Lut. */
function strengthsOf(names: readonly string[]): Strength[] {
  return names.map((name) =>
    isGrandmother(name) ? STRENGTH_OF[name] : "medium",
  );
}

function freshGame(opponents: readonly string[], quick: boolean): GameState {
  return createGame({
    seed: randomSeed(),
    playerNames: [MY_NAME, ...opponents],
    quick,
  });
}

interface KoehandelStore {
  /** Your game against the grandmothers here; it stays as it was while you play at a table. */
  state: GameState;
  /** How well each player plays in that game (yours is unused). */
  strengths: Strength[];
  /** What you see: of your game here, or of the game at a table with other people. */
  view: GameView;
  /** At a table with other people: the table plays the grandmothers and checks your moves. */
  remote: boolean;
  /** Goes up by one whenever a game starts or is shown again, so the table is laid anew. */
  dealId: number;
  /** The money cards you picked in your hand. */
  selected: CardId[];
  /** The trade you are making an offer for, at the start of your turn. */
  trade: TradeOption | null;
  /** Your move is on its way to the table: nothing to choose until the table answers. */
  sending: boolean;
  /** There is a game to go back to from the home screen. */
  resumable: boolean;
  /** Makes a move in the game here, for any player. */
  dispatch: (player: number, action: Action) => ApplyError | null;
  /** Your own move: here, or sent to the table. */
  act: (action: Action) => ApplyError | null;
  toggleCard: (id: CardId) => void;
  setSelected: (ids: CardId[]) => void;
  chooseTrade: (trade: TradeOption | null) => void;
  /** Starts the game you were playing (null), or a new one against these grandmothers. */
  startGame: (opponents: readonly string[] | null, quick?: boolean) => void;
  rematch: () => void;
  /** Shows your view of a table's game; `send` passes your moves to the table. */
  showTable: (view: GameView, send: (action: Action) => void) => void;
  /** Back to your own game, after leaving a table. */
  leaveTable: () => void;
}

const KEY = "lutgarden:koehandel";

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
    // A damaged save must not take the whole site down: better a new game.
    viewFor(saved.state as GameState, ME);
    return saved as Saved;
  } catch {
    return null;
  }
}

function save(saved: Saved): void {
  markPlayed("koehandel");
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the game still works, it just won't resume.
  }
}

/** Where your moves go at a table. */
let sendToTable: ((action: Action) => void) | null = null;

const saved = load();
const initial = saved?.state ?? freshGame(["Lilianne", "Annie"], false);

/**
 * What is chosen when a new step starts: nothing, except that when you have to pay, the cards
 * that give away the least are already picked.
 */
export function freshChoice(view: GameView) {
  const { options } = view;
  let selected: CardId[] = [];
  if (options.kind === "pay") {
    const cards = (view.players[view.me]?.money ?? []).flatMap((c) =>
      c.value === null ? [] : [{ id: c.id, value: c.value }],
    );
    selected = suggestPayment(cards, options.amount) ?? [];
  }
  return { selected, trade: null, sending: false };
}

/** How long to wait for the table's answer before you can try again (ms). */
const ANSWER_MS = 3000;
let answerTimer: ReturnType<typeof setTimeout> | undefined;

export const useKoehandel = create<KoehandelStore>((set, get) => ({
  state: initial,
  strengths:
    saved?.strengths ?? strengthsOf(initial.players.map((p) => p.name)),
  view: viewFor(initial, ME),
  remote: false,
  dealId: 0,
  ...freshChoice(viewFor(initial, ME)),
  resumable: saved !== null && saved.state.phase !== "match-over",
  dispatch: (player, action) => {
    const result = applyAction(get().state, player, action);
    if (!result.ok) return result.error;
    const { state } = result;
    const view = viewFor(state, ME);
    // At a table you look at that game, not at this one.
    set(get().remote ? { state } : { state, view, ...freshChoice(view) });
    return null;
  },
  act: (action) => {
    if (!get().remote) return get().dispatch(ME, action);
    if (!sendToTable || get().sending) return "not-your-turn";
    sendToTable(action);
    // Your choice stays as it is until the table shows the move, or for when it refuses.
    set({ sending: true });
    clearTimeout(answerTimer);
    answerTimer = setTimeout(() => set({ sending: false }), ANSWER_MS);
    return null;
  },
  toggleCard: (id) => {
    const { selected, view } = get();
    if (selected.includes(id)) {
      set({ selected: selected.filter((s) => s !== id) });
    } else if (view.players[view.me]?.money.some((c) => c.id === id)) {
      set({ selected: [...selected, id] });
    }
  },
  setSelected: (selected) => set({ selected }),
  chooseTrade: (trade) => set({ trade, selected: [] }),
  startGame: (opponents, quick = false) => {
    const dealId = get().dealId + 1;
    if (opponents) {
      const state = freshGame(opponents, quick);
      const view = viewFor(state, ME);
      set({
        state,
        view,
        strengths: strengthsOf(state.players.map((p) => p.name)),
        resumable: true,
        dealId,
        ...freshChoice(view),
      });
    } else {
      set({ dealId, ...freshChoice(get().view) });
    }
    useGame.setState({ screen: "game" });
  },
  rematch: () => {
    const { state } = get();
    const names = state.players.map((p) => p.name).slice(1);
    get().startGame(names, state.quick);
  },
  showTable: (view, send) => {
    sendToTable = send;
    const before = get();
    const fresh = !before.remote || before.view.phase === "match-over";
    set({
      view,
      remote: true,
      dealId: before.dealId + (fresh && view.phase === "playing" ? 1 : 0),
      // The same turn again (someone voted, say): what you picked stays picked.
      ...(fresh || before.view.turn !== view.turn ? freshChoice(view) : {}),
    });
  },
  leaveTable: () => {
    sendToTable = null;
    const { state, remote, dealId } = get();
    if (!remote) return;
    const view = viewFor(state, ME);
    set({ view, remote: false, dealId: dealId + 1, ...freshChoice(view) });
  },
}));

/**
 * The grandmothers you beat in a finished game: every one with fewer points than you (more is
 * better here). Nobody is beaten before the game is over.
 */
export function beatenIn(view: GameView): Grandmother[] {
  if (view.phase !== "match-over") return [];
  const mine = view.players[view.me]?.score ?? 0;
  return view.players.flatMap((p, i) =>
    i !== view.me && p.score < mine && isGrandmother(p.name) ? [p.name] : [],
  );
}

useKoehandel.subscribe((store, before) => {
  if (store.state === before.state) return;
  save({ state: store.state, strengths: store.strengths });
  if (
    store.state.phase === "match-over" &&
    before.state.phase !== "match-over"
  ) {
    useKoehandelProgress.getState().record(beatenIn(viewFor(store.state, ME)));
  }
});
