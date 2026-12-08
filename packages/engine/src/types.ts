/**
 * Lutgarde: a shedding game with a standard 52-card deck. Players get 7 cards (dealt 2-3-2)
 * and try to empty their hand by playing cards that fit the top of the discard pile; whoever
 * can't must "jump" and draw penalty cards. Cards left in hand count as penalty points.
 * The player-facing rules live in apps/game/src/ui/RulesDialog.tsx.
 */

/** A standard 52-card deck (French suits), without jokers. */
export const SUITS = ["hearts", "diamonds", "clubs", "spades"] as const;
export type Suit = (typeof SUITS)[number];

/** 1 = ace, 2–10 = number cards, 11 = jack, 12 = queen, 13 = king. Ranks wrap: K → A → 2. */
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export const RANKS: readonly Rank[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
];

export const ACE: Rank = 1;
export const JACK: Rank = 11;
export const QUEEN: Rank = 12;
export const KING: Rank = 13;

export interface Card {
  suit: Suit;
  rank: Rank;
}

export function isRed(suit: Suit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

/** Opaque id. It says nothing about the card, so a client can hold ids of hidden cards. */
export type CardId = string;

export interface Player {
  name: string;
  hand: CardId[];
}

/**
 * - opening: the round has just been dealt; a player who can't open passes. When nobody can
 *   open, the same dealer deals again.
 * - playing: normal turns.
 * - round-over / match-over: a hand is empty and the round has been scored.
 */
export type Phase = "opening" | "playing" | "round-over" | "match-over";

/** What the last turn did, so the UI can tell the players. All of it is public. */
export interface LastMove {
  player: number;
  /**
   * "redeal": nobody could open, so the cards were dealt again; `player` passed last.
   * "timeout": at a table with other people the hourglass ran out, so the player took a card.
   */
  kind: "play" | "jump" | "pass" | "redeal" | "timeout";
  /** Cards put on the discard pile, in order; the last one ended on top. */
  cards: Card[];
  /** Penalty cards the player drew after a jump, or the card taken after a timeout. */
  drew: number;
  /**
   * The player put down cards that didn't fit, in a game where nobody checks a move before it
   * is made (`unchecked`): it became a jump with the first of them.
   */
  mistake?: boolean;
  /**
   * The card a jump landed on, so the reason for its penalty cards can be shown. Missing in
   * games saved before it was kept.
   */
  onto?: Card;
  /** Cards the next player had to draw because of red queens. */
  forced: { player: number; count: number } | null;
}

export interface RoundResult {
  /** The player who emptied their hand. */
  winner: number;
  /** Penalty points per player for this round. */
  points: number[];
}

/** The full truth of a game. Only the engine (and later the server) sees this. */
export interface GameState {
  version: 4;
  cards: Record<CardId, Card>;
  players: Player[];
  /** Face down; the last id is the top. */
  drawPile: CardId[];
  /** Face up; the last id is the top. */
  discardPile: CardId[];
  phase: Phase;
  current: number;
  dealer: number;
  /** The player who opens this round (left of the dealer). */
  starter: number;
  /** Players in a row who couldn't open. When everyone passed, the round is dealt again. */
  openingPasses: number;
  round: number;
  /** The match ends after the round in which a player reaches this many penalty points. */
  scoreLimit: number;
  /** Total penalty points per player over all rounds so far. */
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
 * - play: one or more cards in order; the first must fit the top card, every next one must
 *   follow the card before it (same rank, or a straight step of one or two ranks; a straight
 *   stays in the table card's suit).
 * - jump: one card that doesn't fit, when nothing fits (or only a black queen does, to keep
 *   her); costs penalty cards.
 * - pass: only while opening, when nothing fits.
 *
 * With `unchecked` (see ApplyOptions) these limits are looser, as at a real table.
 */
export type Action =
  | { type: "play"; cardIds: CardId[] }
  | { type: "jump"; cardId: CardId }
  | { type: "pass" };

export type ApplyResult =
  | { ok: true; state: GameState }
  | { ok: false; error: ApplyError };

/** Why a move was refused. A code, not a message: the UI decides how to say it. */
export type ApplyError = "game-over" | "not-your-turn" | "illegal-move";

/**
 * How a move is checked. By default a move the rules don't allow is refused. `unchecked` plays
 * like a real table, where nobody stops you or tells you what you could have done:
 * - cards go down one by one: those that fit are a play, and the rest go back in the hand;
 *   only when the first card doesn't fit is it a mistake, a jump with that card (but not
 *   while opening: there cards that don't fit are refused, and who can't open passes);
 * - a card that fits is always a play, even when it is sent as a jump: a good move is never
 *   punished. A jump with a card that doesn't fit is allowed, and a pass even when you could
 *   open.
 */
export interface ApplyOptions {
  unchecked?: boolean;
}

/**
 * What a player can do right now. `canJump` with "play": only black queens fit, so the player
 * may jump with one of the other cards instead, to keep the queen for later (not while
 * opening: who can open must open).
 */
export type TurnOptions =
  | { kind: "wait" }
  | { kind: "play"; startCards: CardId[]; canJump: boolean }
  | { kind: "jump" }
  | { kind: "pass" };

/** A card as one player sees it: `face` is null when it is face down. */
export interface CardView {
  id: CardId;
  face: Card | null;
}

export interface PlayerView {
  name: string;
  hand: CardView[];
  score: number;
}

/** What one player is allowed to see. The UI only ever draws this. */
export interface GameView {
  me: number;
  players: PlayerView[];
  drawPile: CardView[];
  discardPile: CardView[];
  phase: Phase;
  current: number;
  dealer: number;
  round: number;
  /** The match ends after the round in which a player reaches this many penalty points. */
  scoreLimit: number;
  lastRound: RoundResult | null;
  lastMove: LastMove | null;
  turn: number;
  options: TurnOptions;
}
