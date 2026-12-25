import type {
  Action as LutgardeAction,
  GameState as LutgardeState,
  GameView as LutgardeView,
} from "@lutgarden/engine";
import type {
  Action as KoehandelAction,
  GameState as KoehandelState,
  GameView as KoehandelView,
} from "@lutgarden/koehandel";

/** The games of the café. A table is opened for one of them. */
export const GAMES = ["lutgarde", "koehandel"] as const;
export type GameId = (typeof GAMES)[number];

export function isGameId(value: unknown): value is GameId {
  return (GAMES as readonly unknown[]).includes(value);
}

/** How many chairs a table for each game can have. */
export const SEATS: Readonly<Record<GameId, readonly number[]>> = {
  lutgarde: [2, 3, 4],
  koehandel: [3, 4, 5],
};

/** What a player sees of each game, and what they can do in it. */
export interface GameViews {
  lutgarde: LutgardeView;
  koehandel: KoehandelView;
}
export interface GameActions {
  lutgarde: LutgardeAction;
  koehandel: KoehandelAction;
}
export type AnyAction = GameActions[GameId];
export type AnyView = GameViews[GameId];

/** The full truth of each game: only the table itself (on the server) ever has it. */
export interface GameStates {
  lutgarde: LutgardeState;
  koehandel: KoehandelState;
}
export type AnyState = GameStates[GameId];
