import {
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  legalMoves,
  mySituation,
  startNextRound,
  viewFor,
} from "@lutgarden/wippen";
import { beforeEach, describe, expect, it, vi } from "vitest";

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => kept.set(key, value),
  removeItem: (key: string) => kept.delete(key),
});

const { ME, strengthsOf, useWippen } = await import("./store");
const { loadWippen } = await import("../save");
const { useWippenProgress } = await import("../opponents");
const store = () => useWippen.getState();

/** Plays on with the bots until it is your turn, or the round is over. */
function toMyTurn() {
  while (store().state.phase === "playing" && store().state.current !== ME) {
    const { state } = store();
    const action = chooseAction(viewFor(state, state.current), {
      strength: "easy",
    });
    if (!action || store().dispatch(state.current, action))
      throw new Error("the bot got stuck");
  }
}

describe("your own game", () => {
  beforeEach(() => {
    if (store().remote) store().leaveTable();
    store().startGame(["Annie"]);
    toMyTurn();
  });

  it("is saved after every move, with how well each of them plays", () => {
    const now = mySituation(store().view);
    const [move] = now ? legalMoves(now) : [];
    if (!move) throw new Error("no moves");
    expect(store().act(move)).toBeNull();
    expect(loadWippen()).toEqual({
      state: store().state,
      strengths: strengthsOf(["Jij", "Annie"]),
    });
  });

  it("ignores a save of another version", () => {
    const { state, strengths } = store();
    kept.set(
      "lutgarden:wippen",
      JSON.stringify({ state: { ...state, version: 2 }, strengths }),
    );
    expect(loadWippen()).toBeNull();
  });

  it("refuses a move that isn't allowed, says why, and keeps your choice", () => {
    const id = store().view.players[ME]?.hand[0]?.id ?? "";
    store().toggleCard(id);
    const { turn } = store().view;
    expect(store().act({ type: "take", cardId: id, potIds: [] })).toBe(
      "illegal-move",
    );
    expect(store().refused?.problem).toBe("no-match");
    expect(store().view.turn).toBe(turn);
    expect(store().choice.card).toBe(id);
    store().toggleCard(id);
    expect(store().refused).toBeNull();
  });

  it("deals the next round, and counts who you beat at the end", () => {
    const { dealId } = store();
    let rounds = 0;
    while (store().state.phase !== "match-over") {
      toMyTurn();
      if (store().state.phase === "round-over") {
        store().nextRound();
        rounds++;
      } else if (store().state.phase === "playing") {
        const action = chooseAction(store().view, { strength: "master" });
        if (!action || store().act(action)) throw new Error("you got stuck");
      }
    }
    expect(store().dealId).toBe(dealId + rounds);
    const [mine = 0, hers = 0] = store().view.players.map((p) => p.score);
    expect(useWippenProgress.getState().beaten.includes("Annie")).toBe(
      mine > hers,
    );
  });
});

describe("at a table", () => {
  const names = ["An", "Bea", "Cis"];
  const step = (state: GameState): GameState => {
    if (state.phase !== "playing") return startNextRound(state);
    const action = chooseAction(viewFor(state, state.current), {
      strength: "easy",
    });
    const result = action && applyAction(state, state.current, action);
    if (!result?.ok) throw new Error("the bot got stuck");
    return result.state;
  };

  it("deals once a round, and keeps your own game apart", () => {
    const own = store().state;
    let state = createGame({ seed: 3, playerNames: names });
    const show = () => store().showTable(viewFor(state, 1), () => {});
    show();
    const { dealId } = store();
    show();
    expect(store().dealId).toBe(dealId);
    while (state.round === 1) {
      state = step(state);
      show();
    }
    expect(store().dealId).toBe(dealId + 1);
    expect(store().state).toBe(own);
    store().leaveTable();
    expect(store().view.players[ME]?.name).toBe(own.players[ME]?.name);
  });
});
