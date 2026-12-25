import { STRENGTHS, type Strength } from "@lutgarden/engine";
import {
  type AnyAction,
  GAMES,
  type GameId,
  type GameViews,
  isGameId,
  SEATS,
} from "./games";
import { parseAnyAction } from "./modules";
import { isRecord } from "./parse";

/**
 * What the game and the table server say to each other: one WebSocket per player, JSON
 * messages. The server always sends a full snapshot of the table as that player may see it,
 * so a player who reconnects only needs the latest one.
 */

/** Seconds a person has for a turn before the hourglass runs out. */
export const TURN_SECONDS = 120;
/** After a round, the next one starts when everyone is ready, or after this many seconds. */
export const NEXT_ROUND_SECONDS = 30;
/** Missed turns in a row after which the others are asked to let a grandmother take over. */
export const MISSES_BEFORE_REPLACE = 2;
export const NAME_MIN = 2;
export const NAME_MAX = 16;
/** Invite codes: five letters without vowels, so a code never spells a word. */
export const CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
export const CODE_LENGTH = 5;
/** The grandmothers who fill empty chairs, in this order. */
export const GRANDMOTHERS = ["Lut", "Annie", "Lilianne", "Janine"] as const;

export type Level = "standard" | "hard";
/** waiting: for people to sit down. closed: the table is gone. */
export type TablePhase = "waiting" | "playing" | "paused" | "closed";
/** rematch: another match at this table, with the same people, after the last one ended. */
export type VoteKind = "pause" | "resume" | "replace" | "rematch";

export interface ChairView {
  /** A grandmother may play in a person's chair; then `name` is still that person's. */
  kind: "person" | "grandmother" | "empty";
  name: string;
  connected: boolean;
}

export interface VoteView {
  kind: VoteKind;
  /** For "replace": the chair a grandmother would take over. */
  about: number | null;
  /** Chairs that said yes. */
  yes: number[];
  /** Chairs whose yes is needed. */
  voters: number[];
}

/** The table as one player sees it, without its game. */
export interface TableBase {
  code: string;
  seats: number;
  level: Level;
  /** How well the grandmothers at this table play. */
  strength: Strength;
  /** Koehandel: the short version, with two animals at a time. */
  quick: boolean;
  phase: TablePhase;
  host: number | null;
  /** Your chair; null when you don't sit at this table. */
  me: number | null;
  chairs: ChairView[];
  /** When the hourglass of the person whose turn it is runs out. */
  deadline: number | null;
  /** While paused: what was left of that hourglass. */
  remaining: number | null;
  vote: VoteView | null;
  /** After a round: chairs that pressed "Volgende ronde". */
  ready: number[];
  nextRoundAt: number | null;
  /** The server's clock when it sent this, so the client can correct its own. */
  now: number;
}

/**
 * The table as one player sees it. Times are the server's clock, in milliseconds. `game` is
 * your own view of the game, once it has started; `gameId` says which game that is.
 */
export type TableView = {
  [G in GameId]: TableBase & { gameId: G; game: GameViews[G] | null };
}[GameId];

export type ClientMessage =
  | { type: "hello"; key: string; name: string }
  | { type: "start"; fill: boolean }
  | { type: "action"; action: AnyAction }
  | { type: "vote"; kind: VoteKind; yes: boolean }
  | { type: "ready" }
  /** The host, after a match: back to the waiting room, where the table can be changed. */
  | { type: "reopen" }
  /** The host, in the waiting room: other settings for the table. */
  | { type: "settings"; settings: NewTable }
  | { type: "leave" };

/**
 * A sign of life next to the messages: the browser sends PING, the server answers PONG. A
 * connection can die without either side being told; this is how both notice.
 */
export const PING = "ping";
export const PONG = "pong";
/** How often a browser sends one (ms). No answer by the next one: it connects again. */
export const PING_MS = 10_000;
/**
 * After this long without one the server takes the player for away (ms). Browsers let a page in
 * the background act only once a minute, so it is well over that.
 */
export const SILENT_MS = 90_000;

