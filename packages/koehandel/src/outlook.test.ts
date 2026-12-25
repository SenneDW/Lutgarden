import { describe, expect, it } from "vitest";
import { viewFor } from "./game";
import { kindOf, Outlook } from "./outlook";
import { rigged } from "./test-helpers";
import type { GameState } from "./types";

/** Quartets of everything but horses and cows, for someone who doesn't matter. */
const OTHERS = [
  "rooster",
  "goose",
  "cat",
  "dog",
  "sheep",
  "goat",
  "donkey",
  "pig",
]
  .flatMap((animal) => [animal, animal, animal, animal])
  .join(" ");

const outlookOf = (state: GameState, me = 0, watchful = true) =>
  new Outlook(viewFor(state, me), watchful);

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

describe("Outlook", () => {
  it("divides the chances to win over the players", () => {
    const state = rigged({
      players: [
        { animals: "cow cow", money: "50" },
        { animals: "cow", money: "50" },
        { animals: "rooster", money: "50" },
      ],
      deck: "cow horse horse pig",
    });
    const [most = 0, some = 0, least = 0] = outlookOf(state).now();
    expect(most + some + least).toBeCloseTo(1);
    expect(most).toBeGreaterThan(some);
    expect(some).toBeGreaterThan(least);
  });

  it("is better with more money", () => {
    const state = rigged({
      players: [
        { animals: "horse horse cow cow", money: "500" },
        { animals: "horse horse cow cow", money: "50" },
        { animals: OTHERS, money: "500" },
      ],
    });
    const [rich = 0, poor = 0] = outlookOf(state).now();
    expect(rich).toBeGreaterThan(1.5 * poor);
  });

  it("sees what a deal does for everyone, without making it", () => {
    const state = rigged({
      players: [
        { animals: "horse horse horse", money: "100" },
        { animals: "horse cow", money: "100" },
        { animals: "cow", money: "100" },
      ],
      deck: "cow cow",
    });
    const outlook = outlookOf(state);
    const before = outlook.now();
    const horse = [kindOf("horse")];
    const won = outlook.after(horse, 0, 1, 50, true);
    const lost = outlook.after(horse, 1, 0, 50, true);
    expect(won[0]).toBeGreaterThan(before[0] ?? 0);
    expect(lost[0]).toBeLessThan(before[0] ?? 0);
    expect(lost[1]).toBeGreaterThan(before[1] ?? 0);
    // Cheaper is better.
    expect(outlook.after(horse, 0, 1, 10, true)[0]).toBeGreaterThan(
      won[0] ?? 0,
    );
    expect(outlook.now()).toEqual(before);
  });

  it("goes by the multiplying: a rooster is worth more to whoever has a horse", () => {
    const state = rigged({
      players: [
        { animals: "horse horse horse horse rooster rooster", money: "50" },
        { animals: "goose goose goose goose rooster rooster", money: "50" },
        { animals: OTHERS.replace(/(rooster|goose) /g, ""), money: "50" },
      ],
      deck: "cow cow cow cow",
    });
    // Only its own points count here, not who wins.
    const outlook = outlookOf(state, 0, false);
    const roosters = [kindOf("rooster"), kindOf("rooster")];
    const gain = (player: number, other: number) =>
      (outlook.after(roosters, player, other, 0, true)[player] ?? 0) -
      (outlook.now()[player] ?? 0);
    expect(gain(0, 1)).toBeGreaterThan(2 * gain(1, 0));
  });

  it("trusts an estimate less after a trade nobody saw the amounts of", () => {
    const state = rigged({
      players: [{ money: "50" }, { money: "100" }, { money: "500" }],
      deck: "cow",
    });
    expect(outlookOf(state).purses).toEqual([50, 100, 500]);
    const unsure = {
      ...state,
      estimates: state.estimates.map((row) =>
        row.map((known, i) => ({ ...known, sure: i === 0 })),
      ),
    };
    expect(outlookOf(unsure).purses).toEqual([50, 200, 400]);
  });

  it("asks what comes next by how many there are left", () => {
    const outlook = outlookOf(
      rigged({
        players: [
          { animals: "rooster rooster rooster goose goose goose" },
          { animals: "cat cat cat cat dog dog dog dog sheep sheep sheep" },
          { animals: "goat goat goat goat donkey donkey donkey donkey" },
          { animals: "pig pig pig pig cow cow cow cow horse horse" },
        ],
      }),
    );
    const horse = kindOf("horse");
    // Two horses against one rooster, one goose and one sheep.
    expect(outlook.expectNext((kind) => (kind === horse ? 1 : 0))).toBeCloseTo(
      2 / 5,
    );
    expect(sum(outlook.now())).toBeCloseTo(1);
  });
});
