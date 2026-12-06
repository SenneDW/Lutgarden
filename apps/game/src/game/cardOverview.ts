import { type Card, type GameView, standardDeck } from "@lutgarden/engine";

/**
 * Where a card is, as far as you can know from your own view:
 * - table: on top of the discard pile, the card the next move goes on;
 * - played: lower down in the discard pile;
 * - hand: in your hand;
 * - opponent: in another player's hand, only known once a round is over;
 * - unseen: in the draw pile or in another player's hand.
 */
export type CardWhere = "table" | "played" | "hand" | "opponent" | "unseen";

export interface CardOverview {
  /** Every card of the deck in deck order (suit by suit, ace to king) with where it is. */
  cards: { card: Card; where: CardWhere }[];
  counts: Record<CardWhere, number>;
}

function key(card: Card): string {
  return `${card.suit}-${card.rank}`;
}

/** Sorts the whole deck by what you know about each card, for the card overview. */
export function cardOverview(view: GameView): CardOverview {
  const known = new Map<string, CardWhere>();
  const top = view.discardPile.length - 1;
  view.discardPile.forEach((c, i) => {
    if (c.face) known.set(key(c.face), i === top ? "table" : "played");
  });
  view.players.forEach((player, i) => {
    for (const c of player.hand) {
      if (c.face) known.set(key(c.face), i === view.me ? "hand" : "opponent");
    }
  });

  const counts: Record<CardWhere, number> = {
    table: 0,
    played: 0,
    hand: 0,
    opponent: 0,
    unseen: 0,
  };
  const cards = standardDeck().map((card) => {
    const where = known.get(key(card)) ?? "unseen";
    counts[where]++;
    return { card, where };
  });
  return { cards, counts };
}
