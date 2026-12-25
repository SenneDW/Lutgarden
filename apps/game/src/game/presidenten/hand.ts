import {
  beats,
  type Card,
  type CardId,
  type CardView,
  type GameView,
  type HandCard,
  isJoker,
  isWild,
  JOKER_POWER,
  type LegalPlay,
  legalPlays,
  type Play,
  playOf,
} from "@lutgarden/presidenten";

/** What you can do with your hand: pure helpers for the store and the table, tested. */

function myHand(view: GameView): HandCard[] {
  return (view.players[view.me]?.hand ?? []).flatMap((c) =>
    c.face ? [{ id: c.id, card: c.face }] : [],
  );
}

/** The cards you have chosen, as faces. */
export function chosenCards(
  view: GameView,
  selected: readonly CardId[],
): Card[] {
  const hand = myHand(view);
  return selected.flatMap((id) => hand.find((h) => h.id === id)?.card ?? []);
}

/** The play to beat right now, or null when you lead (or it isn't your turn). */
export function toBeat(view: GameView): Play | null {
  return view.options.kind === "follow"
    ? { count: view.options.count, power: view.options.power }
    : null;
}

/** Whether these cards can be (part of) this play; suits don't matter. */
function fitsIn(cards: readonly Card[], play: LegalPlay): boolean {
  if (play.power === JOKER_POWER) {
    return cards.length === 1 && cards.every(isJoker);
  }
  const naturals = cards.filter((c) => !isWild(c));
  return (
    cards.length - naturals.length <= play.wilds &&
    naturals.length <= play.count - play.wilds &&
    naturals.every((c) => !isJoker(c) && c.rank === play.natural)
  );
}

/**
 * The hand cards that can still join your choice into a legal play. When you choose what to
 * give away, any card will do. Used on Makkelijk to lift the cards that fit and grey out the
 * rest.
 */
export function fittingCards(
  view: GameView,
  selected: readonly CardId[],
): Set<CardId> {
  const { kind } = view.options;
  if (kind === "wait") return new Set();
  const hand = myHand(view);
  const others = hand.filter((h) => !selected.includes(h.id));
  if (kind === "give") return new Set(others.map((h) => h.id));
  const plays = legalPlays(hand, toBeat(view));
  const chosen = chosenCards(view, selected);
  return new Set(
    others
      .filter((h) => plays.some((p) => fitsIn([...chosen, h.card], p)))
      .map((h) => h.id),
  );
}

/**
 * The exchange as it lies on the table: the cards given away so far are in the middle, face
 * down, and out of the hands. Before the last one has chosen that is only what you gave; once
 * everyone gave, for a moment (`handingOver`), it is all of them.
 */
export function givenCards(
  view: GameView,
  handingOver: boolean,
): { hands: CardView[][]; middle: CardView[] } {
  const hands = view.players.map((p) => [...p.hand]);
  const middle: CardView[] = [];
  if (view.phase !== "exchange" && !handingOver) return { hands, middle };
  for (const { from, cards } of view.exchange) {
    const hand = hands[from] ?? [];
    // Which places in another's hand they came from you can't know: any will do.
    const gone = from === view.me ? cards : hand.slice(-cards.length);
    hands[from] = hand.filter((c) => !gone.some((g) => g.id === c.id));
    middle.push(...gone);
  }
  return { hands, middle };
}

/** Why your play was refused. */
export type Refusal =
  | "not-a-play"
  | "joker-alone"
  | "twos-alone"
  | "wrong-count"
  | "too-low"
  | null;

export function refusalOf(view: GameView, cards: readonly Card[]): Refusal {
  const { options } = view;
  if (options.kind === "give") {
    return cards.length === options.count ? null : "wrong-count";
  }
  const play = playOf(cards);
  if (!play) return cards.some(isJoker) ? "joker-alone" : "not-a-play";
  if (cards.every(isWild) && !myHand(view).every((h) => isWild(h.card))) {
    return "twos-alone";
  }
  const beat = toBeat(view);
  if (!beat || beats(play, beat)) return null;
  return play.count === beat.count ? "too-low" : "wrong-count";
}
