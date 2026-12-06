import type { Card, Rank, Suit } from "@lutgarden/engine";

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

/** "harten dame", "klaveren 7". */
export function cardName(card: Card): string {
  return `${SUIT_NAMES[card.suit]} ${RANK_NAMES[card.rank]}`;
}
