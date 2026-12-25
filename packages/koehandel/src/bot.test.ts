import { describe, expect, it } from "vitest";
import { chooseAction, STRENGTHS, type Strength } from "./bot";
import { applyAction, createGame, viewFor } from "./game";
import { type Chooser, playGame, simulate } from "./simulate";
import { act, moneyIds, randomFrom, randomMove, rigged } from "./test-helpers";
import type { Action, GameState, GameView } from "./types";

/** Every strength in turn round the table, starting with another one for every seed. */
const mixed = (count: number, seed: number): Strength[] =>
  Array.from(
    { length: count },
    (_, i) => STRENGTHS[(seed + i) % STRENGTHS.length] as Strength,
  );

/** The money in a player's own hand, as they see it. */
const ownPurse = (view: GameView): number =>
  (view.players[view.me]?.money ?? []).reduce(
    (sum, c) => sum + (c.value ?? 0),
    0,
  );

/** Asks whoever is at turn what they would do. */
const ask = (state: GameState, strength: Strength): Action | null =>
  chooseAction(viewFor(state, state.current), { strength });

/** Freezes everything inside, so changing any of it throws. */
function freeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

/** Walks through a game played at random, which gets into every corner of the rules. */
function wander(
  { seed, count, quick }: { seed: number; count: number; quick: boolean },
  visit: (state: GameState) => void,
): void {
  const random = randomFrom(seed * 31);
  let state = createGame({
    seed,
    playerNames: Array.from({ length: count }, (_, i) => `P${i}`),
    quick,
  });
  while (state.phase === "playing" && state.turn < 1500) {
    visit(state);
    state = act(state, state.current, randomMove(state, random));
  }
}

const tables = [3, 4, 5].flatMap((count) =>
  [false, true].map((quick) => ({ count, quick })),
);

