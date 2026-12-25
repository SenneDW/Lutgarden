import {
  type Action,
  applyAction,
  createGame,
  type GameState,
  viewFor,
} from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { koehandelSounds } from "./koehandelSounds";

/** A game of three in which the first animal under the hammer is no donkey. */
function start(): GameState {
  for (let seed = 1; ; seed++) {
    const state = createGame({ seed, playerNames: ["An", "Bea", "Cis"] });
    const top = state.deck.at(-1);
    if (top && state.animals[top] !== "donkey") return state;
  }
}

/** The state after a move of whoever has to act, and what player 0 hears of it. */
function play(state: GameState, action: Action) {
  const result = applyAction(state, state.current, action);
  if (!result.ok) throw new Error(result.error);
  return {
    state: result.state,
    heard: koehandelSounds(viewFor(state, 0), viewFor(result.state, 0)),
  };
}

describe("koehandelSounds", () => {
  it("knocks for a pass and lets the hammer fall for an animal nobody wants", () => {
    const auction = play(start(), { type: "auction" });
    expect(auction.heard).toEqual([]);
    const first = play(auction.state, { type: "pass" });
    expect(first.heard).toEqual(["knock"]);
    expect(play(first.state, { type: "pass" }).heard).toEqual(["hammer"]);
  });

  it("lets the hammer fall when the animal is sold, and coins when it is paid", () => {
    const auction = play(start(), { type: "auction" });
    const bid = play(auction.state, { type: "bid", amount: 10 });
    expect(bid.heard).toEqual([]);
    const pass = play(bid.state, { type: "pass" });
    const sold = play(pass.state, { type: "sell" });
    expect(sold.heard).toEqual(["hammer"]);
    const buyer = sold.state.players[sold.state.current];
    const card = buyer?.money.find((id) => sold.state.money[id] === 10);
    const paid = play(sold.state, { type: "pay", cardIds: [card as string] });
    expect(paid.heard).toEqual(["coins"]);
  });

  it("plays every sound once when a table tells about several moves together", () => {
    const from = play(start(), { type: "auction" }).state;
    const first = play(from, { type: "pass" }).state;
    const both = play(first, { type: "pass" }).state;
    expect(koehandelSounds(viewFor(from, 0), viewFor(both, 0))).toEqual([
      "hammer",
    ]);
  });

  it("is silent when nothing new happened", () => {
    const { state } = play(start(), { type: "auction" });
    expect(koehandelSounds(viewFor(state, 0), viewFor(state, 0))).toEqual([]);
  });
});
