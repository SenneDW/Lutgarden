import type { Card } from "./types";

/** The most penalty points one round can cost, so a single bad hand can't end the match. */
export const MAX_ROUND_POINTS = 50;
/** What a spade counts at most: the jack, queen and king count as a ten. */
const MAX_SPADE_VALUE = 10;

/**
 * Penalty points for the cards left in a hand at the end of a round (lower is better):
 * - every non-spade card counts 1;
 * - a spade counts its rank (A = 1, 2–10), and the jack, queen and king count 10;
 * - the total doubles for every spade after the first (2 spades ×2, 3 spades ×4, …);
 * - and the round costs at most MAX_ROUND_POINTS.
 */
export function penaltyPoints(hand: readonly Card[]): number {
  let base = 0;
  let spades = 0;
  for (const card of hand) {
    if (card.suit === "spades") {
      base += Math.min(card.rank, MAX_SPADE_VALUE);
      spades++;
    } else {
      base += 1;
    }
  }
  return Math.min(base * 2 ** Math.max(0, spades - 1), MAX_ROUND_POINTS);
}
