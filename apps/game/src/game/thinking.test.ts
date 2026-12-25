import type { Action } from "@lutgarden/engine";
import type { GameEvent, LogEntry } from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import {
  koehandelThinkingTime,
  MAX_THINKING_MS,
  QUICK_BID_MS,
  QUICK_MS,
  thinkingTime,
} from "./thinking";

const play = (cards: number): Action => ({
  type: "play",
  cardIds: Array.from({ length: cards }, (_, i) => `c${i}`),
});
const jump: Action = { type: "jump", cardId: "c0" };
const pass: Action = { type: "pass" };

describe("thinkingTime", () => {
  it("is always quick with thinking time off", () => {
    for (const action of [play(1), play(5), jump, pass]) {
      expect(thinkingTime(action, false, () => 0.9)).toBe(QUICK_MS);
    }
  });

  it("takes a moment for every move, with some variation", () => {
    const slow = thinkingTime(play(1), true, () => 0);
    const slower = thinkingTime(play(1), true, () => 0.99);
    expect(slow).toBeGreaterThan(QUICK_MS);
    expect(slower).toBeGreaterThan(slow);
  });

  it("thinks longer about more cards and about a jump than about passing", () => {
    const at = (action: Action) => thinkingTime(action, true, () => 0.5);
    expect(at(play(3))).toBeGreaterThan(at(play(1)));
    expect(at(jump)).toBeGreaterThan(at(play(1)));
    expect(at(pass)).toBeLessThan(at(play(1)));
  });

  it("never thinks longer than the limit", () => {
    expect(thinkingTime(play(12), true, () => 0.99)).toBe(MAX_THINKING_MS);
  });
});

describe("koehandelThinkingTime", () => {
  /** An auction with this many bids so far. */
  const auction = (bids: number): LogEntry[] => {
    const events: GameEvent[] = [
      { type: "auction", player: 0, animals: ["cow"], payout: null },
    ];
    for (let i = 1; i <= bids; i++) {
      events.push({ type: "bid", player: i % 3, amount: i * 10 });
    }
    return events.map((event, seq) => ({ seq, late: false, event }));
  };
  const bid = (bids: number, thinking = true, luck = 0.5) =>
    koehandelThinkingTime(
      { type: "bid", amount: 10 },
      auction(bids),
      thinking,
      () => luck,
    );

  it("bids quickly, and thinks longer about everything else", () => {
    expect(bid(2, true, 0)).toBe(700);
    expect(bid(2, true, 1)).toBe(1400);
    for (const luck of [0, 0.99]) {
      const ms = koehandelThinkingTime({ type: "sell" }, [], true, () => luck);
      expect(ms).toBeGreaterThanOrEqual(1500);
      expect(ms).toBeLessThanOrEqual(3000);
    }
  });

  it("pays an agreed price without thinking it over again", () => {
    const pay = (thinking: boolean) =>
      koehandelThinkingTime(
        { type: "pay", cardIds: [] },
        auction(3),
        thinking,
        () => 1,
      );
    expect(pay(true)).toBe(1400);
    expect(pay(false)).toBe(QUICK_BID_MS);
  });

  it("leaves a moment to see the animal before the first bid", () => {
    expect(bid(0)).toBeGreaterThan(bid(1) + 500);
    expect(bid(0, false)).toBeGreaterThan(bid(1, false) + 500);
  });

  it("speeds up in a long auction, to half the time at most", () => {
    expect(bid(9)).toBeLessThan(bid(4));
    expect(bid(38)).toBe(Math.round(bid(4) / 2));
  });

  it("has its own quick pace with thinking time off", () => {
    expect(bid(3, false)).toBe(QUICK_BID_MS);
    expect(koehandelThinkingTime({ type: "sell" }, [], false)).toBe(QUICK_MS);
  });
});
