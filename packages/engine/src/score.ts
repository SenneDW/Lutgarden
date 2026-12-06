import type { Card } from "./types";

/**
 * Penalty points for the cards left in a hand at the end of a round (lower is better):
 * - every non-spade card counts 1;
 * - a spade counts its rank (A = 1, 2–10, J = 11, Q = 12, K = 13);
 * - the total doubles for every spade after the first (2 spades ×2, 3 spades ×4, …).
 */
export function penaltyPoints(hand: readonly Card[]): number {
  let base = 0;
  let spades = 0;
  for (const card of hand) {
    if (card.suit === "spades") {
      base += card.rank;
      spades++;
    } else {
      base += 1;
    }
  }
  return base * 2 ** Math.max(0, spades - 1);
}
