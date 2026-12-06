import { isJoker, sameCard, standardDeck } from "./deck";
import { rankStep } from "./ranks";
import type { Card, CardId, Suit } from "./types";

/**
 * Which card sequences a player may put down in one turn.
 *
 * - The first card must have the suit of the top of the discard pile (the table card) and be
 *   one or two ranks up or down from it. Ranks wrap (K → A → 2). Or it has the table card's
 *   rank: a double on the table card, which changes the suit. A turn that opens that way goes
 *   on with doubles only: a straight is only for a turn that starts in the table card's suit.
 * - Every next card follows the card before it, either as a double (same rank, which may
 *   change the suit) or as a straight step (same suit, one rank on). A step of two ranks is
 *   only allowed in the table card's suit. A straight only goes up: the first card may be
 *   lower than the table card, but every step after it is a higher card.
 * - A black queen is a joker: it stands in for whichever card of its own suit would fit at
 *   that spot. The queen of spades is any spade, the queen of clubs any club; neither can
 *   stand in for a red card. While she stands in for another card she can't be part of a
 *   double, so a straight through her stays in her suit (Q♠ K♦ A♦ is not allowed). As a
 *   queen she still doubles with another queen.
 */

/** Where a sequence stands after a card: the card it counts as and the straight's direction. */
interface Position {
  card: Card;
  /** -1 down, 1 up, 0 when no straight is under way. */
  direction: -1 | 0 | 1;
  /** A black queen counts as another card here. */
  standIn: boolean;
  /** The turn opened with a double on the table card, so only doubles may follow. */
  doublesOnly: boolean;
}

const EVERY_CARD = standardDeck();

function key(p: Position): string {
  return `${p.card.suit}${p.card.rank}${p.direction}${p.standIn}${p.doublesOnly}`;
}

/** The first card of a turn, played on the top of the discard pile. */
function opens(top: Card, card: Card, standIn: boolean): Position | null {
  if (card.rank === top.rank) {
    // A double on the table card. Like any double it needs a real card: a joker can't.
    if (standIn || card.suit === top.suit) return null;
    return { card, direction: 0, standIn, doublesOnly: true };
  }
  if (card.suit !== top.suit) return null;
  const step = rankStep(top.rank, card.rank);
  if (step === 0) return null;
  return {
    card,
    direction: step > 0 ? 1 : -1,
    standIn,
    doublesOnly: false,
  };
}

/** A later card of the same turn, played after `from` on a table card of `tableSuit`. */
function follows(
  from: Position,
  card: Card,
  tableSuit: Suit,
  standIn: boolean,
): Position | null {
  if (sameCard(from.card, card)) return null;
  if (card.rank === from.card.rank) {
    // A double needs two real cards of that rank: a stand-in joker can't change the suit.
    if (from.standIn || standIn) return null;
    return { card, direction: 0, standIn, doublesOnly: from.doublesOnly };
  }
  // After a double on the table card the suit has changed: no straight in this turn.
  if (from.doublesOnly) return null;
  if (card.suit !== from.card.suit) return null;
  const step = rankStep(from.card.rank, card.rank);
  if (step === 0) return null;
  if (Math.abs(step) === 2 && card.suit !== tableSuit) return null;
  // A straight only goes up, and never turns: after a lower first card, only a double goes on.
  if (step < 0 || from.direction < 0) return null;
  return { card, direction: 1, standIn, doublesOnly: false };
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
    const standIn = !sameCard(option, card);
    if (from === null) {
      const p = opens(top, option, standIn);
      if (p) result.set(key(p), p);
    } else {
      for (const position of from) {
        const p = follows(position, option, top.suit, standIn);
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
