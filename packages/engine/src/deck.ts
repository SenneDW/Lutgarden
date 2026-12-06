import { type Card, isRed, QUEEN, RANKS, SUITS } from "./types";

/** A fresh, unshuffled 52-card deck. */
export function standardDeck(): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank })));
}

/** Black queens (♠ and ♣) are jokers, each for a card of its own suit. */
export function isJoker(card: Card): boolean {
  return card.rank === QUEEN && !isRed(card.suit);
}

/** Red queens (♥ and ♦) make the next player draw 2 cards. */
export function isRedQueen(card: Card): boolean {
  return card.rank === QUEEN && isRed(card.suit);
}

export function sameCard(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}
