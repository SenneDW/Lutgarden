import { type GameId, SEATS } from "@lutgarden/table";
import { useState } from "react";
import { GAME_NAMES, GAMES, gamePath } from "../../game/hub";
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
import { loadPlayed } from "../../game/save";
import { opponentsOf, useGame } from "../../game/store";
import { useWippen } from "../../game/wippen/store";
import { joinNames } from "../TableBits";
import type { Cover } from "./cover";
import type { ShelfGame } from "./shelves";

/** How each game is introduced: on the hub's board, and on its own menu. */
export interface GameIntro {
  /** One line on the hub: what you do in it. */
  line: string;
  /** A little more, on its own menu. */
  about: string;
  /** About how long one match takes with two or three grandmothers, in minutes. */
  minutes: number;
  /** From which age you can play it, as on the box of a real game. */
  fromAge: number;
  /** The colour of its box on the shelf: dark enough for cream letters. */
  colour: string;
  /** What is printed on the front of its box. */
  cover: Cover;
}

export const GAME_INTROS: Record<GameId, GameIntro> = {
  lutgarde: {
    line: "Leg dubbels en straten en raak als eerste je kaarten kwijt.",
    about:
      "Jij tegen de oma's van het café, met een gewoon kaartspel van 52 kaarten. Raak als eerste je kaarten kwijt en hou je strafpunten laag.",
    minutes: 35,
    fromAge: 8,
    colour: "#6e2f22",
    cover: {
      face: { suit: "spades", rank: 12 },
      tint: "#e9c46f",
      ground: "rays",
    },
  },
  presidenten: {
    line: "Leg hoger dan de vorige. Wie eerst uit is, wordt president.",
    about:
      "Leg hoger dan de vorige en raak als eerste je kaarten kwijt. Wie eerst uit is, wordt president; wie laatst is, de grote stront.",
    minutes: 15,
    fromAge: 8,
    colour: "#2f4763",
    cover: {
      face: { suit: "diamonds", rank: 13 },
      tint: "#a9c6d8",
      ground: "stripes",
    },
  },
  koehandel: {
    line: "Bied op dieren, bluf met je geld en verzamel kwartetten.",
    about:
      "Bied op de dieren, sluit een koehandel met je buren en bluf met je geld. Alleen volledige kwartetten tellen, en elk kwartet erbij maakt ze allemaal meer waard.",
    minutes: 25,
    fromAge: 10,
    colour: "#3c5536",
    cover: { face: { animal: "cow" }, tint: "#b9d08a", ground: "rays" },
  },
  wippen: {
    line: "Tel kaarten op, bouw voor later en veeg de tafel leeg.",
    about:
      "Neem kaarten uit de pot die samen evenveel waard zijn als een kaart uit je hand, of bouw iets voor je volgende beurt. Neem je de laatste kaart weg, dan heb je een wip.",
    minutes: 25,
    fromAge: 8,
    colour: "#573a58",
    cover: {
      face: { suit: "clubs", rank: 11 },
      tint: "#e2b3a0",
      ground: "lozenges",
    },
  },
};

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

/** Every game of the café as a box on the hub's shelf. */
export function useShelfGames(): ShelfGame<GameId>[] {
  const statuses = useGameStatuses();
  // The hub comes up anew after every game, so the times are read once.
  const [played] = useState(loadPlayed);
  return GAMES.map((id) => ({
    id,
    name: GAME_NAMES[id],
    href: gamePath(id),
    seats: SEATS[id],
    playedAt: played[id] ?? 0,
    ...GAME_INTROS[id],
    ...statuses[id],
  }));
}
