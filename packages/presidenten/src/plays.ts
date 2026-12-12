import type { Card, CardId, Play, Rank } from "./types";

/** The wild card ("combinatiekaart"): it stands in for the rank of the cards it joins. */
export const WILD: Rank = 2;
/** Power of an ace, the highest rank; a play of only 2s counts as aces. */
export const ACE_POWER = 11;
/** Power of a 2 on its own, when ranking single cards: above the ace (see `power`). */
export const WILD_POWER = 12;

/**
 * How strong a rank is: 3 → 0, 4 → 1 … king → 10, ace → 11. Suits never matter. A 2 gets 12
 * here, so it sorts as the best single card (for the exchange and for hints); in a play it
 * takes the power of the cards it joins, or of an ace when the play is only 2s.
 */
export function power(rank: Rank): number {
  if (rank === WILD) return WILD_POWER;
  if (rank === 1) return ACE_POWER;
  return rank - 3;
}

/**
 * The size and power of these cards as one play, or null when they are not a play: empty, or
 * non-2 cards of different ranks.
 */
export function playOf(cards: readonly Card[]): Play | null {
  if (cards.length === 0) return null;
  const naturals = cards.filter((c) => c.rank !== WILD);
  const first = naturals[0];
  if (first && naturals.some((c) => c.rank !== first.rank)) return null;
  return {
    count: cards.length,
    power: first ? power(first.rank) : ACE_POWER,
  };
}

/**
 * Whether these cards may be played on `toBeat` (null when leading): a valid play of exactly
 * the same size, with equal or higher power.
 */
export function isValidPlay(
  cards: readonly Card[],
  toBeat: Play | null,
): boolean {
  const play = playOf(cards);
  if (!play) return false;
  if (!toBeat) return true;
  return play.count === toBeat.count && play.power >= toBeat.power;
}

export interface HandCard {
  id: CardId;
  card: Card;
}

export interface LegalPlay extends Play {
  cardIds: CardId[];
  /** The non-2 rank of the play; null when it is only 2s. */
  natural: Rank | null;
  /** How many 2s it uses. */
  wilds: number;
}

/**
 * Every distinct legal play from this hand on `toBeat` (null when leading). Distinct means a
 * different rank, number of cards or number of 2s; suits don't matter, so one set of card ids
 * stands for each. Sorted from weakest: by power, then fewest 2s, then fewest cards.
 */
export function legalPlays(
  hand: readonly HandCard[],
  toBeat: Play | null,
): LegalPlay[] {
  const wilds = hand.filter((h) => h.card.rank === WILD);
  const byRank = new Map<Rank, HandCard[]>();
  for (const h of hand) {
    if (h.card.rank === WILD) continue;
    const group = byRank.get(h.card.rank) ?? [];
    group.push(h);
    byRank.set(h.card.rank, group);
  }

  const fits = (count: number, p: number) =>
    !toBeat || (count === toBeat.count && p >= toBeat.power);
  const plays: LegalPlay[] = [];
  for (const [rank, group] of byRank) {
    const p = power(rank);
    for (let n = 1; n <= group.length; n++) {
      for (let w = 0; w <= wilds.length; w++) {
        if (!fits(n + w, p)) continue;
        plays.push({
          cardIds: [...group.slice(0, n), ...wilds.slice(0, w)].map(
            (h) => h.id,
          ),
          count: n + w,
          power: p,
          natural: rank,
          wilds: w,
        });
      }
    }
  }
  for (let w = 1; w <= wilds.length; w++) {
    if (!fits(w, ACE_POWER)) continue;
    plays.push({
      cardIds: wilds.slice(0, w).map((h) => h.id),
      count: w,
      power: ACE_POWER,
      natural: null,
      wilds: w,
    });
  }
  return plays.sort(
    (a, b) => a.power - b.power || a.wilds - b.wilds || a.count - b.count,
  );
}
