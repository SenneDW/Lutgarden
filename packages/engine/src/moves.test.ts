import { describe, expect, it } from "vitest";
import { bestSequence, canOpen, isValidSequence, nextCards } from "./moves";
import { card, cards } from "./test-helpers";

const valid = (top: string, sequence: string) =>
  isValidSequence(card(top), cards(sequence));

describe("canOpen", () => {
  it("allows one or two ranks up or down in the table card's suit", () => {
    expect(canOpen(card("7c"), card("6c"))).toBe(true);
    expect(canOpen(card("7c"), card("8c"))).toBe(true);
    expect(canOpen(card("7c"), card("5c"))).toBe(true);
    expect(canOpen(card("7c"), card("9c"))).toBe(true);
  });

  it("allows one rank up or down in any suit", () => {
    expect(canOpen(card("7c"), card("6h"))).toBe(true);
    expect(canOpen(card("7c"), card("8d"))).toBe(true);
    expect(canOpen(card("Qd"), card("Kh"))).toBe(true);
    expect(canOpen(card("Kh"), card("As"))).toBe(true);
  });

  it("refuses two ranks on in another suit", () => {
    expect(canOpen(card("7c"), card("5h"))).toBe(false);
    expect(canOpen(card("7c"), card("9s"))).toBe(false);
    expect(canOpen(card("Kh"), card("2s"))).toBe(false);
  });

  it("refuses anything further away", () => {
    expect(canOpen(card("7c"), card("10c"))).toBe(false);
    expect(canOpen(card("7c"), card("Kd"))).toBe(false);
  });

  it("allows the table card's rank in another suit: a double on the table card", () => {
    expect(canOpen(card("4s"), card("4h"))).toBe(true);
    expect(canOpen(card("7c"), card("7d"))).toBe(true);
    // Two real queens double, whatever their colour.
    expect(canOpen(card("Qs"), card("Qh"))).toBe(true);
    expect(canOpen(card("Qd"), card("Qc"))).toBe(true);
  });

  it("doesn't let a joker double on the table card", () => {
    // The queen of spades can't count as 4♠ to double on 4♥.
    expect(canOpen(card("4h"), card("Qs"))).toBe(false);
    expect(canOpen(card("9d"), card("Qc"))).toBe(false);
  });

  it("wraps from king to ace to 2", () => {
    expect(canOpen(card("Kh"), card("Ah"))).toBe(true);
    expect(canOpen(card("Kh"), card("2h"))).toBe(true);
    expect(canOpen(card("Ad"), card("Kd"))).toBe(true);
    expect(canOpen(card("Ad"), card("Qd"))).toBe(true);
  });

  it("lets a black queen (joker) open only on its own suit", () => {
    // On 7♠ the queen of spades counts as 5♠, 6♠, 8♠ or 9♠.
    expect(canOpen(card("7s"), card("Qs"))).toBe(true);
    expect(canOpen(card("2c"), card("Qc"))).toBe(true);
    expect(canOpen(card("7c"), card("Qs"))).toBe(false);
    expect(canOpen(card("2h"), card("Qc"))).toBe(false);
  });

  it("lets a black queen open on another suit only as a queen, one rank on", () => {
    expect(canOpen(card("Jh"), card("Qs"))).toBe(true);
    expect(canOpen(card("Kd"), card("Qc"))).toBe(true);
    // Not as a stand-in: on 7♥ the queen of spades can't be 8♠.
    expect(canOpen(card("7h"), card("Qs"))).toBe(false);
  });

  it("treats a red queen as an ordinary queen", () => {
    expect(canOpen(card("Jh"), card("Qh"))).toBe(true);
    expect(canOpen(card("10d"), card("Qd"))).toBe(true);
    expect(canOpen(card("Jc"), card("Qh"))).toBe(true);
    expect(canOpen(card("10c"), card("Qh"))).toBe(false);
    expect(canOpen(card("5d"), card("Qd"))).toBe(false);
  });
});

