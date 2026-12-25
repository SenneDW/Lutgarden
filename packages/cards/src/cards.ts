/** A standard 52-card deck (French suits). Shared by every game; some add the two jokers. */
export const SUITS = ["hearts", "diamonds", "clubs", "spades"] as const;
export type Suit = (typeof SUITS)[number];

/**
 * 1 = ace, 2–10 = number cards, 11 = jack, 12 = queen, 13 = king. This is only the card's
 * face: each game decides how ranks compare (Lutgarde wraps K → A → 2, Presidenten runs
 * 3 … A with 2 as a wild card).
 */
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export const RANKS: readonly Rank[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
];

export const ACE: Rank = 1;
export const JACK: Rank = 11;
export const QUEEN: Rank = 12;
export const KING: Rank = 13;

export interface Card {
  suit: Suit;
  rank: Rank;
}

/** The two jokers of a deck. They have no suit and no rank: only some games play with them. */
export const JOKERS = ["red", "black"] as const;
export interface Joker {
  joker: (typeof JOKERS)[number];
}

/** Any card out of a full pack, for games that play with the jokers. */
export type PlayingCard = Card | Joker;

export function isJoker(card: PlayingCard): card is Joker {
  return "joker" in card;
}

export function isRed(suit: Suit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

/** Opaque id. It says nothing about the card, so a client can hold ids of hidden cards. */
export type CardId = string;

/** A card as one player sees it: `face` is null when it is face down. */
export interface CardView {
  id: CardId;
  face: Card | null;
}

/** A fresh, unshuffled 52-card deck. */
export function standardDeck(): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank })));
}

export function sameCard(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}
