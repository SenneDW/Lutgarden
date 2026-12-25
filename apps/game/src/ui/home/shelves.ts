import { GRANDMOTHERS, type Grandmother } from "../../game/opponents";
import type { Cover } from "./cover";

/** Everything the hub shows of one game. The hub knows no game by name: it only reads this. */
export interface ShelfGame<Id extends string = string> {
  id: Id;
  name: string;
  /** The address of its menu. */
  href: string;
  line: string;
  about: string;
  /** How many people can play it, for every number that works. */
  seats: readonly number[];
  minutes: number;
  fromAge: number;
  colour: string;
  cover: Cover;
  beaten: readonly Grandmother[];
  /** Where you were in the game you left, in a few words; null when there is none. */
  resume: string | null;
  /** When you last played it (ms since 1970); 0 when we don't know. */
  playedAt: number;
}

/** The games you can go on with, the one you played last first. */
export function resumable<G extends ShelfGame>(games: readonly G[]): G[] {
  // Sorting keeps the order of the café for games without a time.
  return games
    .filter((g) => g.resume !== null)
    .sort((a, b) => b.playedAt - a.playedAt);
}

export const LENGTHS = ["short", "medium", "long"] as const;
export type Length = (typeof LENGTHS)[number];

/** About a quarter of an hour, about half an hour, or longer. */
export function lengthOf(minutes: number): Length {
  if (minutes <= 20) return "short";
  return minutes <= 40 ? "medium" : "long";
}

/** What you want to play; null leaves it open. */
export interface Filter {
  players: number | null;
  length: Length | null;
}
export const NO_FILTER: Filter = { players: null, length: null };

export function filterGames<G extends ShelfGame>(
  games: readonly G[],
  { players, length }: Filter,
): G[] {
  return games.filter(
    (g) =>
      (players === null || g.seats.includes(players)) &&
      (length === null || lengthOf(g.minutes) === length),
  );
}

/** From this many games on, choosing by players and length is quicker than just looking. */
export const FILTER_FROM = 7;

/** What there is to choose from: only what some game has, and nothing while there are few. */
export function filterChoices(games: readonly ShelfGame[]): {
  players: number[];
  lengths: Length[];
} {
  if (games.length < FILTER_FROM) return { players: [], lengths: [] };
  const players = [...new Set(games.flatMap((g) => g.seats))].sort(
    (a, b) => a - b,
  );
  const lengths = LENGTHS.filter((l) =>
    games.some((g) => lengthOf(g.minutes) === l),
  );
  return {
    players: players.length > 1 ? players : [],
    lengths: lengths.length > 1 ? lengths : [],
  };
}

/** "3–5", or "4" when it only works with four. */
export function playersRange(seats: readonly number[]): string {
  const [least, most] = [Math.min(...seats), Math.max(...seats)];
  return least === most ? `${least}` : `${least}–${most}`;
}

/** Whom you beat in a game, short enough for the ticket on the shelf. */
export function beatenLine(beaten: readonly Grandmother[]): string {
  const left = GRANDMOTHERS.filter((name) => !beaten.includes(name));
  if (left.length === 0) return "alle vier verslagen";
  if (left.length === 1) return `alleen ${left[0]} nog`;
  const won = GRANDMOTHERS.filter((name) => beaten.includes(name));
  if (won.length === 0) return "nog niemand verslagen";
  // Two names fill the ticket on their own; the strokes beside them say the rest.
  return won.length === 1 ? `${won[0]} verslagen` : won.join(" en ");
}

/** How the boxes stand on the shelves (px). */
export interface ShelfPlan {
  columns: number;
  /** How many boxes stand on each shelf, from the top. */
  shelves: number[];
  /** The width of one place on a shelf; the rest of the shelf is left over on both sides. */
  slot: number;
  box: { width: number; height: number };
  /** Room on each side of the boxes, for bottles; 0 when the boxes fill the shelf. */
  side: number;
}

/** The edge of the shelf with the ticket on it, and the room above the next box. */
export const UNDER_BOX = 48;
const BOX = { narrowest: 146, widest: 310, lowest: 170, tallest: 1.42 };
/** A box takes this much of its place; the rest is the gap to the next one. */
const FILL = 0.9;
/** Less room than this beside the boxes looks empty with a bottle in it, so it is shared out. */
const LEAST_SIDE = 130;

/** Divides the games over the shelves, as evenly as possible: the last one is never alone. */
export function divide(count: number, columns: number): number[] {
  const rows = Math.ceil(count / columns);
  return Array.from({ length: rows }, (_, i) =>
    Math.ceil((count - i) / Math.max(1, rows)),
  );
}

/**
 * Chooses how many boxes go next to each other, so that they are as large as they can be while
 * every shelf fits in the room there is. When they can't all fit, as on a phone, the boxes get
 * a good size and the shelves scroll.
 */
export function shelfPlan(
  count: number,
  width: number,
  height: number,
): ShelfPlan {
  let best: { columns: number; box: number } | null = null;
  for (let columns = 1; columns <= Math.max(1, count); columns++) {
    const high = height / Math.ceil(count / columns) - UNDER_BOX;
    if (high < BOX.lowest) continue;
    const box = Math.min(BOX.widest, (width / columns) * FILL, high / 1.02);
    if (box < BOX.narrowest) continue;
    if (!best || box > best.box) best = { columns, box };
  }
  const columns =
    best?.columns ??
    Math.min(Math.max(2, Math.floor(width / 180)), Math.max(2, count));
  const shelves = divide(count, columns);
  const place = width / columns;
  const boxWidth = Math.floor(best?.box ?? Math.min(BOX.widest, place * 0.93));
  const room = best
    ? height / shelves.length - UNDER_BOX
    : Math.max(BOX.lowest + 24, boxWidth * 1.34);
  const boxHeight = Math.floor(Math.min(room, boxWidth * BOX.tallest));
  const slot = Math.min(place, boxWidth * 1.16);
  const side = (width - slot * columns) / 2;
  return {
    columns,
    shelves,
    slot: side < LEAST_SIDE ? place : slot,
    box: { width: boxWidth, height: boxHeight },
    side: side < LEAST_SIDE ? 0 : side,
  };
}
