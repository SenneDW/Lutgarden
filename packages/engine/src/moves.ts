import { isJoker, sameCard, standardDeck } from "./deck";
import { rankStep } from "./ranks";
import type { Card, CardId, Suit } from "./types";

/**
 * Which card sequences a player may put down in one turn.
 *
 * - The first card is one rank up or down from the top of the discard pile (the table card)
 *   in any suit, or two ranks up or down in the table card's suit. Ranks wrap (K → A → 2). Or
 *   it has the table card's rank: a double on the table card, which changes the suit.
 * - Every next card follows the card before it, either as a double (same rank, another suit)
 *   or as a straight step (one or two ranks on). A straight always stays in the table card's
 *   suit and is never combined with a double: after a first card in another suit or after a
 *   double, only doubles follow, and after a straight step no double follows. A straight
 *   starts at the table card and runs one way from it: up when the first card is higher,
 *   down when it is lower. It never turns.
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
  /**
   * What may follow: after a first card in the table card's suit a straight step or a double,
   * during a straight only straight steps, and otherwise only doubles.
   */
  phase: "open" | "straight" | "doubles";
}

const EVERY_CARD = standardDeck();

function key(p: Position): string {
  return `${p.card.suit}${p.card.rank}${p.direction}${p.standIn}${p.phase}`;
}

/** The first card of a turn, played on the top of the discard pile. */
function opens(top: Card, card: Card, standIn: boolean): Position | null {
  if (card.rank === top.rank) {
    // A double on the table card. Like any double it needs a real card: a joker can't.
    if (standIn || card.suit === top.suit) return null;
    return { card, direction: 0, standIn, phase: "doubles" };
  }
  const step = rankStep(top.rank, card.rank);
  if (step === 0) return null;
  const direction = step > 0 ? 1 : -1;
  if (card.suit === top.suit)
    return { card, direction, standIn, phase: "open" };
  // In another suit only one rank on, with a real card (a joker stands in for her own suit
  // only on a table card of that suit), and no straight after it.
  if (standIn || Math.abs(step) !== 1) return null;
  return { card, direction, standIn, phase: "doubles" };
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
    // A straight is never combined with a double.
    if (from.phase === "straight") return null;
    return { card, direction: 0, standIn, phase: "doubles" };
  }
  // A straight stays in the table card's suit: after a double, only doubles.
  if (from.phase === "doubles") return null;
  if (card.suit !== tableSuit || from.card.suit !== tableSuit) return null;
  const step = rankStep(from.card.rank, card.rank);
  if (step === 0) return null;
  // A straight runs on from the table card the way its first card went, and never turns.
  const direction = step > 0 ? 1 : -1;
  if (direction !== from.direction) return null;
  return { card, direction, standIn, phase: "straight" };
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
