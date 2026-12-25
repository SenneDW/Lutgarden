import {
  type Action,
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  type GameView,
  startNextRound,
  timeOut,
  viewFor,
} from "@lutgarden/presidenten";
import type { GameModule } from "../module";
import { isRecord, parseIds } from "../parse";
import { BOT_MS, PER_CARD_MS } from "../timing";

/** The whole deck of 54 is dealt, one card at a time. */
const DEAL_ALL_MS = 7000;
/** The cards of the exchange go to the middle of the table, and from there to their new hands. */
const EXCHANGE_MS = 3000;
/** A finished trick is put aside. */
const CLEAR_MS = 700;
/** A joker ends its trick at once: everyone gets to see it before it is put aside. */
const JOKER_MS = 1600;

export const presidenten: GameModule<GameState, Action, GameView> = {
  create: ({ seed, playerNames }) => createGame({ seed, playerNames }),
  again: (old, playerNames) =>
    createGame({ seed: old.rng, playerNames, scoreTarget: old.scoreTarget }),
  apply: (state, player, action) => applyAction(state, player, action),
  timeOut,
  nextRound: startNextRound,
  view: viewFor,
  bot: (view, strength) => chooseAction(view, { strength }),
  parseAction: (value) => {
    if (!isRecord(value)) return null;
    switch (value.type) {
      case "play": {
        // Four of a kind with all four 2s is the biggest play there is.
        const cardIds = parseIds(value.cardIds, 1, 8);
        return cardIds && { type: "play", cardIds };
      }
      case "give": {
        const cardIds = parseIds(value.cardIds, 1, 2);
        return cardIds && { type: "give", cardIds };
      }
      case "pass":
        return { type: "pass" };
      default:
        return null;
    }
  },
  currentPlayer: ({ phase, current }) =>
    phase === "playing" || phase === "exchange" ? current : null,
  // Choosing what to give is a turn like any other, with the hourglass.
  phase: ({ phase }) => (phase === "exchange" ? "playing" : phase),
  dealMs: () => DEAL_ALL_MS,
  settleMs: ({ phase, exchange, lastMove }) => {
    if (!lastMove) {
      return phase === "playing" && exchange.length > 0 ? EXCHANGE_MS : 0;
    }
    const cards = lastMove.cards.length;
    return (
      cards * PER_CARD_MS +
      (lastMove.cleared ? CLEAR_MS : 0) +
      (lastMove.cleared && cards > 0 ? JOKER_MS : 0)
    );
  },
  thinkMs: () => BOT_MS,
};
