import { describe, expect, it } from "vitest";
import { type Bluffer, planBluff } from "./bluff";

/** Someone to whom the animals are worth `prize`, and every bit of money what it says. */
const bluffer = (amounts: number[], prize: number): Bluffer => ({
  amounts,
  winning: (net) => prize - net,
  losing: (net) => net,
});

const likeliest = (odds: number[]) => odds.indexOf(Math.max(...odds));

describe("planBluff", () => {
  it("gives the odds of every amount", () => {
    const { odds } = planBluff(
      bluffer([0, 50, 100, 150], 100),
      bluffer([0, 60, 110], 100),
      { asks: true, again: true },
    );
    expect(odds).toHaveLength(4);
    expect(odds.every((p) => p >= 0)).toBe(true);
    expect(odds.reduce((a, b) => a + b)).toBeCloseTo(1);
  });

  it("isn't predictable when both can outbid each other", () => {
    const amounts = [0, 20, 40, 60, 80, 100];
    const { odds } = planBluff(bluffer(amounts, 80), bluffer(amounts, 80), {
      asks: true,
      again: true,
    });
    expect(odds.filter((p) => p > 0.05).length).toBeGreaterThan(1);
  });

  it("outbids someone who has too little to answer", () => {
    const { odds, value } = planBluff(
      bluffer([0, 10, 60, 200], 500),
      bluffer([0, 20, 50], 500),
      { asks: true, again: true },
    );
    expect(likeliest(odds)).toBe(2);
    expect(value).toBeGreaterThan(400);
  });

  it("takes the money for an animal it has no use for", () => {
    const { odds } = planBluff(
      bluffer([0, 100, 200], 0),
      bluffer([50, 150], 500),
      { asks: false, again: false },
    );
    expect(likeliest(odds)).toBe(0);
  });

  it("knows that the challenger wins the second equal offers", () => {
    const broke = () => bluffer([0], 100);
    const settle = (asks: boolean, again: boolean) =>
      planBluff(broke(), broke(), { asks, again }).value;
    expect(settle(true, false)).toBeCloseTo(100);
    expect(settle(false, false)).toBeCloseTo(0);
    expect(settle(true, true)).toBeCloseTo(50);
  });
});
