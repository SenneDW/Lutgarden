import { describe, expect, it } from "vitest";
import {
  ALL_MONEY,
  DONKEY_PAYOUTS,
  MONEY_COUNTS,
  START_MONEY,
  scoreOf,
  suggestPayment,
  sumOf,
} from "./money";
import { animals, money, randomFrom } from "./test-helpers";
import { ANIMALS, MONEY_VALUES, type MoneyCard } from "./types";

/** Money cards "0", "1", ... with these values. */
const hand = (text: string): MoneyCard[] =>
  money(text).map((value, i) => ({ id: String(i), value }));

/** What the suggested cards are worth, from low to high; null when it isn't enough. */
function suggested(text: string, amount: number): number[] | null {
  const cards = hand(text);
  const ids = suggestPayment(cards, amount);
  if (!ids) return null;
  expect(new Set(ids).size).toBe(ids.length);
  return ids
    .map((id) => cards.find((c) => c.id === id)?.value ?? Number.NaN)
    .sort((a, b) => a - b);
}

describe("the money cards", () => {
  it("are 55 cards, together 4700", () => {
    const counts = MONEY_VALUES.map((value) => MONEY_COUNTS[value]);
    expect(counts.reduce((a, b) => a + b)).toBe(55);
    expect(
      MONEY_VALUES.reduce<number>((sum, v) => sum + v * MONEY_COUNTS[v], 0),
    ).toBe(ALL_MONEY);
  });

  it("are enough to start with five players and pay out every donkey", () => {
    for (const value of MONEY_VALUES) {
      const each = [...START_MONEY, ...DONKEY_PAYOUTS].filter(
        (v) => v === value,
      );
      expect(each.length * 5).toBeLessThanOrEqual(MONEY_COUNTS[value]);
    }
  });
});

describe("suggestPayment", () => {
  it("pays exactly when it can", () => {
    expect(suggested("0 0 10 10 10 10 50", 70)).toEqual([10, 10, 50]);
  });

  it("gives away as little as possible when it can't", () => {
    expect(suggested("50 100 200", 60)).toEqual([100]);
    expect(suggested("10 50 50 200", 70)).toEqual([50, 50]);
  });

  it("keeps small change when a bigger card pays the same", () => {
    expect(suggested("10 10 10 10 10 50 50", 50)).toEqual([50]);
  });

  it("never adds a bluff card", () => {
    expect(suggested("0 0 0 10", 10)).toEqual([10]);
  });

  it("is null when there isn't enough, and empty when nothing is due", () => {
    expect(suggested("0 10 50", 70)).toBeNull();
    expect(suggested("", 10)).toBeNull();
    expect(suggested("0 10", 0)).toEqual([]);
  });

  it("finds the best payment, compared with trying everything", () => {
    const random = randomFrom(7);
    for (let round = 0; round < 200; round++) {
      const cards = Array.from({ length: 1 + Math.floor(random() * 9) }, () =>
        String(MONEY_VALUES[Math.floor(random() * MONEY_VALUES.length)]),
      ).join(" ");
      const values = money(cards);
      const amount = 10 + 10 * Math.floor(random() * 80);
      let best: { sum: number; count: number } | null = null;
      for (let mask = 1; mask < 1 << values.length; mask++) {
        const picked = values.filter((_, i) => mask & (1 << i));
        const sum = picked.reduce<number>((a, b) => a + b, 0);
        if (sum < amount) continue;
        const count = picked.length;
        if (
          !best ||
          sum < best.sum ||
          (sum === best.sum && count < best.count)
        ) {
          best = { sum, count };
        }
      }
      const found = suggested(cards, amount);
      expect(
        found && {
          sum: found.reduce((a, b) => a + b, 0),
          count: found.length,
        },
      ).toEqual(best);
    }
  });

  it("is quick with all the money of the game in one hand", () => {
    const all = MONEY_VALUES.flatMap((value) =>
      Array.from({ length: MONEY_COUNTS[value] }, () => value),
    ).join(" ");
    const cards = hand(all);
    const ids = suggestPayment(cards, 2340) ?? [];
    expect(sumOf(cards.filter((c) => ids.includes(c.id)))).toBe(2340);
  });
});

describe("scoreOf", () => {
  const four = (text: string) => animals(text).flatMap((a) => [a, a, a, a]);

  it("multiplies the sum of the quartets by their number", () => {
    expect(scoreOf(four("pig dog rooster"))).toEqual({
      quartets: ["rooster", "dog", "pig"],
      sum: 820,
      total: 2460,
    });
    expect(scoreOf(four("cow")).total).toBe(800);
  });

  it("gives nothing for animals without the whole quartet", () => {
    expect(scoreOf(animals("horse horse horse")).total).toBe(0);
    expect(
      scoreOf([...four("cat"), ...animals("horse horse horse cow")]),
    ).toEqual({ quartets: ["cat"], sum: 90, total: 90 });
    expect(scoreOf([]).total).toBe(0);
  });

  it("adds up to 3850 times ten for someone with everything", () => {
    expect(scoreOf(four(ANIMALS.join(" "))).total).toBe(38_500);
  });
});
