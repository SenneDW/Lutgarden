import type { Rank, Suit } from "@lutgarden/engine";
import { type Card, isJoker, type Joker } from "@lutgarden/presidenten";

/**
 * Dutch card names, as used in the Lutgarde rules. Corner letters: A (aas), H (heer),
 * D (dame), B (boer).
 */
export const RANK_LABELS: Record<Rank, string> = {
  1: "A",
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "10",
  11: "B",
  12: "D",
  13: "H",
};

const RANK_NAMES: Record<Rank, string> = {
  1: "aas",
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "10",
  11: "boer",
  12: "dame",
  13: "heer",
};

export const SUIT_NAMES: Record<Suit, string> = {
  hearts: "harten",
  diamonds: "ruiten",
  clubs: "klaveren",
  spades: "schoppen",
};

const JOKER_NAMES: Record<Joker["joker"], string> = {
  red: "rode joker",
  black: "zwarte joker",
};

/** "harten dame", "klaveren 7", "rode joker". */
export function cardName(card: Card): string {
  if (isJoker(card)) return JOKER_NAMES[card.joker];
  return `${SUIT_NAMES[card.suit]} ${RANK_NAMES[card.rank]}`;
}

/**
 * The ranks strictly between two cards, the short way round as a jump counts them (K → A → 2):
 * from 4 to 10 that is 5, 6, 7, 8 and 9; from D to 2 it is H and A. When both ways are as long,
 * it counts upward.
 */
export function ranksBetween(from: Rank, to: Rank): Rank[] {
  const up = (to - from + 13) % 13;
  const step = up <= 13 - up ? 1 : -1;
  const steps = step === 1 ? up : 13 - up;
  const ranks: Rank[] = [];
  for (let i = 1; i < steps; i++) {
    ranks.push((((from - 1 + step * i + 13) % 13) + 1) as Rank);
  }
  return ranks;
}
