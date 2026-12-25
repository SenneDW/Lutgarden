import type { Card } from "@lutgarden/presidenten";
import { cardImage } from "../cardImages";
import { type Pictured, pictureOf } from "../koehandel/RulesBits";

/** A card on a game's page: a playing card, or something from Koehandel. */
export type TasteCard = Card | Pictured;

/** Its picture; the sentence next to it says what it is. */
export const tasteImage = (card: TasteCard): string =>
  typeof card === "object" ? cardImage(card) : pictureOf(card).src;
