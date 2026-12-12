import { describe, expect, it } from "vitest";
import { nextRandom, shuffle } from "./random";

describe("nextRandom", () => {
  it("gives the same numbers for the same seed", () => {
    expect(nextRandom(42)).toEqual(nextRandom(42));
  });

  it("stays between 0 and 1", () => {
    let state = 7;
    for (let i = 0; i < 1000; i++) {
      const [value, next] = nextRandom(state);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      state = next;
    }
  });
});

describe("shuffle", () => {
  it("keeps every item and doesn't change the input", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const [result] = shuffle(items, 123);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...result].sort((a, b) => a - b)).toEqual(items);
  });

  it("is reproducible from the seed", () => {
    expect(shuffle([1, 2, 3, 4, 5], 9)).toEqual(shuffle([1, 2, 3, 4, 5], 9));
  });
});
