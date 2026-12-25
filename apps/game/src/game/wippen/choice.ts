import {
  type Action,
  type Card,
  type CardId,
  type GameView,
  type KnownCard,
  legalMoves,
  type MoveProblem,
  mySituation,
  numberOf,
  problemWith,
} from "@lutgarden/wippen";

/** What you can do with your hand and the pot: pure helpers for the store and the HUD, tested. */

/** What you have chosen so far: a card from your hand, and cards from the pot. */
export interface Choice {
  card: CardId | null;
  /** Always whole builds. */
  pot: readonly CardId[];
}

export const NOTHING: Choice = { card: null, pot: [] };

export function myHand(view: GameView): KnownCard[] {
  return (view.players[view.me]?.hand ?? []).flatMap((c) =>
    c.face ? [{ id: c.id, face: c.face }] : [],
  );
}

/** The card you chose from your hand, with its face. */
export const chosenCard = (view: GameView, { card }: Choice) =>
  myHand(view).find((c) => c.id === card) ?? null;

/** The cards you chose from the pot, as faces. */
export function chosenFromPot(view: GameView, { pot }: Choice): Card[] {
  return view.pot.flatMap((s) =>
    s.cards.flatMap((c) => (pot.includes(c.id) ? [c.face] : [])),
  );
}

/**
 * Chooses a card or takes it back. From your hand you play one card, so another one takes its
 * place; a build in the pot goes in or out whole.
 */
export function toggled(view: GameView, choice: Choice, id: CardId): Choice {
  if (choice.card === id) return { ...choice, card: null };
  if (myHand(view).some((c) => c.id === id)) return { ...choice, card: id };
  const stack = view.pot.find((s) => s.cards.some((c) => c.id === id));
  if (!stack) return choice;
  const ids = stack.cards.map((c) => c.id);
  return choice.pot.includes(id)
    ? { ...choice, pot: choice.pot.filter((c) => !ids.includes(c)) }
    : { ...choice, pot: [...choice.pot, ...ids] };
}

/**
 * The moves your choice can be. A card with nothing from the pot is laid down. With cards from
 * the pot you take them, or build when they add up to another card you hold; taking is offered as
 * well when it isn't allowed and there is nothing to build, so you can find out why.
 */
export function movesFor(view: GameView, choice: Choice): Action[] {
  const now = mySituation(view);
  const { card: cardId } = choice;
  if (!now || !cardId) return [];
  if (choice.pot.length === 0) return [{ type: "lay", cardId }];
  const potIds = [...choice.pot];
  const allowed = (action: Action) => problemWith(now, action) === null;
  const values = new Set(
    now.hand.flatMap((c) => (c.id === cardId ? [] : (numberOf(c.face) ?? []))),
  );
  const builds = [...values]
    .sort((a, b) => a - b)
    .map((value): Action => ({ type: "build", cardId, potIds, value }))
    .filter(allowed);
  const take: Action = { type: "take", cardId, potIds };
  return allowed(take) || builds.length === 0 ? [take, ...builds] : builds;
}

/** Why a move isn't allowed, or null when it is (or it isn't your turn). */
export function refusalOf(view: GameView, action: Action): MoveProblem | null {
  const now = mySituation(view);
  return now && problemWith(now, action);
}

/**
 * The cards that can still join your choice into a move that takes or builds. Used on Makkelijk to
 * lift the cards that fit and grey out the rest. Any card may be laid down, so that only counts
 * when nothing can be taken or built: then your whole hand is lifted.
 */
export function fittingCards(view: GameView, choice: Choice): Set<CardId> {
  const now = mySituation(view);
  if (!now) return new Set();
  const all = legalMoves(now);
  const useful = all.filter((m) => m.type !== "lay");
  const moves = useful.length > 0 ? useful : all;
  const { card, pot } = choice;
  const fitting = new Set<CardId>();
  for (const move of moves) {
    if (move.type === "lay") {
      if (pot.length === 0) fitting.add(move.cardId);
      continue;
    }
    if (!pot.every((id) => move.potIds.includes(id))) continue;
    // Another card from your hand would take the place of the one you chose.
    fitting.add(move.cardId);
    if (card !== null && card !== move.cardId) continue;
    if (card !== null) for (const id of move.potIds) fitting.add(id);
  }
  return fitting;
}
