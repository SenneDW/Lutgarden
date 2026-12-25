import type { GameId } from "@lutgarden/table";
import { SCORE_TARGET } from "@lutgarden/wippen";
import type { Grandmother } from "../../game/opponents";
import type { TasteCard } from "./tasteCards";

/** One part of the short rules, with cards that show it. */
export interface ShortRule {
  heading: string;
  text: string;
  /** What lies there first; an arrow leads from it to `cards`. */
  from?: readonly TasteCard[];
  cards: readonly TasteCard[];
}

/** How a game asks you in: a question, a word from one of the grandmothers, the rules in short. */
export interface Welcome {
  title: string;
  host: Grandmother;
  says: string;
  /** What you play for, what you do in your turn, and the one thing that makes it this game. */
  rules: readonly [ShortRule, ShortRule, ShortRule];
}

export const WELCOMES: Record<GameId, Welcome> = {
  lutgarde: {
    title: "Kom erbij zitten!",
    host: "Lut",
    says: "Er is nog een stoel vrij en de kaarten zijn al geschud.",
    rules: [
      {
        heading: "Het doel",
        text: "Raak als eerste je kaarten kwijt. Wat je nog in je hand hebt, geeft strafpunten, en schoppen het meest. Wie er het minst heeft, wint.",
        cards: [
          { suit: "spades", rank: 10 },
          { suit: "spades", rank: 13 },
        ],
      },
      {
        heading: "Je beurt",
        text: "Leg een kaart die één hoger of lager is, of even hoog. In hetzelfde symbool mag je ook een hele straat leggen.",
        from: [{ suit: "hearts", rank: 4 }],
        cards: [
          { suit: "hearts", rank: 5 },
          { suit: "hearts", rank: 6 },
          { suit: "hearts", rank: 7 },
        ],
      },
      {
        heading: "Past er niets?",
        text: "Dan moet je springen: je legt een andere kaart en trekt 1, 2 of 3 strafkaarten.",
        from: [{ suit: "spades", rank: 9 }],
        cards: [{ suit: "diamonds", rank: 11 }],
      },
    ],
  },
  presidenten: {
    title: "Word jij president?",
    host: "Annie",
    says: "Zet je erbij! Iemand moet toch de grote stront zijn.",
    rules: [
      {
        heading: "Het doel",
        text: "Wie eerst zijn kaarten kwijt is, wordt president. Wie laatst overblijft, is de grote stront.",
        cards: [{ suit: "diamonds", rank: 13 }],
      },
      {
        heading: "Je beurt",
        text: "Leg gelijke kaarten die hoger zijn dan wat er ligt, en minstens evenveel. Kan of wil je niet, dan pas je.",
        from: [
          { suit: "hearts", rank: 7 },
          { suit: "spades", rank: 7 },
        ],
        cards: [
          { suit: "diamonds", rank: 8 },
          { suit: "clubs", rank: 8 },
        ],
      },
      {
        heading: "De 2 en de joker",
        text: "Een 2 telt als de kaart waar je hem bij legt. De joker slaat alles.",
        cards: [{ suit: "hearts", rank: 2 }, { joker: "red" }],
      },
    ],
  },
  koehandel: {
    title: "Zin in een koehandel?",
    host: "Lilianne",
    says: "Kom erbij. Mijn koe is te koop, maar niet voor een prijsje.",
    rules: [
      {
        heading: "Het doel",
        text: "Verzamel kwartetten: vier dezelfde dieren. Hoe meer kwartetten je hebt, hoe meer ze allemaal waard zijn.",
        cards: ["pig", "pig", "pig", "pig"],
      },
      {
        heading: "Je beurt",
        text: "Veil het bovenste dier van de stapel, of begin een koehandel om een dier dat jij en een ander allebei hebben.",
        from: ["animal-back"],
        cards: ["cow"],
      },
      {
        heading: "De koehandel",
        text: "Je biedt met gesloten geldkaarten. De ander ziet hoeveel het er zijn, niet wat ze waard zijn. Bluffen mag!",
        cards: ["money-back", "money-back", "money-back"],
      },
    ],
  },
  wippen: {
    title: "Veeg jij de tafel leeg?",
    host: "Janine",
    says: "Kom, zet je naast mij. Je bent er zo mee weg.",
    rules: [
      {
        heading: "Het doel",
        text: `Neem zo veel mogelijk kaarten uit de pot, de open kaarten op tafel. Er wordt gespeeld tot iemand ${SCORE_TARGET} punten heeft.`,
        cards: [
          { suit: "diamonds", rank: 10 },
          { suit: "spades", rank: 2 },
        ],
      },
      {
        heading: "Je beurt",
        text: "Speel één kaart en neem wat samen evenveel waard is: met een 9 neem je een 5 en een 4. Of bouw iets voor later.",
        from: [{ suit: "clubs", rank: 9 }],
        cards: [
          { suit: "diamonds", rank: 5 },
          { suit: "spades", rank: 4 },
        ],
      },
      {
        heading: "Een wip",
        text: "Neem je de laatste kaart uit de pot, dan heb je een wip. Dat is een punt extra.",
        from: [{ suit: "spades", rank: 12 }],
        cards: [{ suit: "hearts", rank: 12 }],
      },
    ],
  },
};
