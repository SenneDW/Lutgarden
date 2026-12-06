import { describe, expect, it } from "vitest";
import { bestSequence, canOpen, isValidSequence, nextCards } from "./moves";
import { card, cards } from "./test-helpers";

const valid = (top: string, sequence: string) =>
  isValidSequence(card(top), cards(sequence));

describe("canOpen", () => {
  it("allows one rank up or down in any suit", () => {
    expect(canOpen(card("7c"), card("6h"))).toBe(true);
    expect(canOpen(card("7c"), card("8d"))).toBe(true);
    expect(canOpen(card("7c"), card("8c"))).toBe(true);
  });

  it("allows two ranks up or down in the same suit only", () => {
    expect(canOpen(card("7c"), card("5c"))).toBe(true);
    expect(canOpen(card("7c"), card("9c"))).toBe(true);
    expect(canOpen(card("7c"), card("5h"))).toBe(false);
    expect(canOpen(card("7c"), card("9s"))).toBe(false);
  });

  it("refuses the same rank and anything further away", () => {
    expect(canOpen(card("7c"), card("7h"))).toBe(false);
    expect(canOpen(card("7c"), card("10c"))).toBe(false);
    expect(canOpen(card("7c"), card("Kd"))).toBe(false);
  });

  it("wraps from king to ace to 2", () => {
    expect(canOpen(card("Kh"), card("As"))).toBe(true);
    expect(canOpen(card("Kh"), card("2h"))).toBe(true);
    expect(canOpen(card("Kh"), card("2s"))).toBe(false);
    expect(canOpen(card("Ad"), card("Kc"))).toBe(true);
    expect(canOpen(card("Ad"), card("Qd"))).toBe(true);
  });

  it("lets a black queen (joker) open as a card of its own suit", () => {
    // On 7♣ the queen of spades counts as 6♠ or 8♠.
    expect(canOpen(card("7c"), card("Qs"))).toBe(true);
    expect(canOpen(card("2h"), card("Qc"))).toBe(true);
  });

  it("treats a red queen as an ordinary queen", () => {
    expect(canOpen(card("Jh"), card("Qh"))).toBe(true);
    expect(canOpen(card("10d"), card("Qd"))).toBe(true);
    expect(canOpen(card("5d"), card("Qd"))).toBe(false);
  });
});

describe("isValidSequence", () => {
  it("refuses an empty move", () => {
    expect(valid("7c", "")).toBe(false);
  });

  it("allows doubles: two fives on a 4", () => {
    expect(valid("4h", "5c 5d")).toBe(true);
    expect(valid("4h", "5c 5d 5s 5h")).toBe(true);
  });

  it("continues from the card that ended on top", () => {
    expect(valid("4h", "5c 5d 6d")).toBe(true);
    expect(valid("4h", "5c 5d 6c")).toBe(false);
  });

  it("allows a straight in one suit, skipping a rank at a time", () => {
    expect(valid("6c", "7c 9c Jc Kc")).toBe(true);
    expect(valid("6c", "7c 9c 10c Jc Kc")).toBe(true);
    expect(valid("10s", "9s 7s 5s 4s")).toBe(true);
  });

  it("lets a straight go round from king to ace", () => {
    expect(valid("6c", "7c 9c Jc Kc Ac 2c")).toBe(true);
  });

  it("keeps a straight going one way", () => {
    expect(valid("6c", "7c 9c 8c")).toBe(false);
    expect(valid("6c", "7c 8c 7c")).toBe(false);
  });

  it("refuses a straight that changes suit or skips too far", () => {
    expect(valid("6c", "7c 8d")).toBe(false);
    expect(valid("6c", "7c 10c")).toBe(false);
  });

  it("starts a straight in the suit of its first card", () => {
    expect(valid("7c", "8d 9d 10d")).toBe(true);
    expect(valid("7c", "8d 7d 6d")).toBe(true);
  });

  it("lets a joker stand in for a missing card of its own suit", () => {
    expect(valid("7c", "Qc 9c")).toBe(true);
    expect(valid("6c", "7c Qc 9c")).toBe(true);
    expect(valid("4h", "5c Qs 5d")).toBe(true);
    expect(valid("7c", "Qs Qc")).toBe(true);
  });

  it("doesn't let a joker stand in for another suit", () => {
    expect(valid("7c", "Qs 9c")).toBe(false);
    expect(valid("6c", "7c Qs 9c")).toBe(false);
  });

  it("never lets a joker into a red straight", () => {
    expect(valid("6h", "7h Qs 9h")).toBe(false);
    expect(valid("6d", "7d Qc 9d")).toBe(false);
  });

  it("refuses a joker that can't fit anywhere in the move", () => {
    // After 9c 10c (going up), no card fits that is followed by 6c.
    expect(valid("8c", "9c 10c Qs 6c")).toBe(false);
  });
});

describe("nextCards", () => {
  const hand = [
    { id: "a", card: card("5c") },
    { id: "b", card: card("5d") },
    { id: "c", card: card("9s") },
    { id: "d", card: card("6d") },
  ];

  it("lists the cards that can open the move", () => {
    expect(nextCards(card("4h"), [], hand)).toEqual(["a", "b"]);
  });

  it("lists the cards that can follow what is chosen so far", () => {
    expect(nextCards(card("4h"), cards("5c"), hand)).toEqual(["b"]);
    expect(nextCards(card("4h"), cards("5d"), hand)).toEqual(["a", "d"]);
  });

  it("lists nothing after an invalid start", () => {
    expect(nextCards(card("4h"), cards("9s"), hand)).toEqual([]);
  });
});

describe("bestSequence", () => {
  it("finds the longest move when the score counts cards", () => {
    const hand = cards("5c 5d 6d 8d Kh 2s").map((c, i) => ({
      id: `h${i}`,
      card: c,
    }));
    const best = bestSequence(card("4h"), hand, (s) => s.length);
    expect(best.map((h) => h.card)).toEqual(cards("5c 5d 6d 8d"));
  });

  it("returns nothing when no card fits", () => {
    const hand = [{ id: "x", card: card("Kh") }];
    expect(bestSequence(card("4h"), hand, (s) => s.length)).toEqual([]);
  });
});
