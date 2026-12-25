/**
 * Presidenten: a climbing game with a deck of 52 cards and two jokers, for 3 to 5 players. The
 * whole deck is dealt; players take turns in tricks, each play matching the size of the last
 * one with a higher rank, and try to empty their hand first. A joker beats everything. The
 * finishing order gives the titles (president … stront) and the points; in the next round the
 * stront gives the president their best cards, and gets cards the president chooses.
 */

import type { CardId, PlayingCard } from "@lutgarden/cards";

/** A card of this game: one of the 52, or a joker. */
export type Card = PlayingCard;

/** A card as one player sees it: `face` is null when it is face down. */
export interface CardView {
  id: CardId;
  face: Card | null;
}

export {
  ACE,
  type CardId,
  isJoker,
  isRed,
  JACK,
  JOKERS,
  type Joker,
  KING,
  QUEEN,
  RANKS,
  type Rank,
  SUITS,
  type Suit,
} from "@lutgarden/cards";

/** A title from the finishing order. The UI translates the code. */
export type Place =
  | "president"
  | "vicepresident"
  | "burger"
  | "vicestront"
  | "stront";

export interface Player {
  name: string;
  hand: CardId[];
}

/**
 * - exchange: from round 2, before the first trick: the president, and then the vicepresident,
 *   choose which cards they give away (`current` is who has to choose).
 * - playing: tricks are being played.
 * - round-over: one player is left with cards; the round has been scored.
 * - match-over: a round has been scored in which a player reached the score target.
 */
export type Phase = "exchange" | "playing" | "round-over" | "match-over";

/** The size and strength of a play. Power: 3 → 0 … ace → 11, joker → 13 (see `power`). */
export interface Play {
  count: number;
  power: number;
}

/** One play on the current trick. */
export interface TrickPlay {
  player: number;
  cardIds: CardId[];
}

/**
 * Cards handed over at the start of a round (after round 1), all at the same time. The ids stay
 * in the giver's hand: there they now stand for the cards that came back. So nobody can tell by
 * its id that a card was exchanged. `card` is what was given.
 */
export interface Exchange {
  from: number;
  to: number;
  cards: { id: CardId; card: Card }[];
}

/** What the last turn did, so the UI can tell the players. All of it is public. */
export interface LastMove {
  player: number;
  /**
   * "timeout": at a table with other people the hourglass ran out: the player passed, or,
   * when leading, played their lowest single card (in `cards`).
   */
  kind: "play" | "pass" | "timeout";
  /** The cards played; empty for a pass. */
  cards: Card[];
  /**
   * After this move the trick was cleared and `leader` leads: everyone else had passed, or this
   * was a joker, which nobody can beat.
   */
  cleared: boolean;
  /** The player emptied their hand with this move and took the next finishing place. */
  out: boolean;
}

export interface RoundResult {
  /** Players in finishing order: the president first, the stront last. */
  order: number[];
  /** Points per player (by seat) for this round. */
  points: number[];
}

/** The full truth of a game. Only the engine (and later the server) sees this. */
export interface GameState {
  version: 3;
  cards: Record<CardId, Card>;
  players: Player[];
  /** The plays of the current trick, in order; the last one is the one to beat. */
  trick: TrickPlay[];
  /** Every card from tricks cleared this round, lying face down aside. */
  cleared: CardId[];
  /** Per player: passed in this trick (a pass is final until the trick ends). */
  passed: boolean[];
  /** Players who went out this round, in order. */
  finished: number[];
  /** Per player, the title from the previous round; null in round 1. */
  places: Place[] | null;
  /**
   * The cards handed over at the start of this round; empty in round 1. In the phase "exchange"
   * it holds what the president chose to give so far, and nothing has changed hands yet.
   */
  exchange: Exchange[];
  phase: Phase;
  current: number;
  dealer: number;
  /** Who led the current trick. */
  leader: number;
  round: number;
  /** The match ends after the round in which a player reaches this many points. */
  scoreTarget: number;
  /** Total points per player over all rounds so far. */
  scores: number[];
  lastRound: RoundResult | null;
  lastMove: LastMove | null;
  turn: number;
  /** State of the seeded random generator, so every game can be replayed. */
  rng: number;
  /** Counter for new card ids. */
  nextId: number;
}

/**
 * - play: one or more cards of the same rank, with 2s standing in for that rank. When
 *   following: at least as many cards as the last play, and stronger. Or one joker, on
 *   anything. Only someone with nothing but 2s left may play 2s on their own; they count as
 *   aces.
 * - pass: only when following; final for the rest of the trick.
 * - give: the president or vicepresident chooses the cards to give away.
 */
export type Action =
  | { type: "play"; cardIds: CardId[] }
  | { type: "pass" }
  | { type: "give"; cardIds: CardId[] };

export type ApplyResult =
  | { ok: true; state: GameState }
  | { ok: false; error: ApplyError };

/** Why a move was refused. A code, not a message: the UI decides how to say it. */
export type ApplyError = "game-over" | "not-your-turn" | "illegal-move";

/**
 * What a player can do right now.
 * - lead: the trick is empty: play any valid play (no pass).
 * - follow: play `count` or more cards with a higher power than `power`, or a joker, or pass.
 * - give: choose `count` cards for player `to`.
 */
export type TurnOptions =
  | { kind: "wait" }
  | { kind: "lead" }
  | { kind: "give"; count: number; to: number }
  | ({ kind: "follow" } & Play);

export interface PlayerView {
  name: string;
  hand: CardView[];
  score: number;
  /** Title from the previous round; null in round 1. */
  place: Place | null;
  /** Passed in the current trick. */
  passed: boolean;
  /** Finishing index this round (0 = first out), or null while still playing. */
  finishedAt: number | null;
}

export interface TrickPlayView {
  player: number;
  cards: CardView[];
}

export interface ExchangeView {
  from: number;
  to: number;
  /**
   * Face up only for the giver and the receiver (and for everyone once the round is over). Only
   * the giver gets the real ids: the places in their hand the cards came from.
   */
  cards: CardView[];
}

/** What one player is allowed to see. The UI only ever draws this. */
export interface GameView {
  me: number;
  players: PlayerView[];
  trick: TrickPlayView[];
  /** Cards from cleared tricks, face down. */
  cleared: CardView[];
  /**
   * How many cards of each rank (index = rank, 1 = ace … 13 = king; 0 = joker) were played
   * this round, on cleared tricks and the current one. Everyone at the table saw them go by, so
   * this is public; it lets a player (or bot) count cards without remembering every trick.
   */
  played: number[];
  phase: Phase;
  current: number;
  dealer: number;
  leader: number;
  round: number;
  scoreTarget: number;
  lastRound: RoundResult | null;
  lastMove: LastMove | null;
  /** While the cards are still being chosen: only what you gave yourself. */
  exchange: ExchangeView[];
  turn: number;
  options: TurnOptions;
}
