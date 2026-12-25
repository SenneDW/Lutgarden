import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  timeOut,
  tradeOptions,
  turnOptions,
  viewFor,
} from "./game";
import { ALL_MONEY } from "./money";
import {
  act,
  animalsOf,
  moneyIds,
  moneyOf,
  purseOf,
  randomFrom,
  randomMove,
  rigged,
} from "./test-helpers";
import {
  type Action,
  ANIMALS,
  type Animal,
  type GameEvent,
  type GameState,
} from "./types";

const names = (count: number) =>
  Array.from({ length: count }, (_, i) => `P${i}`);

const START = "0 0 10 10 10 10 50";

/** Three players at the start of P0's turn, with starting money and this deck. */
const auctionOf = (deck: string, options: { quick?: boolean } = {}) =>
  rigged({
    players: [{ money: START }, { money: START }, { money: START }],
    deck,
    ...options,
  });

const bid = (state: GameState, player: number, amount: number) =>
  act(state, player, { type: "bid", amount });
const pass = (state: GameState, player: number) =>
  act(state, player, { type: "pass" });
const auction = (state: GameState) =>
  act(state, state.current, { type: "auction" });

const pay = (state: GameState, player: number, cards: string) =>
  act(state, player, {
    type: "pay",
    cardIds: moneyIds(state, player, cards),
  });
const offer = (
  state: GameState,
  player: number,
  target: number,
  animal: Animal,
  cards: string,
) =>
  act(state, player, {
    type: "trade",
    animal,
    target,
    cardIds: moneyIds(state, player, cards),
  });
const counter = (state: GameState, player: number, cards: string) =>
  act(state, player, {
    type: "counter",
    cardIds: moneyIds(state, player, cards),
  });
const reoffer = (state: GameState, player: number, cards: string) =>
  act(state, player, {
    type: "reoffer",
    cardIds: moneyIds(state, player, cards),
  });

const lastEvent = (state: GameState): GameEvent | undefined =>
  state.log.at(-1)?.event;

