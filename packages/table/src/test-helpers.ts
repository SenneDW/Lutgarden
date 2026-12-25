import type { Strength } from "@lutgarden/engine";
import type { AnyAction, GameId } from "./games";
import { moduleOf } from "./modules";
import { type Level, parseClientMessage } from "./protocol";
import {
  newTable,
  nextWake,
  reduce,
  type TableEvent,
  type TableState,
  viewOf,
} from "./table";

export const ANN = "ann-key-0123456789abcdef";
export const BEN = "ben-key-0123456789abcdef";
export const CAS = "cas-key-0123456789abcdef";
export const DAN = "dan-key-0123456789abcdef";
export const EVA = "eva-key-0123456789abcdef";
/** When every test starts. */
export const T0 = 1_000_000;

/** Someone at the table: their key and the name they typed. */
export type Person = [key: string, name: string];
export const PEOPLE: readonly Person[] = [
  [ANN, "Ann"],
  [BEN, "Ben"],
  [CAS, "Cas"],
  [DAN, "Dan"],
  [EVA, "Eva"],
];

export function step<G extends GameId>(
  state: TableState<G>,
  event: TableEvent,
  now = T0,
): TableState<G> {
  const result = reduce(state, event, now);
  if (!result.ok) throw new Error(result.error);
  return result.state as TableState<G>;
}

export function errorOf(state: TableState, event: TableEvent, now = T0) {
  const result = reduce(state, event, now);
  return result.ok ? null : result.error;
}

export interface TableOptions {
  seats?: number;
  level?: Level;
  strength?: Strength;
  quick?: boolean;
}

/** A table for this game with these people sitting down, in order. */
export function tableFor<G extends GameId>(
  game: G,
  people: readonly Person[],
  {
    seats = 4,
    level = "standard",
    strength = "hard",
    quick = false,
  }: TableOptions = {},
): TableState<G> {
  let s = newTable(
    "BCDFG",
    { game, seats, level, strength, quick },
    T0,
  ) as TableState<G>;
  for (const [key, name] of people) s = step(s, { type: "hello", key, name });
  return s;
}

/** The same table once its host started the game. */
export function startedFor<G extends GameId>(
  game: G,
  people: readonly Person[],
  fill: boolean,
  options: TableOptions = {},
  seed = 7,
): TableState<G> {
  const key = people[0]?.[0] ?? "";
  const s = tableFor(game, people, options);
  return step(s, { type: "start", key, fill, seed });
}

export const keyOf = (state: TableState, chair: number) =>
  state.chairs[chair]?.key ?? "";

/** Whose turn it is, or null when nobody has to do anything. */
export function currentOf(state: TableState): number | null {
  const { gameId = "lutgarde", game } = state;
  return game && moduleOf(gameId).currentPlayer(game);
}

/** What the person on this chair would do, going by nothing but the view they get. */
export function choiceOf(state: TableState, chair: number): AnyAction {
  const { gameId, game } = viewOf(state, keyOf(state, chair), T0);
  const action = game && moduleOf(gameId).bot(game, "medium");
  if (!action) throw new Error("no move");
  return action;
}

/** Sends a move the way it travels: as text that the server checks field by field. */
export function sent(action: AnyAction): AnyAction {
  const message = parseClientMessage(
    JSON.stringify({ type: "action", action }),
  );
  if (message?.type !== "action") throw new Error("refused message");
  return message.action;
}

export interface Played<G extends GameId> {
  state: TableState<G>;
  now: number;
}

/**
 * Plays on until `done`: the people move as soon as it is their turn, the grandmothers when the
 * table wakes up for them, and after a round everyone is ready. The clock moves along.
 */
export function playUntil<G extends GameId>(
  { state, now }: Played<G>,
  done: (state: TableState<G>) => boolean,
): Played<G> {
  let s = state;
  let at = now;
  for (let i = 0; i < 20_000; i++) {
    if (done(s)) return { state: s, now: at };
    const chair = currentOf(s);
    if (chair !== null && s.chairs[chair]?.kind === "person") {
      at += 1000;
      const action = sent(choiceOf(s, chair));
      s = step(s, { type: "action", key: keyOf(s, chair), action }, at);
    } else if (chair === null) {
      for (const c of s.chairs) {
        if (c.kind === "person" && c.key && s.nextRoundAt !== null) {
          s = step(s, { type: "ready", key: c.key }, at);
        }
      }
    } else {
      at = nextWake(s) ?? at;
      s = step(s, { type: "wake" }, at);
    }
  }
  throw new Error("this match never ends");
}

export const matchIsOver = (state: TableState) =>
  state.game?.phase === "match-over";
