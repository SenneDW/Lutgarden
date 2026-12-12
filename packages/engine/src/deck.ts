import { type Card, isRed, QUEEN } from "./types";

export { sameCard, standardDeck } from "@lutgarden/cards";

/** Black queens (♠ and ♣) are jokers, each for a card of its own suit. */
export function isJoker(card: Card): boolean {
  return card.rank === QUEEN && !isRed(card.suit);
}

/** Red queens (♥ and ♦) make the next player draw 2 cards. */
export function isRedQueen(card: Card): boolean {
  return card.rank === QUEEN && isRed(card.suit);
}
