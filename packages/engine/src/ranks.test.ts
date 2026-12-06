import { describe, expect, it } from "vitest";
import { jumpPenalty, rankDistance } from "./ranks";
import { ACE, JACK, KING, QUEEN, type Rank } from "./types";

describe("rankDistance", () => {
  it("counts plain steps between ranks", () => {
    expect(rankDistance(4, 5)).toBe(1);
    expect(rankDistance(9, 7)).toBe(2);
    expect(rankDistance(2, 8)).toBe(6);
  });

  it("wraps from king to ace to 2", () => {
    expect(rankDistance(KING, ACE)).toBe(1);
    expect(rankDistance(ACE, 2)).toBe(1);
    expect(rankDistance(JACK, ACE)).toBe(3);
  });

  it("takes the shortest way round, so it never exceeds 6", () => {
    expect(rankDistance(QUEEN, 2)).toBe(3);
    expect(rankDistance(2, 9)).toBe(6);
    for (let a = 1; a <= 13; a++) {
      for (let b = 1; b <= 13; b++) {
        const d = rankDistance(a as Rank, b as Rank);
        expect(d).toBeLessThanOrEqual(6);
        expect(d).toBe(rankDistance(b as Rank, a as Rank));
      }
    }
  });
});

describe("jumpPenalty", () => {
  it("is 1 with the same suit, however far the jump", () => {
    expect(
      jumpPenalty({ suit: "clubs", rank: 2 }, { suit: "clubs", rank: 8 }),
    ).toBe(1);
  });

  it("is 2 for a jump of up to 5 ranks with another suit", () => {
    expect(
      jumpPenalty({ suit: "clubs", rank: 2 }, { suit: "hearts", rank: 7 }),
    ).toBe(2);
    // The example from the rules: Q to 2 is 3 ranks the short way round.
    expect(
      jumpPenalty(
        { suit: "diamonds", rank: QUEEN },
        { suit: "spades", rank: 2 },
      ),
    ).toBe(2);
  });

  it("is 3 for a jump of more than 5 ranks with another suit", () => {
    // The example from the rules: 2 to 8 is 6 ranks.
    expect(
      jumpPenalty({ suit: "clubs", rank: 2 }, { suit: "hearts", rank: 8 }),
    ).toBe(3);
  });
});
