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
} from "@lutgarden/engine";
import type { GameModule } from "../module";
import { isId, isRecord, parseIds } from "../parse";
import { BOT_MS, DEAL_MS, PER_CARD_MS } from "../timing";

const inProgress = ({ phase }: GameState) =>
  phase === "opening" || phase === "playing";

export const lutgarde: GameModule<GameState, Action, GameView> = {
  create: ({ seed, playerNames }) => createGame({ seed, playerNames }),
  again: (old, playerNames) =>
    createGame({ seed: old.rng, playerNames, scoreLimit: old.scoreLimit }),
  // On Standaard (level "hard") nothing is checked beforehand, as at a real table.
  apply: (state, player, action, level) =>
    applyAction(state, player, action, { unchecked: level === "hard" }),
  timeOut,
  nextRound: startNextRound,
  view: viewFor,
  bot: (view, strength) => chooseAction(view, { strength }),
  parseAction: (value) => {
    if (!isRecord(value)) return null;
    switch (value.type) {
      case "play": {
        const cardIds = parseIds(value.cardIds, 1, 52);
        return cardIds && { type: "play", cardIds };
      }
      case "jump":
        return isId(value.cardId)
          ? { type: "jump", cardId: value.cardId }
          : null;
      case "pass":
        return { type: "pass" };
      default:
        return null;
    }
  },
  currentPlayer: (state) => (inProgress(state) ? state.current : null),
  phase: (state) =>
    state.phase === "round-over" || state.phase === "match-over"
      ? state.phase
      : "playing",
  dealMs: () => DEAL_MS,
  settleMs: ({ lastMove }) => {
    // Nobody could open, so the cards were dealt again.
    if (lastMove?.kind === "redeal") return DEAL_MS;
    const moved =
      (lastMove?.cards.length ?? 0) +
      (lastMove?.drew ?? 0) +
      (lastMove?.forced?.count ?? 0);
    return moved * PER_CARD_MS;
  },
  thinkMs: () => BOT_MS,
};
