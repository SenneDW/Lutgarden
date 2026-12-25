import type { Strength } from "@lutgarden/engine";
import type { Level } from "./protocol";

/** What the table chose before the cards are dealt. */
export interface NewMatch {
  seed: number;
  playerNames: string[];
  /** Koehandel: the short version. Other games ignore it. */
  quick: boolean;
}

/** Where a match is, for the table. How a game calls it inside is its own business. */
export type MatchPhase = "playing" | "round-over" | "match-over";

/** What a game says to a move. Every game refuses with the same codes. */
export type Applied<State> =
  | { ok: true; state: State }
  | { ok: false; error: "game-over" | "not-your-turn" | "illegal-move" };

/**
 * A game as the table drives it, without knowing its rules. Every game is a package of its own
 * with pure functions on a plain JSON state; its module only passes them on, and adds what a
 * table needs besides: reading a move that came in over the network, and how much time things
 * take on screen.
 */
export interface GameModule<State, Action, View> {
  create(match: NewMatch): State;
  /**
   * Another match for the same chairs, with the same settings. The old game's random state,
   * which no player sees, seeds the new shuffle.
   */
  again(old: State, playerNames: string[]): State;
  /** A move. `level` is the table's: Lutgarde on "hard" lets mistakes happen. */
  apply(
    state: State,
    player: number,
    action: Action,
    level: Level,
  ): Applied<State>;
  /** The hourglass ran out: the most ordinary move for this player. */
  timeOut(state: State, player: number): Applied<State>;
  /** The next round, after "round-over". A game with a single round never gets there. */
  nextRound(state: State): State;
  /** Everything this player may see, and nothing more. */
  view(state: State, player: number): View;
  /** What a grandmother does; null when she has nothing to do. She sees only her own view. */
  bot(view: View, strength: Strength): Action | null;
  /** A move of this game out of a message, checked field by field; null when it isn't one. */
  parseAction(value: unknown): Action | null;
  /** Whose turn it is; null when nobody has to do anything now. */
  currentPlayer(state: State): number | null;
  phase(state: State): MatchPhase;
  /** How long the cards take to be dealt, before the first turn of a round. */
  dealMs(state: State): number;
  /** How long the cards that moved in the last turn need to lie still. */
  settleMs(state: State): number;
  /** How long a grandmother thinks about the turn she has now. */
  thinkMs(state: State): number;
}