describe("chooseAction", () => {
  it.each(
    tables,
  )("plays whole games by the rules with $count players (quick: $quick)", ({
    count,
    quick,
  }) => {
    // A move that isn't allowed throws. Nobody ever has to show an empty purse.
    const careful: Chooser = (view, options) => {
      const action = chooseAction(view, options);
      if (action?.type === "bid") {
        expect(action.amount % 10).toBe(0);
        expect(action.amount).toBeLessThanOrEqual(ownPurse(view));
      }
      return action;
    };
    for (let seed = 1; seed <= 8; seed++) {
      const result = playGame({
        seed,
        strengths: mixed(count, seed),
        quick,
        choose: careful,
        maxActions: 1000,
      });
      expect(result.finished).toBe(true);
      expect(result.counts.exposures).toBe(0);
    }
  });

  it.each(STRENGTHS)("knows what to do in any position: %s", (strength) => {
    for (const { count, quick } of tables) {
      wander({ seed: count, count, quick }, (state) => {
        const action = ask(state, strength);
        const result = action && applyAction(state, state.current, action);
        if (!result?.ok) {
          const move = `${state.step} ${JSON.stringify(action)}`;
          throw new Error(`${strength}: ${move} at turn ${state.turn}`);
        }
      });
    }
  });

  it.each(
    STRENGTHS,
  )("only goes by its own view, and leaves it alone: %s", (strength) => {
    wander({ seed: 12, count: 4, quick: false }, (state) => {
      if (state.turn % 5 !== 0) return;
      const me = state.current;
      // The same position to this player, with other cards in the deck and the other hands.
      const hidden = [
        ...state.players.flatMap((p, i) => (i === me ? [] : p.money)),
        ...(state.trade && state.trade.from !== me ? state.trade.offer : []),
      ];
      const money = { ...state.money };
      hidden.forEach((id, i) => {
        money[id] = state.money[hidden[hidden.length - 1 - i] as string] ?? 0;
      });
      const animals = { ...state.animals };
      state.deck.forEach((id, i) => {
        const other = state.deck[state.deck.length - 1 - i] as string;
        animals[id] = state.animals[other] ?? "cow";
      });
      const swapped = viewFor({ ...state, money, animals }, me);
      const view = freeze(viewFor(state, me));
      expect(swapped).toEqual(view);
      const action = chooseAction(view, { strength });
      expect(chooseAction(swapped, { strength })).toEqual(action);
    });
  });

  it("waits when someone else has to move", () => {
    const state = createGame({ seed: 1, playerNames: ["A", "B", "C"] });
    for (const strength of STRENGTHS) {
      const waiting = viewFor(state, (state.current + 1) % 3);
      expect(chooseAction(waiting, { strength })).toBeNull();
    }
  });

  it("plays hard when nobody says how well", () => {
    const state = createGame({ seed: 3, playerNames: ["A", "B", "C", "D"] });
    const bidding = act(state, state.current, { type: "auction" });
    const view = viewFor(bidding, bidding.current);
    expect(chooseAction(view)).toEqual(
      chooseAction(view, { strength: "hard" }),
    );
  });

  it.each(STRENGTHS)("pays as little as it can: %s", (strength) => {
    let state = rigged({
      players: [{}, { money: "0 10 10 50 100" }, {}],
      deck: "cow",
    });
    state = act(state, 0, { type: "auction" });
    state = act(state, 1, { type: "bid", amount: 60 });
    state = act(state, 2, { type: "pass" });
    state = act(state, 0, { type: "sell" });
    const action = ask(state, strength);
    expect(action?.type).toBe("pay");
    if (action?.type !== "pay") return;
    expect([...action.cardIds].sort()).toEqual(
      moneyIds(state, 1, "10 50").sort(),
    );
  });

  it.each(
    STRENGTHS,
  )("wants the fourth horse and doesn't want to go broke for a rooster: %s", (strength) => {
    const herds = (animal: string) => [
      { animals: "cow", money: "10 10 50 100" },
      { animals: animal, money: "10 10 10 50 50 100 200 500" },
      { animals: "pig pig", money: "10 10 50 100" },
    ];
    const horse = act(
      rigged({ players: herds("horse horse horse"), deck: "horse pig" }),
      0,
      { type: "auction" },
    );
    expect(ask(horse, strength)?.type).toBe("bid");
    const rooster = act(
      rigged({ players: herds("horse"), deck: "rooster pig cow horse" }),
      0,
      { type: "auction" },
    );
    const bid = ask(rooster, strength);
    expect(bid?.type === "bid" ? bid.amount : 0).toBeLessThanOrEqual(200);
  });

  it("lets someone show an empty purse, at master level", () => {
    let state = rigged({
      players: [
        { animals: "horse horse", money: "50 100 500" },
        { money: "10 10" },
        { money: "10 50" },
      ],
      deck: "horse cow",
    });
    state = act(state, 0, { type: "auction" });
    state = act(state, 1, { type: "bid", amount: 500 });
    // Player 2 needn't go higher than someone who can't pay, nor buy from them.
    expect(ask(state, "master")).toEqual({ type: "pass" });
    state = act(state, 2, { type: "pass" });
    expect(ask(state, "master")).toEqual({ type: "sell" });
  });

  it("only bids what it can pay exactly, at master level", () => {
    const exact: Chooser = (view, options) => {
      const action = chooseAction(view, options);
      if (action?.type === "bid") {
        const sums = new Set([0]);
        for (const { value } of view.players[view.me]?.money ?? []) {
          for (const sum of [...sums]) sums.add(sum + (value ?? 0));
        }
        expect(sums).toContain(action.amount);
      }
      return action;
    };
    playGame({
      seed: 2,
      strengths: ["master", "master", "master"],
      choose: exact,
    });
  });

  it("gives up its last animal when a trade goes on and on", () => {
    // Two, one and one cow: they can go round for ever.
    let state = rigged({
      players: [
        { animals: "cow", money: "0 10 500" },
        { animals: "cow cow", money: "0 10 500" },
        { animals: "cow", money: "0 10 500" },
      ],
    });
    const traded = {
      type: "traded",
      from: 0,
      to: 1,
      animal: "cow",
      stake: 1,
      offer: 10,
      counter: 0,
      offerCards: 1,
      counterCards: 1,
      winner: 0,
    } as const;
    const log = Array.from({ length: 9 }, (_, i) => ({
      seq: i + 1,
      late: false,
      event: traded,
    }));
    state = act({ ...state, current: 1, turnPlayer: 1 }, 1, {
      type: "trade",
      animal: "cow",
      target: 2,
      cardIds: moneyIds(state, 1, "10"),
    });
    for (const strength of STRENGTHS) {
      expect(ask({ ...state, log }, strength)).toEqual({ type: "accept" });
    }
  });
});

describe("the strengths", () => {
  /** How many of the games the first player wins. */
  const share = (games: number, strengths: Strength[], quick = false) => {
    const result = simulate({ games, strengths, quick, seed: 100 });
    expect(result.unfinished).toEqual([]);
    return (result.players[0]?.wins ?? 0) / games;
  };

  it("lets master clearly beat easy", () => {
    // Everyone being equal, it would win a third.
    expect(share(150, ["master", "easy", "easy"])).toBeGreaterThan(0.65);
  });

  it.each([
    ["medium", "easy"],
    ["hard", "medium"],
    ["master", "hard"],
  ] as const)("makes %s stronger than %s", (better, worse) => {
    expect(share(45, [better, worse, worse])).toBeGreaterThan(0.42);
    expect(share(45, [better, worse, worse], true)).toBeGreaterThan(0.42);
  });

  it("keeps the auctions and the game short", () => {
    for (const strength of STRENGTHS) {
      const strengths = Array.from({ length: 4 }, () => strength);
      const { totals, longest } = simulate({ games: 8, strengths });
      expect(totals.bids / totals.auctions).toBeLessThan(4.5);
      expect(longest).toBeLessThan(600);
    }
  });
});
