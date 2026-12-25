import { createGame, type GameView, viewFor } from "@lutgarden/engine";
import { GAMES, SEATS } from "@lutgarden/table";
import { describe, expect, it } from "vitest";
import {
  beatenIn,
  currentName,
  GRANDMOTHERS,
  MAX_OPPONENTS,
  OPPONENTS,
  randomOpponents,
  STRENGTH_OF,
  strengthFor,
} from "./opponents";

function finished(scores: number[]): GameView {
  const names = ["Jij", "Lut", "Annie", "Janine"].slice(0, scores.length);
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

describe("OPPONENTS", () => {
  it("fits the chairs of each game, with one for you", () => {
    for (const game of GAMES) {
      const { min, max } = OPPONENTS[game];
      expect(SEATS[game]).toContain(min + 1);
      expect(SEATS[game]).toContain(max + 1);
      expect(max).toBeLessThanOrEqual(GRANDMOTHERS.length);
    }
  });
});

describe("currentName", () => {
  it("gives a renamed grandmother her new name, so old saves keep her", () => {
    expect(currentName("Lutgarde")).toBe("Lut");
  });

  it("leaves every other name as it is", () => {
    expect(currentName("Annie")).toBe("Annie");
    expect(currentName("Lut")).toBe("Lut");
    expect(currentName("toString")).toBe("toString");
  });
});

describe("beatenIn", () => {
  it("counts every grandmother with more penalty points than you", () => {
    expect(beatenIn(finished([40, 104, 30, 60]))).toEqual(["Lut", "Janine"]);
  });

  it("doesn't count a tie as beaten", () => {
    expect(beatenIn(finished([50, 50]))).toEqual([]);
  });

  it("counts nobody before the match is over", () => {
    const view = finished([10, 120]);
    expect(beatenIn({ ...view, phase: "round-over" })).toEqual([]);
  });
});

describe("strengthFor", () => {
  it("lets a grandmother alone play at her own strength, Lut as the grandmaster", () => {
    expect(strengthFor(["Janine"], "hard")).toBe("easy");
    expect(strengthFor(["Lut"], "easy")).toBe("master");
  });

  it("uses the chosen strength when more grandmothers sit at the table", () => {
    expect(strengthFor(["Lut", "Janine"], "easy")).toBe("easy");
    expect(strengthFor(["Annie", "Lilianne", "Janine"], "master")).toBe(
      "master",
    );
  });

  it("goes from easy to master in the order the grandmothers are listed", () => {
    expect(GRANDMOTHERS.map((g) => STRENGTH_OF[g])).toEqual([
      "easy",
      "medium",
      "hard",
      "master",
    ]);
    expect(GRANDMOTHERS.at(-1)).toBe("Lut");
  });
});
