import {
  type Card,
  type CardId,
  type GameView,
  type HandCard,
  nextCards,
} from "@lutgarden/engine";

function myHand(view: GameView): HandCard[] {
  const hand: HandCard[] = [];
  for (const c of view.players[view.me]?.hand ?? []) {
    if (c.face) hand.push({ id: c.id, card: c.face });
  }
  return hand;
}

export function topCard(view: GameView): Card | null {
  return view.discardPile.at(-1)?.face ?? null;
}

/** The faces of the chosen cards, in the order they were chosen. */
export function selectedCards(
  view: GameView,
  selected: readonly CardId[],
): Card[] {
  const hand = myHand(view);
  return selected.flatMap((id) => {
    const card = hand.find((h) => h.id === id)?.card;
    return card ? [card] : [];
  });
}

/**
 * The hand cards you can choose next. While playing, those that can follow the cards chosen so
 * far; while jumping, every card (you jump with one).
 */
export function selectableCards(
  view: GameView,
  selected: readonly CardId[],
): Set<CardId> {
  const options = view.options;
  const hand = myHand(view);
  if (options.kind === "jump") return new Set(hand.map((h) => h.id));
  if (options.kind !== "play") return new Set();
  const top = topCard(view);
  if (!top) return new Set();
  const rest = hand.filter((h) => !selected.includes(h.id));
  return new Set(nextCards(top, selectedCards(view, selected), rest));
}

/**
 * What a click on a hand card does to the choice: an unchosen card is added (while jumping it
 * replaces the earlier choice); a chosen card is taken back with every card chosen after it,
 * because those followed on it.
 */
export function toggleSelection(
  view: GameView,
  selected: readonly CardId[],
  id: CardId,
): CardId[] {
  const at = selected.indexOf(id);
  if (at >= 0) return selected.slice(0, at);
  if (!selectableCards(view, selected).has(id)) return [...selected];
  return view.options.kind === "jump" ? [id] : [...selected, id];
}
