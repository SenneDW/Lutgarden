import {
  type Card,
  isRedQueen,
  jumpPenalty,
  type Rank,
  RED_QUEEN_DRAW,
  type Suit,
} from "@lutgarden/engine";
import { RANK_LABELS } from "../game/cardNames";

/**
 * The example moves the rules show as small animated tables. Every one must be a legal move
 * by the engine; ruleExamples.test.ts plays each one through the engine to check that.
 */
export interface RuleMove {
  /** The top card of the discard pile when the turn starts. */
  top: Card;
  /** The hand before the move, sorted by suit the way the game sorts your hand. */
  hand: readonly Card[];
  /** The cards put on the discard pile, in order. A jump puts down one card. */
  play: readonly Card[];
  /** Nothing in the hand fits, so the one card in `play` is a jump and costs penalty cards. */
  jump: boolean;
  /** The card a black queen in `play` stands in for, shown next to her. */
  standIn: Card | null;
  /**
   * A move that is not allowed: from this card in `play` on, the cards don't fit and get a
   * cross. Null for a legal move.
   */
  wrong: number | null;
}

const SUIT_OF: Record<string, Suit> = {
  "♥": "hearts",
  "♦": "diamonds",
  "♣": "clubs",
  "♠": "spades",
};

const RANK_OF = new Map<string, Rank>(
  Object.entries(RANK_LABELS).map(([rank, label]) => [
    label,
    Number(rank) as Rank,
  ]),
);

/** A card from its corner label, as the rules write it: "7♣", "10♥", "D♠". */
export function card(text: string): Card {
  const suit = SUIT_OF[text.slice(-1)];
  const rank = RANK_OF.get(text.slice(0, -1));
  if (!suit || !rank) throw new Error(`Unknown card ${text}`);
  return { suit, rank };
}

function cards(text: string): Card[] {
  return text.split(" ").map(card);
}

function move(
  top: string,
  hand: string,
  play: string,
  {
    jump = false,
    standIn,
    wrong,
  }: { jump?: boolean; standIn?: string; wrong?: number } = {},
): RuleMove {
  return {
    top: card(top),
    hand: cards(hand),
    play: cards(play),
    jump,
    standIn: standIn ? card(standIn) : null,
    wrong: wrong ?? null,
  };
}

export const RULE_EXAMPLES = {
  /** The first card of a turn: one rank on, in any suit. */
  open: move("4♥", "9♥ 5♣ 2♦ H♠", "5♣"),
  /** In the table card's suit the first card may also be two ranks on. */
  twoOn: move("7♣", "4♥ 9♣ 2♦ 10♠", "9♣"),
  /** A double on the table card changes the suit. */
  double: move("7♥", "7♣ 8♣ 7♦ 2♠", "7♣ 7♦"),
  /** A straight going up from the table card. */
  straight: move("4♥", "5♥ 6♥ 7♥ 10♣ 2♦", "5♥ 6♥ 7♥"),
  /** In the table card's suit a straight may also take steps of two. */
  stepOfTwo: move("6♣", "8♣ 9♣ B♣ 3♦", "8♣ 9♣ B♣"),
  /** Nothing fits: jump, here with another suit two ranks away. */
  jump: move("9♠", "3♥ 5♣ B♦", "B♦", { jump: true }),
  /** A red queen makes the next player draw. */
  redQueen: move("B♥", "D♥ 4♣ 9♠", "D♥"),
  /** A black queen stands in for a card of her own suit. */
  blackQueen: move("7♠", "4♥ 9♠ 10♠ D♠", "D♠ 9♠ 10♠", { standIn: "8♠" }),

  // Moves that are not allowed: the card where it goes wrong gets a cross.
  /** Two ranks on in another suit. */
  twoOnOtherSuit: move("7♣", "9♥ 2♦ 10♠", "9♥", { wrong: 0 }),
  /** A double after a straight. */
  doubleAfterStraight: move("4♣", "5♣ 6♣ 7♣ 7♦", "5♣ 6♣ 7♣ 7♦", {
    wrong: 3,
  }),
  /** A straight after a first card in another suit. */
  straightOtherSuit: move("4♥", "5♣ 6♣ 2♦", "5♣ 6♣", { wrong: 1 }),
  /** A straight going down from the table card. */
  straightDown: move("D♣", "9♣ 10♣ B♣ 3♦", "B♣ 10♣ 9♣"),
  /** A straight that turns: down first, then back up. */
  straightTurn: move("D♣", "B♣ H♣ 3♦", "B♣ H♣", { wrong: 1 }),
} satisfies Record<string, RuleMove>;

/** Penalty cards the player draws after the move: only after a jump. */
export function penaltyCards(m: RuleMove): number {
  const [jumped] = m.play;
  return m.jump && jumped ? jumpPenalty(m.top, jumped) : 0;
}

/** Cards the next player has to draw because of red queens in the move. */
export function forcedCards(m: RuleMove): number {
  return m.play.filter(isRedQueen).length * RED_QUEEN_DRAW;
}