describe("isValidSequence", () => {
  it("refuses an empty move", () => {
    expect(valid("7c", "")).toBe(false);
  });

  it("allows only doubles after a double on the table card", () => {
    expect(valid("4s", "4h")).toBe(true);
    expect(valid("4s", "4h 4d 4c")).toBe(true);
    // A straight is only for a turn that starts in the table card's suit.
    expect(valid("7h", "7c 8c")).toBe(false);
    expect(valid("4s", "4h 5h 6h")).toBe(false);
    expect(valid("4s", "4h 4d 5d")).toBe(false);
    expect(valid("4s", "4h 6h")).toBe(false);
    // Not through a joker either.
    expect(valid("7h", "7c Qc")).toBe(false);
  });

  it("offers no straight card after a double on the table card", () => {
    const hand = ["7c", "8c", "Qc", "7d"].map((c, i) => ({
      id: `c${i}`,
      card: card(c),
    }));
    expect(nextCards(card("7h"), [card("7c")], hand)).toEqual(["c3"]);
  });

  it("allows doubles after an opening card", () => {
    expect(valid("4c", "5c 5d")).toBe(true);
    expect(valid("4c", "5c 5d 5s 5h")).toBe(true);
    expect(valid("4h", "5c 5d")).toBe(true);
    expect(valid("4c", "6c 6d")).toBe(true);
  });

  it("allows no straight after a first card in another suit", () => {
    expect(valid("4h", "5c 6c")).toBe(false);
    expect(valid("4h", "5c 6h")).toBe(false);
    // Not even after a double back into the table card's suit.
    expect(valid("4h", "5c 5h 6h")).toBe(false);
  });

  it("never combines a straight with a double", () => {
    expect(valid("4c", "5c 6c 7c 7d")).toBe(false);
    expect(valid("4c", "5c 6c 7c 7d 7h")).toBe(false);
    expect(valid("4c", "5c 6c 7c")).toBe(true);
  });

  it("keeps a straight in the table card's suit: after a double, only doubles", () => {
    expect(valid("4c", "5c 5d 6d")).toBe(false);
    expect(valid("4c", "5c 5d 6c")).toBe(false);
    expect(valid("4c", "5c 5d 6d 7d")).toBe(false);
  });

  it("allows a straight in the table suit, skipping a rank at a time", () => {
    expect(valid("6c", "7c 9c Jc Kc")).toBe(true);
    expect(valid("6c", "7c 9c 10c Jc Kc")).toBe(true);
  });

  it("lets a straight run up or down from the table card", () => {
    expect(valid("8c", "9c 10c Jc")).toBe(true);
    // The queen of clubs on the table, then J♣ 10♣ 9♣: a straight going down.
    expect(valid("Qc", "Jc 10c 9c")).toBe(true);
    expect(valid("10s", "9s 7s 5s 4s")).toBe(true);
    // Down past the ace to the king.
    expect(valid("3c", "2c Ac Kc")).toBe(true);
  });

  it("never lets a straight turn", () => {
    // Down to J♣, then back up to K♣: the straight no longer starts at the table card.
    expect(valid("Qc", "Jc Kc")).toBe(false);
    expect(valid("7c", "6c 8c")).toBe(false);
    expect(valid("7c", "8c 9c 8c")).toBe(false);
  });

  it("still allows one lower card, and a double after it", () => {
    expect(valid("Qc", "Jc")).toBe(true);
    expect(valid("5c", "4c 4d")).toBe(true);
    expect(valid("5c", "4c 4d 5d")).toBe(false);
    expect(valid("5c", "4c 4d 3d")).toBe(false);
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

  it("lets a straight skip a rank anywhere, but not end in a double", () => {
    expect(valid("4c", "5c 7c 8c")).toBe(true);
    expect(valid("4c", "5c 7c 8c 8d")).toBe(false);
    expect(valid("4c", "5c 5d 7d")).toBe(false);
    expect(valid("4c", "5c 5d 6d 6c 8c")).toBe(false);
  });

  it("refuses a heart opening and a spade skip on the queen of diamonds", () => {
    expect(valid("Qd", "Kh 2h 2s 4s")).toBe(false);
    expect(valid("Qd", "Kd Kh")).toBe(true);
    expect(valid("Qd", "Kd Kh Ah")).toBe(false);
    expect(valid("Qd", "Kd Kh 2h")).toBe(false);
  });

  it("lets a joker stand in for a missing card of its own suit", () => {
    expect(valid("7c", "Qc 9c")).toBe(true);
    expect(valid("6c", "7c Qc 9c")).toBe(true);
  });

  it("doesn't let a joker make a double while she stands in for another card", () => {
    // Lutgarde's Q♠ K♦ A♦ on J♠: the queen would be K♠ and then double into diamonds.
    expect(valid("Js", "Qs Kd Ad")).toBe(false);
    expect(valid("4c", "5c Qs 5d")).toBe(false);
    expect(valid("7c", "Qc Qs")).toBe(false);
  });

  it("keeps a straight through a joker in her suit", () => {
    expect(valid("Js", "Qs Ks As")).toBe(true);
  });

  it("still doubles a black queen with another queen", () => {
    expect(valid("Jc", "Qc Qs")).toBe(true);
    expect(valid("Ks", "Qs Qd")).toBe(true);
  });

  it("doesn't let a joker stand in for another suit", () => {
    expect(valid("7c", "Qs 9c")).toBe(false);
    expect(valid("6c", "7c Qs 9c")).toBe(false);
  });

  it("doesn't let a joker go on in another suit after a double", () => {
    // After 5♣ 5♠ the suit is spades: the queen of spades can't be 6♠ there.
    expect(valid("4c", "5c 5s Qs")).toBe(false);
    expect(valid("4c", "5c Qc 7c")).toBe(true);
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
    expect(nextCards(card("4c"), [], hand)).toEqual(["a", "b"]);
    expect(nextCards(card("4d"), [], hand)).toEqual(["a", "b", "d"]);
  });

  it("lists the cards that can follow what is chosen so far", () => {
    expect(nextCards(card("4c"), cards("5c"), hand)).toEqual(["b"]);
    expect(nextCards(card("4d"), cards("5d"), hand)).toEqual(["a", "d"]);
  });

  it("lists nothing after an invalid start", () => {
    expect(nextCards(card("4h"), cards("9s"), hand)).toEqual([]);
  });
});

describe("bestSequence", () => {
  it("finds the longest move when the score counts cards", () => {
    const hand = cards("5c 5d 6c 7c 7d Kh").map((c, i) => ({
      id: `h${i}`,
      card: c,
    }));
    // On 4♣ the straight stays in clubs and takes no double after it.
    const best = bestSequence(card("4c"), hand, (s) => s.length);
    expect(best.map((h) => h.card)).toEqual(cards("5c 6c 7c"));
  });

  it("returns nothing when no card fits", () => {
    const hand = [{ id: "x", card: card("Kh") }];
    expect(bestSequence(card("4h"), hand, (s) => s.length)).toEqual([]);
  });
});
