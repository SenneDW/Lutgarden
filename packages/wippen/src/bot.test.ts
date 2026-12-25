import { describe, expect, it } from "vitest";
import { chooseAction, STRENGTHS } from "./bot";
import { viewFor } from "./game";
import { simulate } from "./simulate";
import { build, type PotCode, setup, take } from "./test-helpers";

const STOCK = "Kh Kd Ks Kc Qh Qd Qs Qc";

/** What player 0 does with this hand, against one other with four cards. */
function choice(
  hand: string,
  pot: PotCode[],
  strength: (typeof STRENGTHS)[number],
) {
  const state = setup({ hands: [hand, "6h 6d 9s 8s"], pot, stock: STOCK });
  return chooseAction(viewFor(state, 0), { strength });
}

describe("the grandmothers", () => {
  it("wait for their turn", () => {
    const state = setup({ hands: ["5h", "6h"], pot: ["5c"] });
    expect(chooseAction(viewFor(state, 1))).toBeNull();
  });

  it("decide the same for the same view", () => {
    for (const strength of STRENGTHS) {
      const go = () =>
        choice("5h 7h 2d 3c", ["5c", "2c", "Jd", "4d"], strength);
      expect(go()).toEqual(go());
    }
  });

  it("easy takes one card of the same rank and misses the rest", () => {
    expect(choice("7h Jh", ["7c", "3c", "4c"], "easy")).toEqual(
      take("7h", "7c"),
    );
  });

  it("medium takes as many cards as it can", () => {
    expect(choice("7h Jh", ["7c", "3c", "4c", "9d"], "medium")).toEqual(
      take("7h", "7c", "3c", "4c"),
    );
  });

  it("hard rather has the ten of diamonds than two other cards", () => {
    const pot = ["10d", "4c", "5c", "Jd"];
    expect(choice("10h 9h", pot, "hard")).toEqual(take("10h", "10d"));
    expect(choice("10h 9h", pot, "medium")).toEqual(take("9h", "4c", "5c"));
  });

  it("master builds when that brings more than taking", () => {
    const pot: PotCode[] = ["As", "2s", "Jd"];
    expect(choice("7h 10d 8c", pot, "master")).toEqual(
      build(10, "7h", "As", "2s"),
    );
  });

  // 1080 whole matches: seconds on a quiet computer, more when every package tests at once.
  it(
    "each beats the one before, one against one and with four",
    {
      timeout: 60_000,
    },
    () => {
      for (let i = 1; i < STRENGTHS.length; i++) {
        const weaker = STRENGTHS[i - 1] ?? "easy";
        const stronger = STRENGTHS[i] ?? "master";
        for (const strengths of [
          [weaker, stronger],
          [weaker, weaker, weaker, stronger],
        ]) {
          // With four, one win in four is fair: that takes more games to tell from luck.
          const games = 60 * strengths.length;
          const { players } = simulate({ games, strengths, seed: 11 });
          const fair = games / strengths.length;
          expect(players.at(-1)?.wins).toBeGreaterThan(fair * 1.1);
        }
      }
    },
  );
});
