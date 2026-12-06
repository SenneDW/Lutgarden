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
  { jump = false, standIn }: { jump?: boolean; standIn?: string } = {},
): RuleMove {
  return {
    top: card(top),
    hand: cards(hand),
    play: cards(play),
    jump,
    standIn: standIn ? card(standIn) : null,
  };
}

export const RULE_EXAMPLES = {
  /** The first card of a turn: one rank on, in any suit. */
  open: move("4♥", "9♥ 5♣ 2♦ H♠", "5♣"),
  /** In the table card's suit the first card may also be two ranks on. */
  twoOn: move("7♣", "4♥ 9♣ 2♦ 10♠", "9♣"),
  /** A double on the table card changes the suit. */
  double: move("7♥", "7♣ 8♣ 7♦ 2♠", "7♣ 7♦"),
  /** A straight, always going up. */
  straight: move("4♥", "5♥ 6♥ 7♥ 10♣ 2♦", "5♥ 6♥ 7♥"),
  /** In the table card's suit a straight may also take steps of two. */
  stepOfTwo: move("6♣", "8♣ 9♣ B♣ 3♦", "8♣ 9♣ B♣"),
  /** A straight in the table card's suit: the seven of diamonds can't follow it as a double. */
  combine: move("4♣", "5♣ 6♣ 7♣ 7♦ H♠", "5♣ 6♣ 7♣"),
  /** Nothing fits: jump, here with another suit two ranks away. */
  jump: move("9♠", "3♥ 5♣ B♦", "B♦", { jump: true }),
  /** A red queen makes the next player draw. */
  redQueen: move("B♥", "D♥ 4♣ 9♠", "D♥"),
  /** A black queen stands in for a card of her own suit. */
  blackQueen: move("7♠", "4♥ 9♠ 10♠ D♠", "D♠ 9♠ 10♠", { standIn: "8♠" }),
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