/** Plays at random until the game is over or `stop` says so. */
function playRandomly(
  start: GameState,
  seed: number,
  each: (state: GameState) => void = () => {},
): GameState {
  const random = randomFrom(seed);
  let state = start;
  for (let i = 0; state.phase === "playing"; i++) {
    if (i > 5000) throw new Error(`No end, seed ${seed}`);
    state = act(state, state.current, randomMove(state, random));
    each(state);
  }
  return state;
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

describe("createGame", () => {
  it.each([3, 4, 5])("gives %i players their starting money", (count) => {
    const state = createGame({ seed: 5, playerNames: names(count) });
    expect(state.players).toHaveLength(count);
    for (let p = 0; p < count; p++) {
      expect(moneyOf(state, p)).toBe(START);
      expect(animalsOf(state, p)).toBe("");
    }
    expect(state.bank).toHaveLength(55 - 7 * count);
    expect(state.step).toBe("choose");
    expect(state.current).toBe(state.turnPlayer);
  });

  it("shuffles four of each animal into the deck", () => {
    const state = createGame({ seed: 5, playerNames: names(3) });
    expect(state.deck).toHaveLength(40);
    for (const animal of ANIMALS) {
      expect(state.deck.filter((id) => state.animals[id] === animal)).toEqual(
        expect.objectContaining({ length: 4 }),
      );
    }
    const other = createGame({ seed: 6, playerNames: names(3) });
    expect(Object.values(other.animals)).not.toEqual(
      Object.values(state.animals),
    );
  });

  it("lets a random player start", () => {
    const starters = new Set<number>();
    for (let seed = 0; seed < 60; seed++) {
      starters.add(createGame({ seed, playerNames: names(5) }).current);
    }
    expect([...starters].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it("refuses fewer than 3 or more than 5 players", () => {
    expect(() => createGame({ seed: 1, playerNames: names(2) })).toThrow();
    expect(() => createGame({ seed: 1, playerNames: names(6) })).toThrow();
  });

  it("only allows an auction at the start", () => {
    const state = createGame({ seed: 5, playerNames: names(4) });
    expect(turnOptions(state, state.current)).toEqual({
      kind: "choose",
      canAuction: true,
      trades: [],
    });
  });
});

describe("an auction", () => {
  it("turns up the top animal and asks the auctioneer's left neighbour first", () => {
    const state = auction(auctionOf("cow pig"));
    expect(state.auction?.cardIds.map((id) => state.animals[id])).toEqual([
      "cow",
    ]);
    expect(state.deck).toHaveLength(1);
    expect(state.step).toBe("bid");
    expect(state.current).toBe(1);
    expect(lastEvent(state)).toEqual({
      type: "auction",
      player: 0,
      animals: ["cow"],
      payout: null,
    });
  });

  it("goes round clockwise until nobody bids higher, never to the auctioneer", () => {
    let state = auction(
      rigged({
        players: [{}, {}, {}, {}].map(() => ({ money: START })),
        deck: "cow",
        current: 2,
      }),
    );
    const order = [state.current];
    state = bid(state, 3, 10);
    order.push(state.current);
    state = bid(state, 0, 20);
    order.push(state.current);
    state = pass(state, 1);
    order.push(state.current);
    state = bid(state, 3, 40);
    order.push(state.current);
    state = pass(state, 0);
    expect(order).toEqual([3, 0, 1, 3, 0]);
    // P1 passed for good and P3 has the highest bid: over to the auctioneer.
    expect(state.step).toBe("decide");
    expect(state.current).toBe(2);
    expect(turnOptions(state, 2)).toEqual({
      kind: "decide",
      amount: 40,
      bidder: 3,
      canBuy: true,
    });
  });

  it("needs a multiple of 10 above the highest bid", () => {
    const state = bid(auction(auctionOf("cow")), 1, 30);
    expect(turnOptions(state, 2)).toEqual({
      kind: "bid",
      min: 40,
      max: ALL_MONEY,
    });
    const wrong = [
      30,
      20,
      0,
      -40,
      45,
      40.5,
      ALL_MONEY + 10,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ];
    for (const amount of wrong) {
      expect(applyAction(state, 2, { type: "bid", amount })).toEqual({
        ok: false,
        error: "illegal-move",
      });
    }
    expect(bid(state, 2, 40).auction?.high).toEqual({ player: 2, amount: 40 });
  });

  it("starts at 10", () => {
    const state = auction(auctionOf("cow"));
    expect(applyAction(state, 1, { type: "bid", amount: 0 }).ok).toBe(false);
    expect(applyAction(state, 1, { type: "bid", amount: 10 }).ok).toBe(true);
  });

  it("gives the animal to the auctioneer for free when nobody bids", () => {
    const state = pass(pass(auction(auctionOf("cow pig")), 1), 2);
    expect(animalsOf(state, 0)).toBe("cow");
    expect(purseOf(state, 0)).toBe(90);
    expect(lastEvent(state)).toEqual({
      type: "free",
      player: 0,
      animals: ["cow"],
    });
    expect(state.step).toBe("choose");
    expect(state.current).toBe(1);
    expect(state.auction).toBeNull();
  });

  it("sells to the highest bidder, who pays the auctioneer", () => {
    let state = pass(bid(auction(auctionOf("cow pig")), 1, 60), 2);
    state = act(state, 0, { type: "sell" });
    expect(state.step).toBe("pay");
    expect(state.current).toBe(1);
    expect(turnOptions(state, 1)).toEqual({ kind: "pay", amount: 60, to: 0 });
    state = pay(state, 1, "10 50");
    expect(animalsOf(state, 1)).toBe("cow");
    expect(moneyOf(state, 1)).toBe("0 0 10 10 10");
    expect(moneyOf(state, 0)).toBe("0 0 10 10 10 10 10 50 50");
    expect(lastEvent(state)).toEqual({
      type: "sold",
      seller: 0,
      buyer: 1,
      buyback: false,
      amount: 60,
      paid: 60,
      animals: ["cow"],
    });
    // The turn goes to the auctioneer's left, whoever bought.
    expect(state.current).toBe(1);
    expect(state.step).toBe("choose");
  });

  it("lets the auctioneer keep the animal by paying the highest bidder", () => {
    let state = bid(pass(auction(auctionOf("cow pig")), 1), 2, 20);
    state = act(state, 0, { type: "buy" });
    expect(state.current).toBe(0);
    expect(turnOptions(state, 0)).toEqual({ kind: "pay", amount: 20, to: 2 });
    state = pay(state, 0, "10 10");
    expect(animalsOf(state, 0)).toBe("cow");
    expect(purseOf(state, 0)).toBe(70);
    expect(purseOf(state, 2)).toBe(110);
    expect(lastEvent(state)).toMatchObject({
      type: "sold",
      seller: 2,
      buyer: 0,
      buyback: true,
      amount: 20,
    });
    expect(state.current).toBe(1);
  });

  it("refuses to buy with money the auctioneer doesn't have", () => {
    const state = pass(bid(auction(auctionOf("cow")), 1, 100), 2);
    expect(turnOptions(state, 0)).toMatchObject({ canBuy: false });
    expect(applyAction(state, 0, { type: "buy" })).toEqual({
      ok: false,
      error: "illegal-move",
    });
  });

  it("gives no change", () => {
    let state = rigged({
      players: [{ money: "10" }, { money: "0 50 100" }, {}],
      deck: "cow",
    });
    state = pass(bid(auction(state), 1, 60), 2);
    state = act(state, 0, { type: "sell" });
    const short = { type: "pay", cardIds: moneyIds(state, 1, "0 50") } as const;
    expect(applyAction(state, 1, short).ok).toBe(false);
    state = pay(state, 1, "100");
    expect(moneyOf(state, 0)).toBe("10 100");
    expect(moneyOf(state, 1)).toBe("0 50");
    expect(lastEvent(state)).toMatchObject({ amount: 60, paid: 100 });
  });
});

describe("bidding more than you have", () => {
  const caught = () => {
    const state = pass(bid(auction(auctionOf("cow pig")), 1, 500), 2);
    return act(state, 0, { type: "sell" });
  };

  it("shows all the money and does the auction over", () => {
    const state = caught();
    expect(lastEvent(state)).toEqual({
      type: "exposed",
      player: 1,
      amount: 500,
      total: 90,
    });
    expect(state.auction).toMatchObject({
      auctioneer: 0,
      high: null,
      passed: [false, false, false],
      exposed: [1],
      payment: null,
    });
    expect(state.step).toBe("bid");
    expect(state.current).toBe(1);
    // The same animal, and nobody lost any money.
    expect(state.auction?.cardIds.map((id) => state.animals[id])).toEqual([
      "cow",
    ]);
    expect(purseOf(state, 1)).toBe(90);
  });

  it("caps that player at what they have", () => {
    const state = caught();
    expect(turnOptions(state, 1)).toEqual({ kind: "bid", min: 10, max: 90 });
    expect(applyAction(state, 1, { type: "bid", amount: 100 }).ok).toBe(false);
    // Someone who wasn't caught can still bluff.
    expect(turnOptions(bid(state, 1, 90), 2)).toMatchObject({ max: ALL_MONEY });
  });

  it("passes over someone who can't bid higher any more", () => {
    let state = bid(caught(), 1, 80);
    state = bid(state, 2, 90);
    // P1 has 90 at most, so the bidding is over.
    expect(state.step).toBe("decide");
    expect(state.auction?.high).toEqual({ player: 2, amount: 90 });
  });

  it("ends even when everyone bluffs", () => {
    let state = pass(caught(), 1);
    state = act(bid(state, 2, 1000), 0, { type: "sell" });
    expect(state.auction?.exposed).toEqual([1, 2]);
    state = bid(bid(state, 1, 80), 2, 90);
    state = act(state, 0, { type: "sell" });
    expect(state.step).toBe("pay");
  });

  it("gives the animal away for free when the only bidder has nothing", () => {
    let state = rigged({ players: [{}, {}, {}], deck: "cow pig" });
    state = act(pass(bid(auction(state), 1, 10), 2), 0, { type: "sell" });
    // P1 can't bid anything now, so P2 is next.
    expect(state.current).toBe(2);
    state = pass(state, 2);
    expect(animalsOf(state, 0)).toBe("cow");
  });

  it("still lets the auctioneer buy at a price nobody can pay", () => {
    let state = rigged({
      players: [{ money: "100" }, { money: "10" }, {}],
      deck: "cow",
    });
    state = act(pass(bid(auction(state), 1, 100), 2), 0, { type: "buy" });
    state = pay(state, 0, "100");
    expect(animalsOf(state, 0)).toBe("cow");
    expect(moneyOf(state, 1)).toBe("10 100");
  });
});

describe("the donkey", () => {
  it("pays everyone 50, 100, 200 and 500, and is auctioned like the others", () => {
    let state = auctionOf("donkey donkey cow donkey donkey");
    const purses = [state.players.map((_, p) => purseOf(state, p))];
    const payouts: (number | null)[] = [];
    while (state.phase === "playing" && state.deck.length > 0) {
      state = auction(state);
      const event = lastEvent(state);
      if (event?.type === "auction") payouts.push(event.payout);
      purses.push(state.players.map((_, p) => purseOf(state, p)));
      expect(state.step).toBe("bid");
      // Nobody bids, so the auctioneer gets it for free.
      state = pass(pass(state, state.current), (state.turnPlayer + 2) % 3);
    }
    expect(payouts).toEqual([50, 100, null, 200, 500]);
    expect(purses.map((p) => p[1])).toEqual([90, 140, 240, 240, 440, 940]);
    expect(purses.every((p) => p.every((sum) => sum === p[0]))).toBe(true);
    expect(state.donkeys).toBe(4);
  });

  it("doesn't pay again when the auction is done over", () => {
    let state = auction(auctionOf("donkey"));
    expect(purseOf(state, 1)).toBe(140);
    state = act(pass(bid(state, 1, 500), 2), 0, { type: "sell" });
    expect(state.auction?.exposed).toEqual([1]);
    expect(purseOf(state, 1)).toBe(140);
    expect(state.donkeys).toBe(1);
  });
});

describe("a quick game", () => {
  it("auctions two animals at a time to one buyer", () => {
    let state = auction(auctionOf("cow pig cat dog", { quick: true }));
    expect(lastEvent(state)).toMatchObject({ animals: ["cow", "pig"] });
    expect(state.deck).toHaveLength(2);
    state = act(pass(bid(state, 1, 50), 2), 0, { type: "sell" });
    state = pay(state, 1, "50");
    expect(animalsOf(state, 1)).toBe("cow pig");
    expect(lastEvent(state)).toMatchObject({ animals: ["cow", "pig"] });
  });

  it("pays out for both donkeys when two turn up together", () => {
    const state = auction(auctionOf("donkey donkey", { quick: true }));
    expect(lastEvent(state)).toMatchObject({ payout: 150 });
    expect(purseOf(state, 2)).toBe(240);
    expect(state.donkeys).toBe(2);
  });

  it("gives both away for free when nobody bids", () => {
    const state = pass(
      pass(auction(auctionOf("cow pig cat cat", { quick: true })), 1),
      2,
    );
    expect(animalsOf(state, 0)).toBe("cow pig");
  });
});

describe("offering a trade", () => {
  it("is possible for every animal two players share", () => {
    const state = rigged({
      players: [
        { animals: "cow cow pig cat cat cat", money: START },
        { animals: "cow cow cat", money: START },
        { animals: "pig pig dog", money: START },
      ],
      deck: "horse",
    });
    expect(tradeOptions(state, 0)).toEqual([
      { animal: "cat", target: 1, stake: 1 },
      { animal: "pig", target: 2, stake: 1 },
      { animal: "cow", target: 1, stake: 2 },
    ]);
    expect(turnOptions(state, 0)).toMatchObject({ canAuction: true });
    expect(tradeOptions(state, 2)).toEqual([
      { animal: "pig", target: 0, stake: 1 },
    ]);
  });

  it("puts the money face down on the table and asks the other", () => {
    let state = rigged({
      players: [
        { animals: "cow", money: START },
        { animals: "cow", money: START },
        {},
      ],
    });
    state = offer(state, 0, 1, "cow", "0 0 10");
    expect(state.step).toBe("respond");
    expect(state.current).toBe(1);
    expect(moneyOf(state, 0)).toBe("10 10 10 50");
    expect(state.trade).toMatchObject({ from: 0, to: 1, attempt: 1, stake: 1 });
    expect(turnOptions(state, 1)).toEqual({
      kind: "respond",
      from: 0,
      animal: "cow",
      stake: 1,
      cards: 3,
    });
  });

  it("needs at least one card, unless you have none", () => {
    const players = [
      { animals: "cow", money: "0" },
      { animals: "cow", money: "10" },
      { animals: "cow", money: "" },
    ];
    const nothing = (target: number): Action => ({
      type: "trade",
      animal: "cow",
      target,
      cardIds: [],
    });
    expect(applyAction(rigged({ players }), 0, nothing(1)).ok).toBe(false);
    const poor = rigged({ players, current: 2 });
    const asked = act(poor, 2, nothing(0));
    expect(asked.step).toBe("respond");
    const refusal: Action = { type: "counter", cardIds: [] };
    expect(applyAction(asked, 0, refusal).ok).toBe(false);
  });
});

describe("answering a trade", () => {
  /** P0 and P1 trade cows, with P2 watching and something left to auction. */
  const farm = (mine: string, theirs: string) =>
    rigged({
      players: [
        { animals: mine, money: "0 0 10 10 50" },
        { animals: theirs, money: "0 10 10 50" },
        { animals: "pig", money: "10" },
      ],
      deck: "horse",
    });

  it("accepting gives the animal to the challenger and the money to the other", () => {
    let state = offer(farm("cow", "cow pig"), 0, 1, "cow", "0 10");
    state = act(state, 1, { type: "accept" });
    expect(animalsOf(state, 0)).toBe("cow cow");
    expect(animalsOf(state, 1)).toBe("pig");
    expect(moneyOf(state, 0)).toBe("0 10 50");
    expect(moneyOf(state, 1)).toBe("0 0 10 10 10 50");
    expect(lastEvent(state)).toEqual({
      type: "accepted",
      from: 0,
      to: 1,
      animal: "cow",
      stake: 1,
      cards: 2,
      amount: 10,
    });
    expect(state.trade).toBeNull();
    expect(state.current).toBe(1);
    expect(state.step).toBe("choose");
  });

  it("a counteroffer swaps the money and the highest offer gets the animal", () => {
    const offered = offer(farm("cow", "cow"), 0, 1, "cow", "0 10");
    const lost = counter(offered, 1, "50");
    expect(animalsOf(lost, 1)).toBe("cow cow");
    expect(animalsOf(lost, 0)).toBe("");
    // Both keep what they got.
    expect(moneyOf(lost, 0)).toBe("0 10 50 50");
    expect(moneyOf(lost, 1)).toBe("0 0 10 10 10");
    expect(lastEvent(lost)).toEqual({
      type: "traded",
      from: 0,
      to: 1,
      animal: "cow",
      stake: 1,
      offer: 10,
      counter: 50,
      offerCards: 2,
      counterCards: 1,
      winner: 1,
    });

    const won = counter(offered, 1, "0");
    expect(animalsOf(won, 0)).toBe("cow cow");
    expect(moneyOf(won, 0)).toBe("0 0 10 50");
    expect(won.current).toBe(1);
  });

  it("is about two animals when both have a pair, otherwise about one", () => {
    const pair = offer(farm("cow cow", "cow cow"), 0, 1, "cow", "10");
    expect(pair.trade?.stake).toBe(2);
    expect(animalsOf(counter(pair, 1, "0"), 0)).toBe("cow cow cow cow");
    expect(animalsOf(counter(pair, 1, "50"), 1)).toBe("cow cow cow cow");

    const three = offer(farm("cow cow cow", "cow"), 0, 1, "cow", "10");
    expect(three.trade?.stake).toBe(1);
    expect(animalsOf(counter(three, 1, "50"), 1)).toBe("cow cow");
    expect(animalsOf(counter(three, 1, "50"), 0)).toBe("cow cow");
  });

  it("after equal offers the challenger offers again", () => {
    let state = offer(farm("cow", "cow"), 0, 1, "cow", "0 10");
    state = counter(state, 1, "10");
    expect(lastEvent(state)).toMatchObject({ winner: null });
    expect(state.step).toBe("reoffer");
    expect(state.current).toBe(0);
    expect(state.trade).toMatchObject({ offer: [], attempt: 2 });
    // The cards did change hands, the animals didn't.
    expect(moneyOf(state, 0)).toBe("0 10 10 50");
    expect(moneyOf(state, 1)).toBe("0 0 10 10 50");
    expect(animalsOf(state, 0)).toBe("cow");
    expect(turnOptions(state, 0)).toEqual({
      kind: "reoffer",
      target: 1,
      animal: "cow",
      stake: 1,
    });
    state = reoffer(state, 0, "50");
    expect(state.step).toBe("respond");
    // The second time everything is possible again: accepting, or offering more.
    expect(animalsOf(act(state, 1, { type: "accept" }), 0)).toBe("cow cow");
    expect(animalsOf(counter(state, 1, "10 50"), 1)).toBe("cow cow");
  });

  it("a second time equal gives the animal to the challenger", () => {
    let state = offer(farm("cow", "cow"), 0, 1, "cow", "10");
    state = reoffer(counter(state, 1, "10"), 0, "50");
    state = counter(state, 1, "50");
    expect(animalsOf(state, 0)).toBe("cow cow");
    expect(purseOf(state, 0)).toBe(70);
    expect(lastEvent(state)).toMatchObject({
      offer: 50,
      counter: 50,
      winner: 0,
    });
    expect(state.current).toBe(1);
  });

  it("counts two empty hands as equal too", () => {
    let state = rigged({
      players: [{ animals: "cow" }, { animals: "cow" }, { animals: "cow" }],
    });
    state = offer(state, 0, 1, "cow", "");
    state = reoffer(counter(state, 1, ""), 0, "");
    state = counter(state, 1, "");
    expect(animalsOf(state, 0)).toBe("cow cow");
  });
});

describe("once every animal is sold", () => {
  it("makes trading compulsory and skips who has nothing to trade", () => {
    let state = rigged({
      players: [
        { animals: "cow cow", money: START },
        { animals: "pig pig pig pig", money: START },
        { money: START },
        { animals: "cow cow dog dog", money: START },
        { animals: "dog dog", money: START },
      ],
    });
    expect(applyAction(state, 0, { type: "auction" })).toEqual({
      ok: false,
      error: "illegal-move",
    });
    expect(turnOptions(state, 0)).toEqual({
      kind: "choose",
      canAuction: false,
      trades: [{ animal: "cow", target: 3, stake: 2 }],
    });
    state = offer(state, 0, 3, "cow", "10");
    state = act(state, 3, { type: "accept" });
    // P1 has a quartet and P2 nothing at all, so P3 is next.
    expect(state.current).toBe(3);
    expect(state.phase).toBe("playing");
    state = act(offer(state, 3, 4, "dog", "10"), 4, { type: "accept" });
    expect(state.phase).toBe("match-over");
  });

  it("can be the same player's turn again", () => {
    let state = rigged({
      players: [
        { animals: "cow cow", money: START },
        { animals: "cow", money: START },
        { animals: "cow", money: START },
      ],
      current: 2,
    });
    // P2 loses its last animal to P1; P0 and P1 are left.
    state = counter(offer(state, 2, 1, "cow", "0"), 1, "10");
    expect(state.current).toBe(0);
    state = act(offer(state, 0, 1, "cow", "0"), 1, { type: "accept" });
    expect(state.phase).toBe("match-over");
  });

  it("ends when every quartet is complete, with the score of the quartets", () => {
    let state = rigged({
      players: [
        { animals: "pig pig dog dog dog dog rooster rooster rooster rooster" },
        { animals: "pig pig cow cow cow cow" },
        {},
      ],
    });
    state = offer(state, 0, 1, "pig", "");
    state = act(state, 1, { type: "accept" });
    expect(state.phase).toBe("match-over");
    const view = viewFor(state, 2);
    expect(view.players.map((p) => p.score)).toEqual([2460, 800, 0]);
    expect(view.players[0]?.quartets).toEqual(["rooster", "dog", "pig"]);
    expect(view.options).toEqual({ kind: "wait" });
    for (const player of [0, 1, 2]) {
      expect(applyAction(state, player, { type: "auction" })).toEqual({
        ok: false,
        error: "game-over",
      });
      expect(timeOut(state, player)).toEqual({ ok: false, error: "game-over" });
    }
  });

  it("goes on while there are animals to auction, whatever the quartets", () => {
    let state = rigged({
      players: [{ animals: "cow cow cow cow" }, {}, {}],
      deck: "pig pig",
    });
    state = pass(pass(auction(state), 1), 2);
    expect(state.current).toBe(1);
    expect(state.phase).toBe("playing");
  });
});

/** One state in every step, with who has to move and moves that are right in it. */
function everyStep(): Record<GameState["step"], GameState> {
  const choose = rigged({
    players: [
      { animals: "cow", money: START },
      { animals: "cow", money: START },
      { animals: "pig", money: START },
    ],
    deck: "horse goat",
  });
  const bidding = auction(choose);
  const decide = pass(bid(bidding, 1, 60), 2);
  const respond = offer(choose, 0, 1, "cow", "0 10");
  return {
    choose,
    bid: bidding,
    decide,
    pay: act(decide, 0, { type: "sell" }),
    respond,
    reoffer: counter(respond, 1, "10"),
  };
}

describe("timeOut", () => {
  const late = (state: GameState) => {
    const result = timeOut(state, state.current);
    if (!result.ok) throw new Error(result.error);
    return result.state;
  };

  it("auctions the top animal", () => {
    const state = late(everyStep().choose);
    expect(state.step).toBe("bid");
    expect(state.log.at(-1)).toMatchObject({
      late: true,
      event: { type: "auction", player: 0 },
    });
  });

  it("offers the lowest card when everything is sold", () => {
    const state = late(
      rigged({
        players: [
          { animals: "cow", money: "10 0 50" },
          { animals: "cow", money: "10" },
          {},
        ],
      }),
    );
    expect(state.trade?.offer.map((id) => state.money[id])).toEqual([0]);
    expect(state.log.at(-1)).toMatchObject({
      late: true,
      event: { type: "offer", from: 0, to: 1 },
    });
  });

  it("passes on a bid", () => {
    const state = late(everyStep().bid);
    expect(state.auction?.passed).toEqual([false, true, false]);
    expect(state.log.at(-1)).toMatchObject({ late: true });
  });

  it("sells, also to someone who can't pay", () => {
    expect(late(everyStep().decide).step).toBe("pay");
    const bluff = pass(bid(auction(auctionOf("cow")), 1, 500), 2);
    const state = late(bluff);
    expect(state.log.at(-1)).toMatchObject({
      late: true,
      event: { type: "exposed", player: 1 },
    });
  });

  it("pays as cheaply as possible", () => {
    const state = late(everyStep().pay);
    expect(moneyOf(state, 1)).toBe("0 0 10 10 10");
    expect(animalsOf(state, 1)).toBe("cow horse");
    expect(state.log.at(-1)).toMatchObject({
      late: true,
      event: { type: "sold", paid: 60 },
    });
  });

  it("accepts an offer", () => {
    const state = late(everyStep().respond);
    expect(animalsOf(state, 0)).toBe("cow cow");
    expect(state.log.at(-1)).toMatchObject({
      late: true,
      event: { type: "accepted" },
    });
  });

  it("offers the lowest card again after equal offers", () => {
    const state = late(everyStep().reoffer);
    expect(state.step).toBe("respond");
    expect(state.trade?.offer.map((id) => state.money[id])).toEqual([0]);
  });

  it("does nothing for someone who doesn't have to move", () => {
    const states = [
      ...Object.values(everyStep()),
      rigged({ players: [{ animals: "cow" }, { animals: "cow" }, {}] }),
    ];
    for (const state of states) {
      for (const player of [0, 1, 2]) {
        if (player === state.current) continue;
        expect(timeOut(state, player)).toEqual({
          ok: false,
          error: "not-your-turn",
        });
      }
    }
  });

  it("finishes a whole game when nobody ever moves", () => {
    for (let seed = 1; seed <= 40; seed++) {
      let state = createGame({
        seed,
        playerNames: names(3 + (seed % 3)),
        quick: seed % 2 === 0,
      });
      for (let i = 0; state.phase === "playing"; i++) {
        if (i > 1000) throw new Error(`No end, seed ${seed}`);
        state = late(state);
      }
      expect(state.log.every((entry) => entry.event.type !== "bid")).toBe(true);
    }
  });
});

describe("refused moves", () => {
  const states = everyStep();
  /** For each step, moves that would be fine right there. */
  const moves: Record<GameState["step"], Action[]> = {
    choose: [
      { type: "auction" },
      {
        type: "trade",
        animal: "cow",
        target: 1,
        cardIds: moneyIds(states.choose, 0, "10"),
      },
    ],
    bid: [{ type: "bid", amount: 70 }, { type: "pass" }],
    decide: [{ type: "sell" }, { type: "buy" }],
    pay: [{ type: "pay", cardIds: moneyIds(states.pay, 1, "10 50") }],
    respond: [
      { type: "accept" },
      { type: "counter", cardIds: moneyIds(states.respond, 1, "10") },
    ],
    reoffer: [
      { type: "reoffer", cardIds: moneyIds(states.reoffer, 0, "10 50") },
    ],
  };
  const steps = Object.keys(states) as GameState["step"][];

  it("allows a move in its own step and in no other", () => {
    for (const step of steps) {
      const state = states[step];
      expect(state.step).toBe(step);
      for (const other of steps) {
        for (const action of moves[other]) {
          const result = applyAction(state, state.current, action);
          if (other === step) expect(result.ok).toBe(true);
          else expect(result).toEqual({ ok: false, error: "illegal-move" });
        }
      }
    }
  });

  it("is only for the player whose move it is", () => {
    for (const step of steps) {
      const state = states[step];
      for (const player of [0, 1, 2, 3, -1, Number.NaN]) {
        if (player === state.current) continue;
        for (const action of moves[step]) {
          expect(applyAction(state, player, action)).toEqual({
            ok: false,
            error: "not-your-turn",
          });
        }
      }
    }
  });

  it("refuses money that isn't yours, unknown money and the same card twice", () => {
    const actions: Partial<
      Record<GameState["step"], (cardIds: string[]) => Action>
    > = {
      choose: (cardIds) => ({
        type: "trade",
        animal: "cow",
        target: 1,
        cardIds,
      }),
      pay: (cardIds) => ({ type: "pay", cardIds }),
      respond: (cardIds) => ({ type: "counter", cardIds }),
      reoffer: (cardIds) => ({ type: "reoffer", cardIds }),
    };
    for (const step of steps) {
      const make = actions[step];
      if (!make) continue;
      const state = states[step];
      const mine = state.players[state.current]?.money ?? [];
      const theirs = state.players[(state.current + 1) % 3]?.money ?? [];
      const fifty = moneyIds(state, state.current, "50");
      const wrong = [
        [...fifty, ...fifty],
        [...mine, mine[0] as string],
        [...mine, theirs[0] as string],
        [...mine, state.bank[0] as string],
        [...mine, "m999"],
        [...mine, "toString"],
        // Another hand's cards as they look from here: only backs.
        ["p1-0"],
        [],
      ];
      for (const cardIds of wrong) {
        expect(applyAction(state, state.current, make(cardIds))).toEqual({
          ok: false,
          error: "illegal-move",
        });
      }
      expect(applyAction(state, state.current, make([...mine])).ok).toBe(true);
    }
  });

  it("refuses to take back the money you just offered", () => {
    const offered = states.respond.trade?.offer ?? [];
    expect(offered).toHaveLength(2);
    expect(
      applyAction(states.respond, 1, { type: "counter", cardIds: offered }),
    ).toEqual({ ok: false, error: "illegal-move" });
  });

  it("refuses trades that don't exist", () => {
    const cardIds = moneyIds(states.choose, 0, "10");
    const wrong = [
      // Yourself, someone without it, nobody at all.
      { animal: "cow", target: 0 },
      { animal: "cow", target: 2 },
      { animal: "cow", target: 3 },
      { animal: "cow", target: -1 },
      { animal: "cow", target: "1" },
      // P2 has the only pig, and unicorns don't exist.
      { animal: "pig", target: 2 },
      { animal: "unicorn", target: 1 },
      { animal: "constructor", target: 1 },
      { animal: undefined, target: 1 },
    ];
    for (const trade of wrong) {
      const action = { type: "trade", cardIds, ...trade } as Action;
      expect(applyAction(states.choose, 0, action)).toEqual({
        ok: false,
        error: "illegal-move",
      });
    }
  });

  it("refuses junk instead of breaking", () => {
    const junk: unknown[] = [
      null,
      undefined,
      0,
      "auction",
      [],
      {},
      { type: "steal" },
      { type: "toString" },
      { type: "bid" },
      { type: "bid", amount: "70" },
      { type: "bid", amount: null },
      { type: "trade", animal: "cow", target: 1 },
      { type: "trade", animal: "cow", target: 1, cardIds: "m1" },
      { type: "pay" },
      { type: "pay", cardIds: null },
      { type: "pay", cardIds: { length: 0 } },
      { type: "counter", cardIds: [null] },
      { type: "counter", cardIds: 5 },
      { type: "reoffer", cardIds: [["m1"]] },
    ];
    for (const step of steps) {
      const state = states[step];
      for (const action of junk) {
        expect(applyAction(state, state.current, action as Action)).toEqual({
          ok: false,
          error: "illegal-move",
        });
      }
    }
  });
});

describe("what others can know of your money", () => {
  const known = (state: GameState, watcher: number, player: number) =>
    viewFor(state, watcher).players[player]?.estimate;

  it("is exact while everything happens in the open", () => {
    let state = auction(auctionOf("donkey cow"));
    state = act(pass(bid(state, 1, 60), 2), 0, { type: "sell" });
    state = pay(state, 1, "10 50");
    expect(known(state, 2, 1)).toEqual({ amount: 80, sure: true });
    expect(known(state, 2, 0)).toEqual({ amount: 200, sure: true });
    expect(known(state, 0, 2)).toEqual({ amount: 140, sure: true });
  });

  const market = () =>
    rigged({
      players: [
        { animals: "cow", money: START },
        { animals: "cow", money: START },
        { animals: "pig", money: START },
      ],
      deck: "horse goat",
    });

  it("is unsure after a trade you weren't in, exact for the two who were", () => {
    let state = counter(offer(market(), 0, 1, "cow", "50"), 1, "10");
    expect(known(state, 2, 0)).toEqual({ amount: 90, sure: false });
    expect(known(state, 2, 1)).toEqual({ amount: 90, sure: false });
    expect(known(state, 0, 1)).toEqual({ amount: 130, sure: true });
    expect(known(state, 1, 0)).toEqual({ amount: 50, sure: true });
    // Public payments still count for what you half know.
    state = auction(state);
    state = act(pass(bid(state, 2, 20), 0), 1, { type: "sell" });
    state = pay(state, 2, "10 10");
    expect(known(state, 2, 1)).toEqual({ amount: 110, sure: false });
  });

  it("is exact again once someone had to show their money", () => {
    let state = act(offer(market(), 0, 1, "cow", "50"), 1, { type: "accept" });
    expect(known(state, 2, 0)).toEqual({ amount: 90, sure: false });
    state = auction(state);
    state = act(bid(pass(state, 2), 0, 300), 1, { type: "sell" });
    expect(lastEvent(state)).toMatchObject({ type: "exposed", total: 40 });
    expect(known(state, 2, 0)).toEqual({ amount: 40, sure: true });
    expect(known(state, 2, 1)).toEqual({ amount: 90, sure: false });
  });

  it("stays exact when the first offers were equal: nobody's total changed", () => {
    let state = counter(offer(market(), 0, 1, "cow", "50"), 1, "10 10 10 10");
    // 50 against 40: not equal.
    expect(known(state, 2, 0)?.sure).toBe(false);
    state = counter(offer(market(), 0, 1, "cow", "0 10"), 1, "10");
    expect(state.step).toBe("reoffer");
    expect(known(state, 2, 0)).toEqual({ amount: 90, sure: true });
    expect(known(state, 2, 1)).toEqual({ amount: 90, sure: true });
    // The second offer is hidden again.
    state = act(reoffer(state, 0, "50"), 1, { type: "accept" });
    expect(known(state, 2, 0)?.sure).toBe(false);
  });

  it("still counts an offer on the table as the challenger's", () => {
    const state = offer(market(), 0, 1, "cow", "50");
    expect(known(state, 1, 0)).toEqual({ amount: 90, sure: true });
    expect(known(state, 0, 0)).toEqual({ amount: 40, sure: true });
  });
});

describe("whole games", () => {
  const start = (seed: number) =>
    createGame({
      seed,
      playerNames: names(3 + (seed % 3)),
      quick: seed % 2 === 0,
    });

  it("end with every quartet complete and no card lost on the way", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const over = playRandomly(start(seed), seed, (state) => {
        const cards = [
          ...state.players.flatMap((p) => p.money),
          ...state.bank,
          ...(state.trade?.offer ?? []),
        ];
        const herd = [
          ...state.players.flatMap((p) => p.animals),
          ...state.deck,
          ...(state.auction?.cardIds ?? []),
        ];
        expect([cards.length, new Set(cards).size]).toEqual([55, 55]);
        expect([herd.length, new Set(herd).size]).toEqual([40, 40]);
      });
      expect(over.deck).toEqual([]);
      expect(over.donkeys).toBe(4);
      const { players } = viewFor(over, 0);
      expect(players.flatMap((p) => p.quartets).sort()).toEqual(
        [...ANIMALS].sort(),
      );
      expect(players.every((p) => p.animals.length % 4 === 0)).toBe(true);
    }
  });

  it("always leave the player at turn something to do", () => {
    for (let seed = 1; seed <= 30; seed++) {
      playRandomly(start(seed), seed, (state) => {
        if (state.phase !== "playing") return;
        const options = turnOptions(state, state.current);
        expect(options.kind).toBe(state.step);
        if (options.kind === "choose") {
          expect(options.canAuction || options.trades.length > 0).toBe(true);
        }
        if (options.kind === "bid") {
          expect(options.max).toBeGreaterThanOrEqual(options.min);
        }
      });
    }
  });

  it("are the same for the same seed and moves", () => {
    const once = playRandomly(start(11), 3);
    expect(playRandomly(start(11), 3)).toEqual(once);
    expect(playRandomly(start(14), 3)).not.toEqual(once);
  });

  it("never change the state they came from", () => {
    for (let seed = 1; seed <= 12; seed++) {
      playRandomly(deepFreeze(start(seed)), seed, (state) => {
        deepFreeze(state);
        if (state.phase === "playing") timeOut(state, state.current);
        for (let p = 0; p < state.players.length; p++) viewFor(state, p);
      });
    }
  });

  it("survive being saved and loaded at any moment", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const random = randomFrom(seed);
      let state = start(seed);
      while (state.phase === "playing") {
        const loaded = JSON.parse(JSON.stringify(state)) as GameState;
        expect(loaded).toEqual(state);
        const move = randomMove(state, random);
        const next = act(state, state.current, move);
        expect(act(loaded, state.current, move)).toEqual(next);
        state = next;
      }
    }
  });

  it("number the turns and the notes one by one, and forget old notes", () => {
    let turn = 1;
    let seq = 0;
    playRandomly(start(8), 8, (state) => {
      expect(state.turn).toBe(++turn);
      const seqs = state.log.map((entry) => entry.seq);
      const last = seqs.at(-1) ?? 0;
      expect(seqs).toEqual(seqs.map((_, i) => last - seqs.length + 1 + i));
      // Selling is only noted once it is paid, so not every turn has a note.
      expect(last).toBeGreaterThanOrEqual(seq);
      expect(seqs.length).toBeLessThanOrEqual(40);
      seq = last;
    });
  });
});