/** Why the table refused something. A code: the game says it in Dutch. */
export type TableError =
  | "unknown-table"
  | "full"
  | "started"
  | "not-host"
  | "too-few"
  | "bad-name"
  | "not-seated"
  | "paused"
  | "game-over"
  | "not-your-turn"
  | "illegal-move"
  | "no-vote"
  | "bad-message"
  | "too-fast"
  /** Fewer chairs than there are people sitting at the table. */
  | "seats-taken";

export type ServerMessage =
  | { type: "table"; table: TableView }
  | { type: "error"; code: TableError }
  /** You left the table; the server closes the connection after this. */
  | { type: "left" };

export interface NewTable {
  /** Which game is played at the table; Lutgarde when an older client leaves it out. */
  game: GameId;
  seats: number;
  level: Level;
  /**
   * How well the grandmothers who fill empty chairs play, as the person who opens the table
   * chose.
   */
  strength: Strength;
  /** Koehandel: the short version, with two animals at a time. Other games ignore it. */
  quick: boolean;
}

/** Tables opened before the grandmothers had levels: they played as "hard" (Moeilijk). */
export const DEFAULT_STRENGTH: Strength = "hard";

/**
 * A message from a player, checked field by field; null when it isn't one. A move is checked
 * for its shape only: whether it belongs to the table's game, and is allowed, is for the table.
 */
export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > 4096) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  switch (value.type) {
    case "hello":
      return typeof value.key === "string" &&
        /^[\w-]{16,64}$/.test(value.key) &&
        typeof value.name === "string" &&
        value.name.length <= 64
        ? { type: "hello", key: value.key, name: value.name }
        : null;
    case "start":
      return typeof value.fill === "boolean"
        ? { type: "start", fill: value.fill }
        : null;
    case "action": {
      const action = parseAnyAction(value.action);
      return action ? { type: "action", action } : null;
    }
    case "vote":
      return (value.kind === "pause" ||
        value.kind === "resume" ||
        value.kind === "replace" ||
        value.kind === "rematch") &&
        typeof value.yes === "boolean"
        ? { type: "vote", kind: value.kind, yes: value.yes }
        : null;
    case "ready":
      return { type: "ready" };
    case "reopen":
      return { type: "reopen" };
    case "settings": {
      const settings = parseSettings(value.settings);
      return settings ? { type: "settings", settings } : null;
    }
    case "leave":
      return { type: "leave" };
    default:
      return null;
  }
}

/**
 * Settings, checked field by field; null when they aren't valid. The number of chairs may be
 * one of another game: a table that changes games moves it to the nearest that fits.
 */
function parseSettings(value: unknown): NewTable | null {
  if (!isRecord(value)) return null;
  const {
    game = "lutgarde",
    seats,
    level,
    strength = DEFAULT_STRENGTH,
    quick = false,
  } = value;
  if (!isGameId(game) || typeof quick !== "boolean") return null;
  if (typeof seats !== "number") return null;
  if (!GAMES.some((g) => SEATS[g].includes(seats))) return null;
  if (level !== "standard" && level !== "hard") return null;
  if (!(STRENGTHS as readonly unknown[]).includes(strength)) return null;
  return { game, seats, level, strength: strength as Strength, quick };
}

/** The settings for a new table, checked; null when they aren't valid for its game. */
export function parseNewTable(value: unknown): NewTable | null {
  const settings = parseSettings(value);
  return settings && SEATS[settings.game].includes(settings.seats)
    ? settings
    : null;
}

/** A new invite code from random numbers (one per letter, 0 to 1). */
export function makeCode(random: () => number): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)];
  }
  return code;
}

/** An invite code as someone typed it, cleaned up; null when it can't be one. */
export function cleanCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[^A-Z]/g, "");
  if (code.length !== CODE_LENGTH) return null;
  return [...code].every((c) => CODE_LETTERS.includes(c)) ? code : null;
}

/** A name as someone typed it, cleaned up; null when it is too short or too long. */
export function cleanName(text: string): string | null {
  const name = text.replace(/\p{C}/gu, "").replace(/\s+/g, " ").trim();
  const length = [...name].length;
  return length >= NAME_MIN && length <= NAME_MAX ? name : null;
}
