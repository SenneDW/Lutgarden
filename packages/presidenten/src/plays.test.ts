import { describe, expect, it } from "vitest";
import {
  ACE_POWER,
  type HandCard,
  isValidPlay,
  legalPlays,
  playOf,
  power,
} from "./plays";
import { cards } from "./test-helpers";

function hand(text: string): HandCard[] {
  return cards(text).map((card, i) => ({ id: `h${i}`, card }));
}

describe("power", () => {
  it("runs from 3 (lowest) to ace (highest)", () => {
    expect(power(3)).toBe(0);
    expect(power(10)).toBe(7);
    expect(power(11)).toBe(8);
    expect(power(13)).toBe(10);
    expect(power(1)).toBe(11);
  });

  it("puts a 2 on its own above the ace", () => {
    expect(power(2)).toBeGreaterThan(power(1));
  });
});

describe("playOf and isValidPlay", () => {
  it("takes one or more cards of the same rank", () => {
    expect(playOf(cards("7h"))).toEqual({ count: 1, power: 4 });
    expect(playOf(cards("7h 7s 7c"))).toEqual({ count: 3, power: 4 });
    expect(playOf(cards("7h 8h"))).toBeNull();
    expect(playOf([])).toBeNull();
  });

  it("lets 2s stand in for the rank they join", () => {
    expect(playOf(cards("9h 2c"))).toEqual({ count: 2, power: 6 });
    expect(playOf(cards("2s Kd 2h"))).toEqual({ count: 3, power: 10 });
    expect(playOf(cards("9h 2c 10d"))).toBeNull();
  });

  it("counts a play of only 2s as aces", () => {
    expect(playOf(cards("2s 2h"))).toEqual({ count: 2, power: ACE_POWER });
  });

  it("allows any valid play when leading", () => {
    expect(isValidPlay(cards("3c 3d 3h 3s"), null)).toBe(true);
    expect(isValidPlay(cards("3c 4d"), null)).toBe(false);
  });

  it("needs the same number of cards with equal or higher power when following", () => {
    const pairOfNines = { count: 2, power: power(9) };
    expect(isValidPlay(cards("9c 9d"), pairOfNines)).toBe(true);
    expect(isValidPlay(cards("Jc Jd"), pairOfNines)).toBe(true);
    expect(isValidPlay(cards("8c 8d"), pairOfNines)).toBe(false);
    expect(isValidPlay(cards("Jc"), pairOfNines)).toBe(false);
    expect(isValidPlay(cards("Jc Jd Jh"), pairOfNines)).toBe(false);
    expect(isValidPlay(cards("Qc 2d"), pairOfNines)).toBe(true);
    expect(isValidPlay(cards("2c 2d"), pairOfNines)).toBe(true);
  });

  it("lets 2s match a pair of aces, but nothing beats them", () => {
    const aces = { count: 2, power: ACE_POWER };
    expect(isValidPlay(cards("2c 2d"), aces)).toBe(true);
    expect(isValidPlay(cards("Ac 2d"), aces)).toBe(true);
    expect(isValidPlay(cards("Kc 2d"), aces)).toBe(false);
  });
});

describe("legalPlays", () => {
  it("lists every distinct lead, weakest first", () => {
    const plays = legalPlays(hand("5c 5d 2h Ks"), null);
    const shapes = plays.map((p) => [p.natural, p.count, p.wilds]);
    expect(shapes).toEqual([
      [5, 1, 0],
      [5, 2, 0],
      [5, 2, 1],
      [5, 3, 1],
      [13, 1, 0],
      [13, 2, 1],
      [null, 1, 1],
    ]);
  });

  it("only lists plays that fit when following", () => {
    const plays = legalPlays(hand("5c 5d 2h Ks 9h"), {
      count: 2,
      power: power(6),
    });
    expect(plays.map((p) => [p.natural, p.wilds])).toEqual([
      [9, 1],
      [13, 1],
    ]);
    for (const p of plays) {
      const chosen = hand("5c 5d 2h Ks 9h").filter((h) =>
        p.cardIds.includes(h.id),
      );
      expect(
        isValidPlay(
          chosen.map((h) => h.card),
          { count: 2, power: power(6) },
        ),
      ).toBe(true);
    }
  });

  it("finds nothing when nothing fits", () => {
    expect(legalPlays(hand("5c 9d"), { count: 2, power: 0 })).toEqual([]);
  });
});
