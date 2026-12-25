/**
 * Wippen: a fishing game with a deck of 52 cards, for 2 to 4 players. Everyone holds four cards
 * and four more lie open in the pot. In turn, you play one card: take cards from the pot with it
 * (the same rank, or number cards that add up to it), build towards a card you still hold, or lay
 * it down when there is nothing to take. Emptying the pot is a "wip", worth a point. When the
 * hands are empty everyone gets four new cards, until the deck is gone and the round is scored.
 */

import type { Card, CardId, CardView } from "@lutgarden/cards";

export {
  ACE,
  type Card,
  type CardId,
  type CardView,
  isRed,
  JACK,
  KING,
  QUEEN,
  RANKS,
  type Rank,
  SUITS,
  type Suit,
} from "@lutgarden/cards";

/** A card whose face is known. */
export interface KnownCard {
  id: CardId;
  face: Card;
}

/**
 * Cards put together to be taken as one, by whoever plays a card of its value. A double build
 * holds that value twice or more; from then on its value is fixed.
 */
export interface Build {
  value: number;
  double: boolean;
  /** Who built or changed it last. They have to keep a card of its value until it is taken. */
  owner: number;
}

/** A place in the pot: one loose card, or a build with its cards. */
export interface PotStack {
  /** Where it lies on the table. It keeps this spot as long as it lies there. */
  spot: number;
  cardIds: CardId[];
  build: Build | null;
}

export interface Player {
  name: string;
  hand: CardId[];
  /** Cards won this round. */
  taken: CardId[];
  /** One card in `taken` for every wip, which lies crosswise to count them. */
  wips: CardId[];
}

/**
 * - playing: someone has to play a card.
 * - round-over: the deck is gone and the round has been scored.
 * - match-over: a round has been scored in which a player reached the score target.
 */
export type Phase = "playing" | "round-over" | "match-over";

/** What the last turn did, so the UI can tell the players. All of it is public. */
export interface LastMove {
  player: number;
  kind: "take" | "build" | "lay";
  /** At a table with other people the hourglass ran out, and the table played for them. */
  timeout: boolean;
  /** The card played from the hand. */
  card: Card;
  /** take: the cards that came out of the pot. */
  taken: Card[];
  /** build: what lies there now. `raised` when an existing build got a higher value. */
  build: { value: number; double: boolean; raised: boolean } | null;
  /** The pot was emptied, for a point. */
  wip: boolean;
  /** Every hand was empty, so everyone got new cards after this move. */
  dealt: boolean;
  /** The round ended with cards in the pot: how many went to whoever took last. */
  leftover: { player: number; count: number } | null;
}

/** What one player's cards were worth in a round. */
export interface RoundScore {
  cards: number;
  spades: number;
  /** Had the most cards, or spades, alone. */
  mostCards: boolean;
  mostSpades: boolean;
  tenOfDiamonds: boolean;
  twoOfSpades: boolean;
  aces: number;
  wips: number;
  points: number;
}

/** The full truth of a game. Only the engine and the table server see this. */
export interface GameState {
  version: 1;
  cards: Record<CardId, Card>;
  players: Player[];
  /** Cards still to be dealt; the last one is on top. */
  stock: CardId[];
  pot: PotStack[];
  /** Who took cards last this round: they get what is left in the pot at the end. */
  lastTaker: number | null;
  phase: Phase;
  current: number;
  /** Deals the whole round. */
  dealer: number;
  round: number;
  /** The match ends after the round in which a player reaches this many points. */
  scoreTarget: number;
  /** Total points per player over all rounds so far. */
  scores: number[];
  lastRound: RoundScore[] | null;
  lastMove: LastMove | null;
  turn: number;
  /** State of the seeded random generator, so every game can be replayed. */
  rng: number;
  /** Counter for new card ids. */
  nextId: number;
}

/**
 * Every turn plays one card from the hand. The names differ from the other games' moves on
 * purpose: a table reads a move before it knows which game it is for.
 * - take: with these cards from the pot. A build is taken whole.
 * - build: put it with these cards from the pot, to be worth `value` together (or each group of
 *   them), for a card of that value you still hold.
 * - lay: in the pot; only when no card in your hand can take anything.
 */
export type Action =
  | { type: "take"; cardId: CardId; potIds: CardId[] }
  | { type: "build"; cardId: CardId; potIds: CardId[]; value: number }
  | { type: "lay"; cardId: CardId };

export type ApplyResult =
  | { ok: true; state: GameState }
  | { ok: false; error: ApplyError };

/** Why a move was refused. A code, not a message: the UI decides how to say it. */
export type ApplyError = "game-over" | "not-your-turn" | "illegal-move";

/** What exactly is wrong with an illegal move, for the player who tried it. */
export type MoveProblem =
  /** Not a card in your hand, or not cards in the pot (or only a part of a build). */
  | "unknown-card"
  /** These cards don't match the card, or don't add up to it. */
  | "no-match"
  /** With three jacks, queens or kings in the pot, the fourth takes them all; otherwise one. */
  | "face-count"
  /** You hold no other card of the value you build for. */
  | "no-card-for-build"
  /** The value of a double build can't change any more. */
  | "double-is-fixed"
  /** Jacks, queens and kings don't add up. */
  | "faces-dont-build"
  /** This is your last card for a build of yours: it has to take that build. */
  | "keep-for-build"
  /** There is still something to take, so you can't just lay a card down. */
  | "must-take";

export interface PlayerView {
  name: string;
  hand: CardView[];
  /** Cards won this round, face down until the round is scored. */
  taken: CardView[];
  wips: CardId[];
  score: number;
}

/** A place in the pot, as everyone sees it. */
export interface PotView {
  spot: number;
  cards: KnownCard[];
  build: Build | null;
}

/** What one player is allowed to see. The UI only ever draws this. */
export interface GameView {
  me: number;
  players: PlayerView[];
  /** Cards still to be dealt, face down. */
  stock: CardView[];
  pot: PotView[];
  /**
   * Every card taken this round. Everyone at the table saw them go by, so this is public; it lets
   * a player (or bot) count cards without remembering every turn.
   */
  seen: Card[];
  lastTaker: number | null;
  phase: Phase;
  current: number;
  dealer: number;
  round: number;
  scoreTarget: number;
  lastRound: RoundScore[] | null;
  lastMove: LastMove | null;
  turn: number;
}
