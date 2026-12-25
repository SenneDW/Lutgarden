import { describe, expect, it } from "vitest";
import { STRENGTHS, type Strength } from "./bot";
import { suggestPayment } from "./money";
import { type Chooser, playGame, seating, simulate } from "./simulate";
import type { MoneyCard } from "./types";

/** Never bids, offers its first card, and takes every offer: a game anyone can predict. */
const passive: Chooser = (view) => {
  const { options } = view;
  const hand = view.players[view.me]?.money ?? [];
  const cardIds = hand.slice(0, 1).map((c) => c.id);
  switch (options.kind) {
    case "wait":
      return null;
    case "choose": {
      const [trade] = options.trades;
      if (options.canAuction || !trade) return { type: "auction" };
      return {
        type: "trade",
        animal: trade.animal,
        target: trade.target,
        cardIds,
      };
    }
    case "bid":
      return { type: "pass" };
    case "decide":
      return { type: "sell" };
    case "pay":
      return { type: "pay", cardIds };
    case "respond":
      return { type: "accept" };
    case "reoffer":
      return { type: "reoffer", cardIds };
  }
};

/** Like `passive`, but "master" bids once in every auction as long as it can pay. */
const eager: Chooser = (view, { strength }) => {
  const { options } = view;
  const hand = (view.players[view.me]?.money ?? []) as MoneyCard[];
  if (options.kind === "pay") {
    return { type: "pay", cardIds: suggestPayment(hand, options.amount) ?? [] };
  }
  if (options.kind === "bid" && strength === "master" && options.min === 10) {
    const purse = hand.reduce((sum, c) => sum + c.value, 0);
    if (purse >= 10) return { type: "bid", amount: 10 };
  }
  return passive(view, {});
};

const three: Strength[] = ["easy", "medium", "master"];

describe("playGame", () => {
  it("counts what happened", () => {
    const { counts, finished, scores, wins } = playGame({
      seed: 4,
      strengths: three,
      choose: passive,
    });
    expect(finished).toBe(true);
    expect(counts).toMatchObject({
      auctions: 40,
      bids: 0,
      free: 40,
      buybacks: 0,
      exposures: 0,
      ties: 0,
    });
    // One action to turn up an animal and two passes; two for each trade.
    expect(counts.actions).toBe(40 * 3 + counts.trades * 2);
    expect(counts.accepted).toBe(counts.trades);
    expect(counts.tradesWon).toBe(counts.trades);
    expect(wins.reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(wins.indexOf(Math.max(...wins))).toBe(
      scores.indexOf(Math.max(...scores)),
    );
  });

  it("auctions half as often in a quick game", () => {
    const { counts } = playGame({
      seed: 4,
      strengths: three,
      quick: true,
      choose: passive,
    });
    expect(counts.auctions).toBe(20);
  });

  it("stops a game that takes too long, without a winner", () => {
    const result = playGame({
      seed: 4,
      strengths: three,
      maxActions: 25,
      choose: passive,
    });
    expect(result.finished).toBe(false);
    expect(result.counts.actions).toBe(25);
    expect(result.wins).toEqual([0, 0, 0]);
  });

  it("says who made a wrong move, and where", () => {
    const cheat: Chooser = () => ({ type: "bid", amount: 5 });
    const sleeper: Chooser = () => null;
    for (const choose of [cheat, sleeper]) {
      expect(() => playGame({ seed: 9, strengths: three, choose })).toThrow(
        /wrong move: choose .*seed 9, turn 1/,
      );
    }
  });
});

describe("seating", () => {
  it("gives everyone each chair once for every deal", () => {
    for (const count of [3, 4, 5]) {
      for (let deal = 0; deal < 10; deal++) {
        const games = Array.from({ length: count }, (_, i) =>
          seating(deal * count + i, count, 1),
        );
        for (let i = 0; i < count; i++) {
          const everyone = Array.from({ length: count }, (_, k) => k);
          expect([...(games[i] ?? [])].sort()).toEqual(everyone);
          expect(games.map((chairs) => chairs[i]).sort()).toEqual(everyone);
        }
      }
    }
  });

  it("changes the neighbours from deal to deal", () => {
    const left = new Set(
      Array.from({ length: 20 }, (_, deal) => {
        const chairs = seating(deal * 4, 4, 1);
        return chairs[(chairs.indexOf(0) + 1) % 4];
      }),
    );
    expect([...left].sort()).toEqual([1, 2, 3]);
  });
});

describe("simulate", () => {
  it("adds up the games per player and per chair", () => {
    const result = simulate({ games: 12, strengths: three, choose: eager });
    expect(result.unfinished).toEqual([]);
    expect(result.players.map((p) => p.strength)).toEqual(three);
    for (const tallies of [result.players, result.seats]) {
      expect(tallies.every((t) => t.games === 12)).toBe(true);
      expect(tallies.reduce((sum, t) => sum + t.wins, 0)).toBeCloseTo(12);
    }
    const average = (tallies: typeof result.players) =>
      tallies.reduce((sum, t) => sum + t.averageScore, 0);
    expect(average(result.players)).toBeCloseTo(average(result.seats));
    expect(result.totals.auctions).toBe(12 * 40);
    expect(result.longest * 12).toBeGreaterThanOrEqual(result.totals.actions);
  });

  it("gives the players their own results, wherever they sat", () => {
    // Only "master" ever buys anything, for next to nothing.
    const { players, totals } = simulate({
      games: 30,
      strengths: three,
      choose: eager,
    });
    expect(totals.bids).toBeGreaterThan(0);
    const [easy, medium, master] = players.map((p) => p.averageScore);
    expect(master).toBeGreaterThan(easy as number);
    expect(master).toBeGreaterThan(medium as number);
  });

  it("is fair for equal players: every chair of a deal gives them the same", () => {
    const { players } = simulate({
      games: 9,
      strengths: ["easy", "easy", "easy"],
      choose: passive,
    });
    const [first] = players;
    for (const p of players) {
      expect(p.wins).toBeCloseTo(first?.wins ?? -1);
      expect(p.averageScore).toBeCloseTo(first?.averageScore ?? -1);
    }
  });

  it("reports games that don't end", () => {
    const { unfinished } = simulate({
      games: 4,
      strengths: three,
      seed: 7,
      maxActions: 10,
      choose: passive,
    });
    expect(unfinished).toEqual([7, 7, 7, 8]);
  });

  it("gives the same numbers for the same seed", () => {
    const setup = { games: 6, strengths: three, seed: 3 };
    expect(simulate(setup)).toEqual(simulate(setup));
  });

  it.each([
    { strengths: ["easy", "medium", "hard"] as Strength[], quick: false },
    { strengths: [...STRENGTHS], quick: true },
    { strengths: [...STRENGTHS, "hard"] as Strength[], quick: false },
  ])("lets the grandmothers finish every game: $strengths", (setup) => {
    const { unfinished, totals } = simulate({ games: 10, ...setup });
    expect(unfinished).toEqual([]);
    expect(totals.trades).toBeGreaterThan(0);
  });
});
