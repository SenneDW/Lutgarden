import { type GameId, SEATS } from "@lutgarden/table";
import { useKoehandel } from "../../game/koehandel/store";
import {
  type Grandmother,
  STRENGTH_LABELS,
  useKoehandelProgress,
  usePresidentenProgress,
  useProgress,
  useWippenProgress,
} from "../../game/opponents";
import { usePresidenten } from "../../game/presidenten/store";
import { opponentsOf, useGame } from "../../game/store";
import { useWippen } from "../../game/wippen/store";
import { cardImage } from "../cardImages";
import { animalCardImage, moneyCardImage } from "../koehandel/images";
import { joinNames } from "../TableBits";

/** How each game is introduced: on the hub's board, and on its own menu. */
export interface GameIntro {
  /** One line on the hub: what you do in it. */
  line: string;
  /** A little more, on its own menu. */
  about: string;
  /** Three of its cards (pictures), the last one on top. */
  cards: () => string[];
}

export const GAME_INTROS: Record<GameId, GameIntro> = {
  lutgarde: {
    line: "Leg dubbels en straten en raak als eerste je kaarten kwijt.",
    about:
      "Jij tegen de oma's van het café, met een gewoon kaartspel van 52 kaarten. Raak als eerste je kaarten kwijt en hou je strafpunten laag.",
    cards: () => [
      cardImage({ suit: "hearts", rank: 7 }),
      cardImage({ suit: "clubs", rank: 7 }),
      cardImage({ suit: "spades", rank: 12 }),
    ],
  },
  presidenten: {
    line: "Leg hoger dan de vorige. Wie eerst uit is, wordt president.",
    about:
      "Leg hoger dan de vorige en raak als eerste je kaarten kwijt. Wie eerst uit is, wordt president; wie laatst is, de grote stront.",
    cards: () => [
      cardImage({ suit: "spades", rank: 3 }),
      cardImage({ suit: "diamonds", rank: 13 }),
      cardImage({ joker: "red" }),
    ],
  },
  koehandel: {
    line: "Bied op dieren, bluf met je geld en verzamel kwartetten.",
    about:
      "Bied op de dieren, sluit een koehandel met je buren en bluf met je geld. Alleen volledige kwartetten tellen, en elk kwartet erbij maakt ze allemaal meer waard.",
    cards: () => [
      moneyCardImage(50),
      animalCardImage("rooster"),
      animalCardImage("cow"),
    ],
  },
  wippen: {
    line: "Tel kaarten op, bouw voor later en veeg de tafel leeg.",
    about:
      "Neem kaarten uit de pot die samen evenveel waard zijn als een kaart uit je hand, of bouw iets voor je volgende beurt. Neem je de laatste kaart weg, dan heb je een wip.",
    cards: () => [
      cardImage({ suit: "clubs", rank: 1 }),
      cardImage({ suit: "spades", rank: 2 }),
      cardImage({ suit: "diamonds", rank: 10 }),
    ],
  },
};

/** "2 tot 4 spelers". */
export function playersLine(game: GameId): string {
  const seats = SEATS[game];
  return `${Math.min(...seats)} tot ${Math.max(...seats)} spelers`;
}

/** How far you are in a game: whom you beat, and the game you can go on with. */
export interface GameStatus {
  beaten: readonly Grandmother[];
  /** Where you were in the game you left, in a few words; null when there is none. */
  resume: string | null;
}

function useLutgardeStatus(): GameStatus {
  const beaten = useProgress((s) => s.beaten);
  const state = useGame((s) => s.state);
  const strength = useGame((s) => s.strength);
  const resumable = useGame((s) => s.resumable);
  const resume =
    resumable && state.phase !== "match-over"
      ? `Ronde ${state.round} · tegen ${joinNames(opponentsOf(state))} · ${STRENGTH_LABELS[strength].toLowerCase()}`
      : null;
  return { beaten, resume };
}

function usePresidentenStatus(): GameStatus {
  const beaten = usePresidentenProgress((s) => s.beaten);
  const state = usePresidenten((s) => s.state);
  const resumable = usePresidenten((s) => s.resumable);
  const names = state.players.slice(1).map((p) => p.name);
  const resume =
    resumable && state.phase !== "match-over"
      ? `Ronde ${state.round} · met ${joinNames(names)}`
      : null;
  return { beaten, resume };
}

function useKoehandelStatus(): GameStatus {
  const beaten = useKoehandelProgress((s) => s.beaten);
  const state = useKoehandel((s) => s.state);
  const resumable = useKoehandel((s) => s.resumable);
  const names = state.players.slice(1).map((p) => p.name);
  const left = state.deck.length;
  const animals =
    left === 0
      ? "Alles geveild"
      : `Nog ${left} ${left === 1 ? "dier" : "dieren"}`;
  const resume =
    resumable && state.phase !== "match-over"
      ? `${animals} · met ${joinNames(names)}`
      : null;
  return { beaten, resume };
}

function useWippenStatus(): GameStatus {
  const beaten = useWippenProgress((s) => s.beaten);
  const state = useWippen((s) => s.state);
  const resumable = useWippen((s) => s.resumable);
  const names = state.players.slice(1).map((p) => p.name);
  const resume =
    resumable && state.phase !== "match-over"
      ? `Ronde ${state.round} · tegen ${joinNames(names)}`
      : null;
  return { beaten, resume };
}

/** How far you are in every game of the café. */
export function useGameStatuses(): Record<GameId, GameStatus> {
  return {
    lutgarde: useLutgardeStatus(),
    presidenten: usePresidentenStatus(),
    koehandel: useKoehandelStatus(),
    wippen: useWippenStatus(),
  };
}
