import {
  type Action,
  ALL_MONEY,
  ANIMALS,
  type Animal,
  applyAction,
  chooseAction,
  createGame,
  type GameEvent,
  type GameState,
  type GameView,
  MAX_PLAYERS,
  MONEY_COUNTS,
  timeOut,
  viewFor,
} from "@lutgarden/koehandel";
import type { GameModule } from "../module";
import { isRecord, isWhole, parseIds } from "../parse";
import { DEAL_MS, PER_CARD_MS } from "../timing";

/** Bidding goes quickly, as at a real auction; paying takes no more thought. */
const BID_MS = 1100;
/** Choosing what to do, selling or buying, and answering an offer take a moment. */
const CHOOSE_MS = 2000;
/** A donkey turned up: everyone gets money from the bank. */
const PAYOUT_MS = 900;
/** All the money cards there are: nobody can lay down more. */
const ALL_CARDS = Object.values(MONEY_COUNTS).reduce((a, b) => a + b, 0);

const isAnimal = (value: unknown): value is Animal =>
  (ANIMALS as readonly unknown[]).includes(value);

/** About how many cards changed places in what happened last. */
function movedCards(event: GameEvent): number {
  switch (event.type) {
    case "auction":
    case "free":
      return event.animals.length;
    case "sold":
      // The number of money cards isn't in the event; it is seldom more than a few.
      return event.animals.length + 3;
    case "offer":
      return event.cards;
    case "accepted":
      return event.cards + event.stake;
    case "traded":
      return (
        event.offerCards +
        event.counterCards +
        (event.winner === null ? 0 : event.stake)
      );
    case "bid":
    case "pass":
    case "exposed":
      return 0;
  }
}

export const koehandel: GameModule<GameState, Action, GameView> = {
  create: ({ seed, playerNames, quick }) =>
    createGame({ seed, playerNames, quick }),
  again: (old, playerNames) =>
    createGame({ seed: old.rng, playerNames, quick: old.quick }),
  apply: (state, player, action) => applyAction(state, player, action),
  timeOut,
  // One long match without rounds: it goes from playing straight to match-over.
  nextRound: (state) => state,
  view: viewFor,
  bot: (view, strength) => chooseAction(view, { strength }),
  parseAction: (value) => {
    if (!isRecord(value)) return null;
    switch (value.type) {
      case "auction":
      case "pass":
      case "sell":
      case "buy":
      case "accept":
        return { type: value.type };
      case "bid":
        return isWhole(value.amount, 1, ALL_MONEY)
          ? { type: "bid", amount: value.amount }
          : null;
      case "pay":
      case "counter":
      case "reoffer": {
        // Without any money left, an offer can be nothing at all.
        const cardIds = parseIds(value.cardIds, 0, ALL_CARDS);
        return cardIds && { type: value.type, cardIds };
      }
      case "trade": {
        const { animal, target } = value;
        const cardIds = parseIds(value.cardIds, 0, ALL_CARDS);
        return cardIds &&
          isAnimal(animal) &&
          isWhole(target, 0, MAX_PLAYERS - 1)
          ? { type: "trade", animal, target, cardIds }
          : null;
      }
      default:
        return null;
    }
  },
  currentPlayer: (state) => (state.phase === "playing" ? state.current : null),
  phase: (state) => state.phase,
  dealMs: () => DEAL_MS,
  settleMs: ({ log }) => {
    const event = log.at(-1)?.event;
    if (!event) return 0;
    const payout = event.type === "auction" && event.payout !== null;
    return movedCards(event) * PER_CARD_MS + (payout ? PAYOUT_MS : 0);
  },
  thinkMs: ({ step }) =>
    step === "bid" || step === "pay" ? BID_MS : CHOOSE_MS,
};
