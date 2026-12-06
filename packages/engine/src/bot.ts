import { isJoker, isRedQueen } from "./deck";
import { bestSequence, type HandCard } from "./moves";
import { jumpPenalty } from "./ranks";
import type { Action, Card, GameView } from "./types";

/** Penalty points a card is worth on its own: its rank for spades, 1 for the rest. */
function cardWeight(card: Card): number {
  return card.suit === "spades" ? card.rank : 1;
}

/**
 * Lutgarde, the computer opponent. She only sees her own view, so she can't cheat.
 *
 * - Playing: she puts down as many cards as she can, preferring to get rid of high spades and
 *   red queens (which make the next player draw) and saving black queens (jokers) for later.
 * - Jumping: she picks the card that costs the fewest penalty cards, preferring a red queen
 *   and otherwise the card that would weigh most in her hand.
 */
export function chooseAction(view: GameView): Action | null {
  const options = view.options;
  if (options.kind === "wait") return null;
  if (options.kind === "pass") return { type: "pass" };

  const top = view.discardPile.at(-1)?.face;
  const hand: HandCard[] = [];
  for (const c of view.players[view.me]?.hand ?? []) {
    if (c.face) hand.push({ id: c.id, card: c.face });
  }
  if (!top || hand.length === 0) return null;

  if (options.kind === "jump") {
    const value = (h: HandCard) =>
      -jumpPenalty(top, h.card) * 100 +
      (isRedQueen(h.card) ? 150 : 0) +
      cardWeight(h.card);
    const best = hand.reduce((a, b) => (value(b) > value(a) ? b : a));
    return { type: "jump", cardId: best.id };
  }

  const score = (sequence: readonly HandCard[]) => {
    let total = sequence.length * 100;
    if (sequence.length === hand.length) total += 10_000;
    for (const h of sequence) {
      total += cardWeight(h.card);
      if (isRedQueen(h.card)) total += 150;
      if (isJoker(h.card)) total -= 30;
    }
    return total;
  };
  const sequence = bestSequence(top, hand, score);
  if (sequence.length === 0) return null;
  return { type: "play", cardIds: sequence.map((h) => h.id) };
}
