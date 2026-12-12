import {
  type Card,
  type CardId,
  type GameView,
  QUEEN,
} from "@lutgarden/engine";
import type { HandSort } from "../game/layout";

/**
 * What the 3D table needs from a game, whichever game it is: the cards to draw (as a
 * Lutgarde-shaped picture: a face-down stack, a face-up pile and the hands) and what a click on
 * a card does. Each game fills this in from its own store (see useTableSource).
 */
export interface TableSource {
  /** What lies on the table. Other games map their own view onto these places. */
  view: GameView;
  /** Goes up whenever the cards are dealt (again), so the table gathers and deals them. */
  dealId: number;
  /** The cards you have chosen to put down. */
  selected: readonly CardId[];
  /** Hand cards a click chooses or takes back right now. */
  selectable: ReadonlySet<CardId>;
  /** Hand cards lifted a little because they can be played (a help, off at a real table). */
  raised: ReadonlySet<CardId>;
  /** Hand cards greyed out because they can't be played now. */
  dimmed: ReadonlySet<CardId>;
  toggleCard: (id: CardId) => void;
  /** Puts the chosen cards down; a click on the pile does this too. */
  play: () => void;
  handSort: HandSort;
  /** The cards fanned out next to the deck on the home screen. */
  homeFaces: readonly Card[];
}

/** Lutgarde's queens do something special, so they lie next to the deck on the home screen. */
export const QUEENS: Card[] = (
  ["hearts", "clubs", "diamonds", "spades"] as const
).map((suit) => ({ suit, rank: QUEEN }));

/** Presidenten's 2s stand in for any card, so they lie there in that game. */
export const TWOS: Card[] = (
  ["hearts", "clubs", "diamonds", "spades"] as const
).map((suit) => ({ suit, rank: 2 }));
