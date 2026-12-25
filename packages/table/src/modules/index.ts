import type {
  AnyAction,
  AnyState,
  AnyView,
  GameActions,
  GameId,
  GameStates,
  GameViews,
} from "../games";
import { GAMES } from "../games";
import type { GameModule } from "../module";
import { koehandel } from "./koehandel";
import { lutgarde } from "./lutgarde";
import { presidenten } from "./presidenten";
import { wippen } from "./wippen";

type Modules = {
  readonly [G in GameId]: GameModule<
    GameStates[G],
    GameActions[G],
    GameViews[G]
  >;
};

const MODULES: Modules = { lutgarde, presidenten, koehandel, wippen };

/**
 * The module of a game, for a table that doesn't know which game it has. TypeScript can't see
 * that a table's state belongs to its game id; the table keeps the two together, and checks
 * with `parseAction` that a move belongs to its game.
 */
export function moduleOf(
  game: GameId,
): GameModule<AnyState, AnyAction, AnyView> {
  return MODULES[game];
}

/**
 * A move of any of the games, checked field by field; null when it is none. A message doesn't
 * say which game it is for, so the table still has to check that the move is its own game's.
 */
export function parseAnyAction(value: unknown): AnyAction | null {
  for (const game of GAMES) {
    const action = MODULES[game].parseAction(value);
    if (action) return action;
  }
  return null;
}
