import { createGame, type GameView, viewFor } from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import {
  beatenIn,
  GRANDMOTHERS,
  MAX_OPPONENTS,
  randomOpponents,
} from "./opponents";

function finished(scores: number[]): GameView {
  const names = ["Jij", "Lutgarde", "Annie", "Janine"].slice(0, scores.length);
  const state = createGame({ seed: 3, playerNames: names });
  return viewFor({ ...state, phase: "match-over", scores }, 0);
}

describe("randomOpponents", () => {
  it("picks different grandmothers, at most three", () => {
    for (let count = 1; count <= 4; count++) {
      const picked = randomOpponents(count);
      expect(picked).toHaveLength(Math.min(count, MAX_OPPONENTS));
      expect(new Set(picked).size).toBe(picked.length);
      for (const name of picked) expect(GRANDMOTHERS).toContain(name);
    }
  });

  it("follows the random numbers it is given", () => {
    expect(randomOpponents(2, () => 0)).toEqual(randomOpponents(2, () => 0));
  });
});

describe("beatenIn", () => {
  it("counts every grandmother with more penalty points than you", () => {
    expect(beatenIn(finished([40, 104, 30, 60]))).toEqual([
      "Lutgarde",
      "Janine",
    ]);
  });

  it("doesn't count a tie as beaten", () => {
    expect(beatenIn(finished([50, 50]))).toEqual([]);
  });

  it("counts nobody before the match is over", () => {
    const view = finished([10, 120]);
    expect(beatenIn({ ...view, phase: "round-over" })).toEqual([]);
  });
});
