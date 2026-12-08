import { describe, expect, it } from "vitest";
import { MAX_ROUND_POINTS, penaltyPoints } from "./score";
import type { Card } from "./types";

const spade = (rank: Card["rank"]): Card => ({ suit: "spades", rank });
const heart = (rank: Card["rank"]): Card => ({ suit: "hearts", rank });

describe("penaltyPoints", () => {
  it("is 0 for an empty hand", () => {
    expect(penaltyPoints([])).toBe(0);
  });

  it("counts every non-spade card as 1, whatever its rank", () => {
    expect(penaltyPoints([heart(13), { suit: "clubs", rank: 7 }])).toBe(2);
  });

  it("counts a single spade at its rank, without doubling", () => {
    expect(penaltyPoints([heart(7), spade(5)])).toBe(6);
  });

  it("values the jack, queen and king of spades at 10, like the ten", () => {
    expect(penaltyPoints([spade(10)])).toBe(10);
    expect(penaltyPoints([spade(11)])).toBe(10);
    expect(penaltyPoints([spade(12)])).toBe(10);
    expect(penaltyPoints([spade(13)])).toBe(10);
  });

  it("doubles the total for every spade after the first", () => {
    // The example from the rules: 1 + 3 + 2 + 1 = 7, three spades → × 4.
    expect(penaltyPoints([heart(7), spade(3), spade(2), spade(1)])).toBe(28);
    expect(penaltyPoints([spade(2), spade(3)])).toBe(10);
    expect(penaltyPoints([spade(1), spade(2), spade(4)])).toBe(28);
  });

  it("never costs more than 50 in one round", () => {
    expect(MAX_ROUND_POINTS).toBe(50);
    // 1 + 2 + 3 + 4 = 10, four spades → × 8 = 80, capped.
    expect(penaltyPoints([spade(1), spade(2), spade(3), spade(4)])).toBe(50);
    // A heer and a dame: 10 + 10 = 20 × 2 = 40, under the cap.
    expect(penaltyPoints([spade(13), spade(12)])).toBe(40);
    expect(penaltyPoints([spade(13), spade(12), spade(11)])).toBe(50);
    // Many plain cards are capped too.
    const many = Array.from({ length: 60 }, () => heart(9));
    expect(penaltyPoints(many)).toBe(50);
  });
});
