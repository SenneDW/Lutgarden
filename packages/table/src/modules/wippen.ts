import {
  type Action,
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  type GameView,
  HAND_SIZE,
  MAX_VALUE,
  startNextRound,
  timeOut,
  viewFor,
} from "@lutgarden/wippen";
import type { GameModule } from "../module";
import { isId, isRecord, parseIds } from "../parse";
import { BOT_MS, PER_CARD_MS } from "../timing";

/** Four cards for one player, dealt two at a time; the pot takes as long. */
const DEAL_HAND_MS = 700;
/** Before new hands are dealt, everyone gets to see the last card of the old ones. */
const LAST_CARD_MS = 900;
/** Someone emptied the pot, and gets off their seat for it. */
const WIP_MS = 1600;
/** No more cards than this can ever be taken at once. */
const MOST_CARDS = 52;

const dealtHands = ({ players }: GameState) => players.length * DEAL_HAND_MS;

export const wippen: GameModule<GameState, Action, GameView> = {
  create: ({ seed, playerNames }) => createGame({ seed, playerNames }),
  again: (old, playerNames) =>
    createGame({ seed: old.rng, playerNames, scoreTarget: old.scoreTarget }),
  apply: (state, player, action) => applyAction(state, player, action),
  timeOut,
  nextRound: startNextRound,
  view: viewFor,
  bot: (view, strength) => chooseAction(view, { strength }),
  parseAction: (value) => {
    if (!isRecord(value) || !isId(value.cardId)) return null;
    const { cardId } = value;
    switch (value.type) {
      case "take": {
        const potIds = parseIds(value.potIds, 1, MOST_CARDS);
        return potIds && { type: "take", cardId, potIds };
      }
      case "build": {
        const potIds = parseIds(value.potIds, 1, MOST_CARDS);
        const worth = value.value;
        if (typeof worth !== "number" || !Number.isInteger(worth)) return null;
        if (worth < 1 || worth > MAX_VALUE) return null;
        return potIds && { type: "build", cardId, potIds, value: worth };
      }
      case "lay":
        return { type: "lay", cardId };
      default:
        return null;
    }
  },
  currentPlayer: ({ phase, current }) => (phase === "playing" ? current : null),
  phase: ({ phase }) => phase,
  dealMs: (state) => dealtHands(state) + DEAL_HAND_MS,
  // Every few turns the hands are empty and everyone gets new cards before the next turn.
  settleMs: (state) => {
    const { lastMove } = state;
    if (!lastMove) return 0;
    const moved = lastMove.kind === "take" ? lastMove.taken.length + 1 : 1;
    return (
      Math.min(moved, HAND_SIZE) * PER_CARD_MS +
      (lastMove.wip ? WIP_MS : 0) +
      (lastMove.dealt ? LAST_CARD_MS + dealtHands(state) : 0)
    );
  },
  thinkMs: () => BOT_MS,
};
