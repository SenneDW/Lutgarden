import { isJoker, sameCard, standardDeck } from "./deck";
import { rankStep } from "./ranks";
import type { Card, CardId } from "./types";

/**
 * Which card sequences a player may put down in one turn.
 *
 * - The first card must fit the top of the discard pile: one rank up or down in any suit, or
 *   up to two ranks up or down in the same suit. Ranks wrap (K → A → 2).
 * - Every next card follows the card before it, either as a double (same rank) or as a
 *   straight step (same suit, one or two ranks on). A straight keeps one direction.
 * - A black queen is a joker: it stands in for whichever card of its own suit would fit at
 *   that spot. The queen of spades is any spade, the queen of clubs any club; neither can
 *   stand in for a red card.
 */

/** Where a sequence stands after a card: the card it counts as and the straight's direction. */
interface Position {
  card: Card;
  /** -1 down, 1 up, 0 when no straight is under way. */
  direction: -1 | 0 | 1;
}

const EVERY_CARD = standardDeck();

function key(p: Position): string {
  return `${p.card.suit}${p.card.rank}${p.direction}`;
}

/** The first card of a turn, played on the top of the discard pile. */
function opens(top: Card, card: Card): Position | null {
  const step = rankStep(top.rank, card.rank);
  if (step === 0) return null;
  if (card.suit === top.suit) {
    return { card, direction: step > 0 ? 1 : -1 };
  }
  return Math.abs(step) === 1 ? { card, direction: 0 } : null;
}

/** A later card of the same turn, played after `from`. */
function follows(from: Position, card: Card): Position | null {
  if (sameCard(from.card, card)) return null;
  if (card.rank === from.card.rank) return { card, direction: 0 };
  if (card.suit !== from.card.suit) return null;
  const step = rankStep(from.card.rank, card.rank);
  if (step === 0) return null;
  const direction = step > 0 ? 1 : -1;
  if (from.direction !== 0 && from.direction !== direction) return null;
  return { card, direction };
}

/** The cards a card can count as: a joker stands in for any card of its own suit. */
function standIns(card: Card): readonly Card[] {
  if (!isJoker(card)) return [card];
  return EVERY_CARD.filter((c) => c.suit === card.suit);
}

/** Every position a sequence can be in after adding `card`; empty when it can't be added. */
function advance(top: Card, from: Position[] | null, card: Card): Position[] {
  const options = standIns(card);
  const result = new Map<string, Position>();
  for (const option of options) {
    if (from === null) {
      const p = opens(top, option);
      if (p) result.set(key(p), p);
    } else {
      for (const position of from) {
        const p = follows(position, option);
        if (p) result.set(key(p), p);
      }
    }
  }
  return [...result.values()];
}

function positionsAfter(top: Card, cards: readonly Card[]): Position[] | null {
  let positions: Position[] | null = null;
  for (const card of cards) {
    positions = advance(top, positions, card);
    if (positions.length === 0) return [];
  }
  return positions;
}

/** True when `cards`, in this order, may be put down on `top` in one turn. */
export function isValidSequence(top: Card, cards: readonly Card[]): boolean {
  if (cards.length === 0) return false;
  const positions = positionsAfter(top, cards);
  return positions !== null && positions.length > 0;
}

/** True when `card` alone may be played on `top`. */
export function canOpen(top: Card, card: Card): boolean {
  return advance(top, null, card).length > 0;
}

export interface HandCard {
  id: CardId;
  card: Card;
}

/** The hand cards that may come next after `sequence` (which may be empty). */
export function nextCards(
  top: Card,
  sequence: readonly Card[],
  hand: readonly HandCard[],
): CardId[] {
  const positions = positionsAfter(top, sequence);
  if (positions !== null && positions.length === 0) return [];
  return hand
    .filter((h) => advance(top, positions, h.card).length > 0)
    .map((h) => h.id);
}

/**
 * The best sequence by `score`, found by searching every order of the hand. The search stops
 * after `maxNodes` steps and returns the best found so far.
 */
export function bestSequence(
  top: Card,
  hand: readonly HandCard[],
  score: (sequence: readonly HandCard[]) => number,
  maxNodes = 20_000,
): HandCard[] {
  let best: HandCard[] = [];
  let bestScore = Number.NEGATIVE_INFINITY;
  let nodes = 0;

  const search = (positions: Position[] | null, chosen: HandCard[]) => {
    if (nodes++ > maxNodes) return;
    if (chosen.length > 0) {
      const s = score(chosen);
      if (s > bestScore) {
        bestScore = s;
        best = [...chosen];
      }
    }
    for (const h of hand) {
      if (chosen.includes(h)) continue;
      const next = advance(top, positions, h.card);
      if (next.length === 0) continue;
      chosen.push(h);
      search(next, chosen);
      chosen.pop();
    }
  };

  search(null, []);
  return best;
}
