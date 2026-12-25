import type { MoneyView } from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { clampBid, quickBids } from "./bids";
import { purseText } from "./purse";
import { moneyTiles, nextOf, pickedTotal } from "./tiles";

describe("quickBids", () => {
  it("offers the lowest bid and a few higher ones", () => {
    expect(quickBids(50, 4700, 1000)).toEqual([50, 60, 70, 100, 150]);
  });

  it("never offers more than you have, or more than you may bid", () => {
    expect(quickBids(50, 4700, 90)).toEqual([50, 60, 70]);
    expect(quickBids(50, 60, 1000)).toEqual([50, 60]);
    expect(quickBids(100, 4700, 90)).toEqual([]);
  });
});

describe("clampBid", () => {
  it("keeps an amount a multiple of ten within the limits", () => {
    expect(clampBid(154, 10, 4700)).toBe(150);
    expect(clampBid(-90, 10, 4700)).toBe(10);
    expect(clampBid(9000, 10, 4700)).toBe(4700);
  });
});

describe("purseText", () => {
  it("only tells what others have when you play with help", () => {
    expect(purseText({ amount: 120, sure: true }, false)).toBe("120");
    expect(purseText({ amount: 120, sure: false }, false)).toBe("± 120");
    expect(purseText({ amount: 120, sure: true }, true)).toBe(null);
  });
});

describe("moneyTiles", () => {
  const money: MoneyView[] = [
    { id: "a", value: 50 },
    { id: "b", value: 10 },
    { id: "c", value: 0 },
    { id: "d", value: 10 },
  ];

  it("puts cards of the same value together, from low to high", () => {
    const tiles = moneyTiles(money, ["d"]);
    expect(tiles.map((t) => [t.value, t.ids.length, t.picked.length])).toEqual([
      [0, 1, 0],
      [10, 2, 1],
      [50, 1, 0],
    ]);
  });

  it("picks the next card that isn't picked yet", () => {
    const next = (selected: string[]) => {
      const tile = moneyTiles(money, selected).find((t) => t.value === 10);
      return tile && nextOf(tile);
    };
    expect(next([])).toBe("b");
    expect(next(["b"])).toBe("d");
    expect(next(["b", "d"])).toBe(undefined);
  });

  it("adds up what you picked", () => {
    expect(pickedTotal(moneyTiles(money, ["a", "b", "c"]))).toBe(60);
  });
});
