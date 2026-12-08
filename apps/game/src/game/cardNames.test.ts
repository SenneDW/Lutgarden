import { describe, expect, it } from "vitest";
import { ranksBetween } from "./cardNames";

describe("ranksBetween", () => {
  it("lists the ranks between, the short way round", () => {
    expect(ranksBetween(4, 10)).toEqual([5, 6, 7, 8, 9]);
    expect(ranksBetween(10, 4)).toEqual([9, 8, 7, 6, 5]);
    expect(ranksBetween(12, 2)).toEqual([13, 1]);
    expect(ranksBetween(2, 12)).toEqual([1, 13]);
  });

  it("has nothing between neighbours or the same rank", () => {
    expect(ranksBetween(4, 5)).toEqual([]);
    expect(ranksBetween(13, 1)).toEqual([]);
    expect(ranksBetween(7, 7)).toEqual([]);
  });

  it("counts upward when both ways are as long", () => {
    expect(ranksBetween(1, 7)).toEqual([2, 3, 4, 5, 6]);
  });
});
