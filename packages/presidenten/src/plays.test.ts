import { describe, expect, it } from "vitest";
import {
  ACE_POWER,
  cardPower,
  type HandCard,
  isValidPlay,
  JOKER_POWER,
  legalPlays,
  playOf,
  power,
} from "./plays";
import { card, cards } from "./test-helpers";
import type { Play } from "./types";

/** Whether these cards may go down out of a hand that has a 4 left besides. */
const valid = (text: string, toBeat: Play | null) =>
  isValidPlay(cards(text), toBeat, cards(`${text} 4h`));

function hand(text: string): HandCard[] {
  return cards(text).map((card, i) => ({ id: `h${i}`, card }));
}

describe("power", () => {
  it("runs from 3 (lowest) to ace (highest)", () => {
    expect(power(3)).toBe(0);
    expect(power(10)).toBe(7);
    expect(power(11)).toBe(8);
    expect(power(13)).toBe(10);
    expect(power(1)).toBe(11);
  });

  it("puts a 2 on its own above the ace", () => {
    expect(power(2)).toBeGreaterThan(power(1));
  });

  it("puts a joker above everything", () => {
    expect(cardPower(card("*r"))).toBeGreaterThan(cardPower(card("2c")));
    expect(cardPower(card("*b"))).toBe(cardPower(card("*r")));
  });
});

describe("playOf and isValidPlay", () => {
  it("takes one or more cards of the same rank", () => {
    expect(playOf(cards("7h"))).toEqual({ count: 1, power: 4 });
    expect(playOf(cards("7h 7s 7c"))).toEqual({ count: 3, power: 4 });
    expect(playOf(cards("7h 8h"))).toBeNull();
    expect(playOf([])).toBeNull();
  });

  it("lets 2s stand in for the rank they join", () => {
    expect(playOf(cards("9h 2c"))).toEqual({ count: 2, power: 6 });
    expect(playOf(cards("2s Kd 2h"))).toEqual({ count: 3, power: 10 });
    expect(playOf(cards("9h 2c 10d"))).toBeNull();
  });

  it("counts a play of only 2s as aces", () => {
    expect(playOf(cards("2s 2h"))).toEqual({ count: 2, power: ACE_POWER });
  });

  it("allows any valid play when leading", () => {
    expect(valid("3c 3d 3h 3s", null)).toBe(true);
    expect(valid("3c 4d", null)).toBe(false);
  });

  it("needs at least as many cards with a higher power when following", () => {
    const pairOfNines = { count: 2, power: power(9) };
    expect(valid("Jc Jd", pairOfNines)).toBe(true);
    expect(valid("Qc 2d", pairOfNines)).toBe(true);
    expect(valid("9c 9d", pairOfNines)).toBe(false);
    expect(valid("9c 2d", pairOfNines)).toBe(false);
    expect(valid("8c 8d", pairOfNines)).toBe(false);
    expect(valid("Jc", pairOfNines)).toBe(false);
  });

  it("lets more cards beat fewer, but only when they are higher", () => {
    const seven = { count: 1, power: power(7) };
    expect(valid("8h 8d", seven)).toBe(true);
    expect(valid("8h 2d", seven)).toBe(true);
    expect(valid("8h 8d 8c", { count: 2, power: power(7) })).toBe(true);
    expect(valid("5h 5c", seven)).toBe(false);
    expect(valid("7h 7c", seven)).toBe(false);
  });

  it("refuses 2s on their own, unless there is nothing else left", () => {
    const pairOfNines = { count: 2, power: power(9) };
    expect(valid("2c", null)).toBe(false);
    expect(valid("2c 2d", pairOfNines)).toBe(false);
    const twos = cards("2c 2d 2h");
    expect(isValidPlay(cards("2c"), null, twos)).toBe(true);
    expect(isValidPlay(cards("2c 2d"), pairOfNines, twos)).toBe(true);
    expect(
      isValidPlay(cards("2c 2d"), { count: 2, power: ACE_POWER }, twos),
    ).toBe(false);
  });

  it("lets one joker beat everything, also several aces", () => {
    expect(playOf(cards("*r"))).toEqual({ count: 1, power: JOKER_POWER });
    expect(valid("*r", null)).toBe(true);
    for (const count of [1, 2, 3]) {
      expect(valid("*b", { count, power: ACE_POWER })).toBe(true);
    }
    expect(valid("Ac 2d", { count: 2, power: ACE_POWER })).toBe(false);
  });

  it("doesn't let a joker join other cards", () => {
    expect(playOf(cards("*r *b"))).toBeNull();
    expect(playOf(cards("*r 2c"))).toBeNull();
    expect(playOf(cards("Kc *r"))).toBeNull();
  });
});

describe("legalPlays", () => {
  it("lists every distinct lead, weakest first", () => {
    const plays = legalPlays(hand("5c 5d 2h Ks"), null);
    const shapes = plays.map((p) => [p.natural, p.count, p.wilds]);
    expect(shapes).toEqual([
      [5, 1, 0],
      [5, 2, 0],
      [5, 2, 1],
      [5, 3, 1],
      [13, 1, 0],
      [13, 2, 1],
    ]);
  });

  it("lists a joker once, and 2s only when they are all that is left", () => {
    const shapes = (text: string) =>
      legalPlays(hand(text), { count: 2, power: 4 }).map((p) => [
        p.count,
        p.power,
      ]);
    expect(shapes("*r *b 2c 2d")).toEqual([[1, JOKER_POWER]]);
    expect(shapes("2c 2d 2h")).toEqual([
      [2, ACE_POWER],
      [3, ACE_POWER],
    ]);
  });

  it("only lists plays that fit when following", () => {
    const plays = legalPlays(hand("5c 5d 2h Ks 9h"), {
      count: 2,
      power: power(6),
    });
    expect(plays.map((p) => [p.natural, p.wilds])).toEqual([
      [9, 1],
      [13, 1],
    ]);
    for (const p of plays) {
      const chosen = hand("5c 5d 2h Ks 9h").filter((h) =>
        p.cardIds.includes(h.id),
      );
      expect(
        isValidPlay(
          chosen.map((h) => h.card),
          { count: 2, power: power(6) },
          cards("5c 5d 2h Ks 9h"),
        ),
      ).toBe(true);
    }
  });

  it("finds nothing when nothing fits", () => {
    expect(legalPlays(hand("5c 9d"), { count: 2, power: 0 })).toEqual([]);
  });
});
