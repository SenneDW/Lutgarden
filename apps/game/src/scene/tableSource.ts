import { ACE, type CardId, QUEEN } from "@lutgarden/engine";
import type { Face, HandSort, TablePicture } from "../game/layout";

/**
 * What the 3D table needs from a game, whichever game it is: the cards to draw (as a
 * Lutgarde-shaped picture: a face-down stack, a face-up pile and the hands) and what a click on
 * a card does. Each game fills this in from its own store (see useTableSource).
 */
export interface TableSource {
  /** What lies on the table. Other games map their own view onto these places. */
  view: TablePicture;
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
  homeFaces: readonly Face[];
}

/** Lutgarde's queens do something special, so they lie next to the deck on the home screen. */
export const QUEENS: Face[] = (
  ["hearts", "clubs", "diamonds", "spades"] as const
).map((suit) => ({ suit, rank: QUEEN }));

/** In Presidenten a joker beats everything and a 2 joins any card, so those lie there. */
export const JOKERS_AND_TWOS: Face[] = [
  { joker: "red" },
  { suit: "clubs", rank: 2 },
  { suit: "hearts", rank: 2 },
  { joker: "black" },
];

/** In Wippen these are worth points on their own. */
export const TEN_AND_ACES: Face[] = [
  { suit: "hearts", rank: ACE },
  { suit: "diamonds", rank: 10 },
  { suit: "spades", rank: 2 },
  { suit: "clubs", rank: ACE },
];
