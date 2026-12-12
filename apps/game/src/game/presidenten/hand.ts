import {
  type Card,
  type CardId,
  type GameView,
  isValidPlay,
  type Play,
  playOf,
} from "@lutgarden/presidenten";

/** What you can do with your hand: pure helpers for the store and the table, tested. */

/** The cards you have chosen, as faces. */
export function chosenCards(
  view: GameView,
  selected: readonly CardId[],
): Card[] {
  const hand = view.players[view.me]?.hand ?? [];
  return selected.flatMap((id) => {
    const face = hand.find((c) => c.id === id)?.face;
    return face ? [face] : [];
  });
}

/** The play to beat right now, or null when you lead (or it isn't your turn). */
export function toBeat(view: GameView): Play | null {
  return view.options.kind === "follow"
    ? { count: view.options.count, power: view.options.power }
    : null;
}

/**
 * The hand cards that can still join your choice into a legal play: same rank as the cards
 * chosen so far (2s join anything), and, when following, enough of them to make the count
 * at a high enough rank. Used on Makkelijk to lift the cards that fit and grey out the rest.
 */
export function fittingCards(
  view: GameView,
  selected: readonly CardId[],
): Set<CardId> {
  const options = view.options;
  if (options.kind === "wait") return new Set();
  const hand = (view.players[view.me]?.hand ?? []).flatMap((c) =>
    c.face ? [{ id: c.id, card: c.face }] : [],
  );
  const beat = toBeat(view);
  const chosen = chosenCards(view, selected);
  const result = new Set<CardId>();
  for (const h of hand) {
    if (selected.includes(h.id)) continue;
    const together = [...chosen, h.card];
    const play = playOf(together);
    if (!play) continue;
    if (!beat) {
      result.add(h.id);
      continue;
    }
    if (play.count > beat.count) continue;
    const others = hand.filter(
      (o) => o.id !== h.id && !selected.includes(o.id),
    );
    // The rank the play would have. With only 2s so far it can still become any rank in
    // the hand, or stay all 2s (aces).
    const natural = together.find((c) => c.rank !== 2)?.rank;
    const ranks = natural
      ? [natural]
      : [
          null,
          ...new Set(
            others.flatMap((o) => (o.card.rank === 2 ? [] : [o.card.rank])),
          ),
        ];
    const completes = ranks.some((rank) => {
      // Complete it with cards of that rank first, then 2s, and see whether it beats the
      // last play.
      const filler = [
        ...others.filter((o) => rank !== null && o.card.rank === rank),
        ...others.filter((o) => o.card.rank === 2),
      ]
        .slice(0, beat.count - play.count)
        .map((o) => o.card);
      return isValidPlay([...together, ...filler], beat);
    });
    if (completes) result.add(h.id);
  }
  return result;
}

/** Your view with the cards of the exchange still in the hands they came from. */
export function beforeExchange(view: GameView): GameView {
  if (view.exchange.length === 0) return view;
  const players = view.players.map((p) => ({ ...p, hand: [...p.hand] }));
  for (const swap of view.exchange) {
    const receiver = players[swap.to];
    const giver = players[swap.from];
    if (!receiver || !giver) continue;
    for (const card of swap.cards) {
      const at = receiver.hand.findIndex((c) => c.id === card.id);
      if (at >= 0) receiver.hand.splice(at, 1);
      // In your own hand a card shows its face; in another's it lies face down.
      giver.hand.push(
        swap.from === view.me ? card : { id: card.id, face: null },
      );
    }
  }
  return { ...view, players };
}

/** Why your play was refused, in a sentence. */
export type Refusal = "not-a-play" | "wrong-count" | "too-low" | null;

export function refusalOf(view: GameView, cards: readonly Card[]): Refusal {
  const play = playOf(cards);
  if (!play) return "not-a-play";
  const beat = toBeat(view);
  if (!beat) return null;
  if (play.count !== beat.count) return "wrong-count";
  if (play.power < beat.power) return "too-low";
  return null;
}
