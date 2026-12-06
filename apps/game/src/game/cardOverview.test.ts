import type { Card, CardView, GameView } from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import { cardOverview } from "./cardOverview";

const c = (suit: Card["suit"], rank: Card["rank"]): Card => ({ suit, rank });

let nextId = 0;
const shown = (card: Card): CardView => ({ id: `s${nextId++}`, face: card });
const hidden = (): CardView => ({ id: `h${nextId++}`, face: null });

function viewWith(opponentHand: CardView[]): GameView {
  return {
    me: 0,
    players: [
      { name: "Jij", score: 0, hand: [shown(c("hearts", 5))] },
      { name: "Lutgarde", score: 0, hand: opponentHand },
    ],
    drawPile: [hidden(), hidden()],
    discardPile: [shown(c("clubs", 2)), shown(c("diamonds", 12))],
    phase: "playing",
    current: 0,
    dealer: 1,
    round: 1,
    scoreLimit: 100,
    lastRound: null,
    lastMove: null,
    turn: 3,
    options: { kind: "wait" },
  };
}

const whereOf = (view: GameView, card: Card) =>
  cardOverview(view).cards.find(
    (x) => x.card.suit === card.suit && x.card.rank === card.rank,
  )?.where;

describe("cardOverview", () => {
  it("lists all 52 cards, suit by suit from ace to king", () => {
    const { cards } = cardOverview(viewWith([hidden()]));
    expect(cards).toHaveLength(52);
    expect(cards[0]?.card).toEqual(c("hearts", 1));
    expect(cards[12]?.card).toEqual(c("hearts", 13));
  });

  it("marks the top of the discard pile, the rest of it and your hand", () => {
    const view = viewWith([hidden()]);
    expect(whereOf(view, c("diamonds", 12))).toBe("table");
    expect(whereOf(view, c("clubs", 2))).toBe("played");
    expect(whereOf(view, c("hearts", 5))).toBe("hand");
    expect(whereOf(view, c("spades", 7))).toBe("unseen");
  });

  it("counts every kind", () => {
    expect(cardOverview(viewWith([hidden()])).counts).toEqual({
      table: 1,
      played: 1,
      hand: 1,
      opponent: 0,
      unseen: 49,
    });
  });

  it("shows the other hand once its cards are face up", () => {
    const view = viewWith([shown(c("spades", 7))]);
    expect(whereOf(view, c("spades", 7))).toBe("opponent");
    expect(cardOverview(view).counts.unseen).toBe(48);
  });
});
