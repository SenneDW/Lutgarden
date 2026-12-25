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
import type {
  Action as PresidentenAction,
  GameState as PresidentenState,
  GameView as PresidentenView,
} from "@lutgarden/presidenten";
import type {
  Action as WippenAction,
  GameState as WippenState,
  GameView as WippenView,
} from "@lutgarden/wippen";

/** The games of the café. A table is opened for one of them. */
export const GAMES = [
  "lutgarde",
  "presidenten",
  "koehandel",
  "wippen",
] as const;
export type GameId = (typeof GAMES)[number];

export function isGameId(value: unknown): value is GameId {
  return (GAMES as readonly unknown[]).includes(value);
}

/** How many chairs a table for each game can have. */
export const SEATS: Readonly<Record<GameId, readonly number[]>> = {
  lutgarde: [2, 3, 4],
  presidenten: [3, 4, 5],
  koehandel: [3, 4, 5],
  wippen: [2, 3, 4],
};

/** What a player sees of each game, and what they can do in it. */
export interface GameViews {
  lutgarde: LutgardeView;
  presidenten: PresidentenView;
  koehandel: KoehandelView;
  wippen: WippenView;
}
export interface GameActions {
  lutgarde: LutgardeAction;
  presidenten: PresidentenAction;
  koehandel: KoehandelAction;
  wippen: WippenAction;
}
export type AnyAction = GameActions[GameId];
export type AnyView = GameViews[GameId];

/** The full truth of each game: only the table itself (on the server) ever has it. */
export interface GameStates {
  lutgarde: LutgardeState;
  presidenten: PresidentenState;
  koehandel: KoehandelState;
  wippen: WippenState;
}
export type AnyState = GameStates[GameId];
