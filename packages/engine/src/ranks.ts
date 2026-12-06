import type { Card, Rank } from "./types";

const RANK_COUNT = 13;

/**
 * Steps between two ranks, counted the shortest way round: ranks wrap (K → A → 2), so the
 * distance is 0 to 6. Q to 2 is 3 (Q, K, A, 2), not 10.
 */
export function rankDistance(a: Rank, b: Rank): number {
  const straight = Math.abs(a - b);
  return Math.min(straight, RANK_COUNT - straight);
}

/** The signed step from one rank to another, the short way round: ±1, ±2, or 0 for further. */
export function rankStep(from: Rank, to: Rank): -2 | -1 | 0 | 1 | 2 {
  const forward = (to - from + RANK_COUNT) % RANK_COUNT;
  if (forward === 1) return 1;
  if (forward === 2) return 2;
  if (forward === RANK_COUNT - 1) return -1;
  if (forward === RANK_COUNT - 2) return -2;
  return 0;
}

/**
 * Penalty cards for a jump (playing a card that doesn't fit): 1 with the same suit, whatever
 * the distance; otherwise 2 for a jump of up to 5 ranks and 3 for more than 5.
 */
export function jumpPenalty(top: Card, played: Card): 1 | 2 | 3 {
  if (top.suit === played.suit) return 1;
  return rankDistance(top.rank, played.rank) <= 5 ? 2 : 3;
}
