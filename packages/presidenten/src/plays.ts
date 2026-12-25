import { type Card, type CardId, isJoker, type Play, type Rank } from "./types";

/** The wild card ("combinatiekaart"): it stands in for the rank of the cards it joins. */
export const WILD: Rank = 2;
/** Power of an ace, the highest rank; a play of only 2s counts as aces. */
export const ACE_POWER = 11;
/** Power of a 2 on its own, when ranking single cards: above the ace (see `power`). */
export const WILD_POWER = 12;
/** Power of a joker: above everything. */
export const JOKER_POWER = 13;

/**
 * How strong a rank is: 3 → 0, 4 → 1 … king → 10, ace → 11. Suits never matter. A 2 gets 12
 * here, so it sorts above the ace (for the exchange and for hints); in a play it takes the
 * power of the cards it joins, or of an ace when the play is only 2s.
 */
export function power(rank: Rank): number {
  if (rank === WILD) return WILD_POWER;
  if (rank === 1) return ACE_POWER;
  return rank - 3;
}

/** How good a single card is, from a 3 up to the joker. */
export function cardPower(card: Card): number {
  return isJoker(card) ? JOKER_POWER : power(card.rank);
}

export function isWild(card: Card): boolean {
  return !isJoker(card) && card.rank === WILD;
}

/**
 * The size and power of these cards as one play, or null when they are not a play: empty,
 * non-2 cards of different ranks, or a joker with anything else.
 */
export function playOf(cards: readonly Card[]): Play | null {
  if (cards.length === 0) return null;
  const first = cards.find((c) => !isWild(c));
  if (!first) return { count: cards.length, power: ACE_POWER };
  if (isJoker(first) && cards.length > 1) return null;
  const strength = cardPower(first);
  if (cards.some((c) => !isWild(c) && cardPower(c) !== strength)) return null;
  return { count: cards.length, power: strength };
}

/** Whether a play beats the last one: higher, with at least as many cards, or a joker. */
export function beats(play: Play, toBeat: Play): boolean {
  if (play.power === JOKER_POWER) return true;
  return play.count >= toBeat.count && play.power > toBeat.power;
}

/**
 * Whether these cards out of `hand` may be played on `toBeat` (null when leading): a valid play
 * that beats it. A 2 needs another card beside it, unless there are only 2s left in the hand.
 */
export function isValidPlay(
  cards: readonly Card[],
  toBeat: Play | null,
  hand: readonly Card[],
): boolean {
  const play = playOf(cards);
  if (!play) return false;
  if (cards.every(isWild) && !hand.every(isWild)) return false;
  return !toBeat || beats(play, toBeat);
}

export interface HandCard {
  id: CardId;
  card: Card;
}

export interface LegalPlay extends Play {
  cardIds: CardId[];
  /** The non-2 rank of the play; null for a joker, and when it is only 2s. */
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
  const wilds = hand.filter((h) => isWild(h.card));
  const joker = hand.find((h) => isJoker(h.card));
  const byRank = new Map<Rank, HandCard[]>();
  for (const h of hand) {
    if (isJoker(h.card) || h.card.rank === WILD) continue;
    const group = byRank.get(h.card.rank) ?? [];
    group.push(h);
    byRank.set(h.card.rank, group);
  }

  const fits = (count: number, p: number) =>
    !toBeat || beats({ count, power: p }, toBeat);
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
  if (joker) {
    plays.push({
      cardIds: [joker.id],
      count: 1,
      power: JOKER_POWER,
      natural: null,
      wilds: 0,
    });
  }
  // 2s only go down on their own when there is no other card left for them to join.
  const alone = wilds.length === hand.length ? wilds.length : 0;
  for (let w = 1; w <= alone; w++) {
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
