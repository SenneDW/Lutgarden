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
 * True when the choice is a jump: nothing fits, or only a black queen does and you chose one of
 * your other cards, to keep her.
 */
export function isJump(view: GameView, selected: readonly CardId[]): boolean {
  const options = view.options;
  if (options.kind === "jump") return true;
  if (options.kind !== "play" || !options.canJump) return false;
  const [first] = selected;
  return (
    selected.length === 1 &&
    first !== undefined &&
    !options.startCards.includes(first)
  );
}

/**
 * The hand cards you can choose next. While playing, those that can follow the cards chosen so
 * far; while jumping, every card (you jump with one). When only a black queen fits, you may
 * start with her or with any other card to jump with.
 *
 * In hard mode the game doesn't help: on your turn every card you haven't chosen yet can be
 * chosen, whether it fits or not.
 */
export function selectableCards(
  view: GameView,
  selected: readonly CardId[],
  hard = false,
): Set<CardId> {
  const options = view.options;
  const hand = myHand(view);
  if (hard) {
    if (options.kind === "wait") return new Set();
    return new Set(
      hand.map((h) => h.id).filter((id) => !selected.includes(id)),
    );
  }
  const everyCard = new Set(hand.map((h) => h.id));
  if (options.kind === "jump") return everyCard;
  if (options.kind !== "play") return new Set();
  if (options.canJump && (selected.length === 0 || isJump(view, selected))) {
    return everyCard;
  }
  const top = topCard(view);
  if (!top) return new Set();
  const rest = hand.filter((h) => !selected.includes(h.id));
  return new Set(nextCards(top, selectedCards(view, selected), rest));
}

/**
 * What a click on a hand card does to the choice: an unchosen card is added (a card to jump
 * with replaces the earlier choice); a chosen card is taken back with every card chosen after
 * it, because those followed on it.
 */
export function toggleSelection(
  view: GameView,
  selected: readonly CardId[],
  id: CardId,
  hard = false,
): CardId[] {
  const at = selected.indexOf(id);
  if (at >= 0) return selected.slice(0, at);
  if (!selectableCards(view, selected, hard).has(id)) return [...selected];
  if (hard) return [...selected, id];
  return isJump(view, [id]) || isJump(view, selected)
    ? [id]
    : [...selected, id];
}
