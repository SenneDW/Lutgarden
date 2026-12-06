import type { Action } from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import { MAX_THINKING_MS, QUICK_MS, thinkingTime } from "./thinking";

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
