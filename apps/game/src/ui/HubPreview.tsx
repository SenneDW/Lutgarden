import { isGameId } from "@lutgarden/table";
import { useState } from "react";
import { useHub } from "../game/hub";
import { GRANDMOTHERS } from "../game/opponents";
import { GameCanvas } from "../scene/GameCanvas";
import { boardLayer, ChalkRule, HangingBoard } from "./HangingBoard";
import { GameChoice } from "./home/GameChoice";
import { useShelfGames } from "./home/games";
import { Hub } from "./home/Hub";
import type { ShelfGame } from "./home/shelves";
import { outlineButton } from "./styles";

/**
 * Games that don't exist, to see how the hub looks with more of them. They are only ever here:
 * App.tsx loads this file in development alone, so a build doesn't even contain them.
 */
const MADE_UP: Pick<
  ShelfGame,
  "name" | "line" | "seats" | "minutes" | "fromAge" | "colour" | "cover"
>[] = [
  {
    name: "Manillen",
    line: "De tien is de baas. Haal met je maat de meeste punten.",
    seats: [4],
    minutes: 30,
    fromAge: 10,
    colour: "#7a5318",
    cover: {
      face: { suit: "clubs", rank: 13 },
      tint: "#e3c063",
      ground: "rays",
    },
  },
  {
    name: "Kleurenwiezen",
    line: "Bied op je slagen en haal ze binnen, samen of alleen.",
    seats: [4],
    minutes: 60,
    fromAge: 12,
    colour: "#2f4a2a",
    cover: {
      face: { suit: "spades", rank: 1 },
      tint: "#b5c9a4",
      ground: "lozenges",
    },
  },
  {
    name: "Hartenjagen",
    line: "Ontwijk de harten, en zeker schoppendame.",
    seats: [4],
    minutes: 40,
    fromAge: 8,
    colour: "#8b2f2f",
    cover: {
      face: { suit: "hearts", rank: 1 },
      tint: "#ecc2b4",
      ground: "dots",
    },
  },
  {
    name: "Pesten",
    line: "Volg kleur of cijfer en laat je buur kaarten trekken.",
    seats: [2, 3, 4, 5],
    minutes: 10,
    fromAge: 6,
    colour: "#5a2f4a",
    cover: { face: { joker: "black" }, tint: "#cfb0c4", ground: "stripes" },
  },
  {
    name: "Jokeren",
    line: "Verzamel reeksen en groepjes en leg ze samen neer.",
    seats: [2, 3, 4],
    minutes: 45,
    fromAge: 10,
    colour: "#7d4712",
    cover: { face: { joker: "red" }, tint: "#edcb6e", ground: "rays" },
  },
  {
    name: "Belote",
    line: "Kies troef en haal met je maat meer dan de helft.",
    seats: [4],
    minutes: 35,
    fromAge: 10,
    colour: "#24524f",
    cover: {
      face: { suit: "hearts", rank: 11 },
      tint: "#a5cbbb",
      ground: "stripes",
    },
  },
  {
    name: "Liegen",
    line: "Leg blind neer wat je wil, zolang niemand je betrapt.",
    seats: [3, 4, 5],
    minutes: 10,
    fromAge: 8,
    colour: "#5c2a20",
    cover: {
      face: { suit: "clubs", rank: 12 },
      tint: "#dda98f",
      ground: "lozenges",
    },
  },
  {
    name: "Toepen",
    line: "Haal de laatste slag, en klop als je durft.",
    seats: [2, 3, 4, 5],
    minutes: 15,
    fromAge: 12,
    colour: "#46423a",
    cover: {
      face: { suit: "diamonds", rank: 1 },
      tint: "#d5cbb6",
      ground: "dots",
    },
  },
  {
    name: "Ezelen",
    line: "Vier gelijke? Snel je hand op tafel, de traagste is de ezel.",
    seats: [3, 4, 5],
    minutes: 5,
    fromAge: 5,
    colour: "#8a3d1f",
    cover: { face: { animal: "donkey" }, tint: "#e8b27a", ground: "rays" },
  },
  {
    name: "Boerenbridge",
    line: "Voorspel hoeveel slagen je haalt, en haal er geen te veel.",
    seats: [3, 4, 5],
    minutes: 45,
    fromAge: 10,
    colour: "#37415c",
    cover: {
      face: { suit: "spades", rank: 11 },
      tint: "#b9bfda",
      ground: "stripes",
    },
  },
  {
    name: "Zwartepieten",
    line: "Trek kaarten bij je buur en blijf niet met de boer zitten.",
    seats: [2, 3, 4, 5],
    minutes: 10,
    fromAge: 5,
    colour: "#3b2f2a",
    cover: {
      face: { suit: "clubs", rank: 11 },
      tint: "#cdb8a0",
      ground: "lozenges",
    },
  },
];

const RESUMES = [
  "Ronde 3 · tegen Annie · moeilijk",
  "Ronde 2 · met Janine, Lilianne en Lut",
  "Nog 14 dieren · met Janine en Lut",
];

/** A number from the address, or this one when it isn't there. */
const numberOf = (query: URLSearchParams, key: string, otherwise: number) => {
  const value = Number.parseInt(query.get(key) ?? "", 10);
  return Number.isNaN(value) ? otherwise : value;
};

/**
 * The hub filled with made-up games. `?hub=14` shows fourteen (3 when left out), and
 * `&bezig=2` puts two of them down as games you are in the middle of.
 */
export function HubPreview({ query }: { query: URLSearchParams }) {
  const real = useShelfGames();
  const count = numberOf(query, "hub", 3);
  const going = numberOf(query, "bezig", 0);
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState("lutgarde");

  const games = [
    ...real,
    ...MADE_UP.map((game) => ({
      ...game,
      id: game.name.toLowerCase(),
      href: "#",
      about: `${game.line} (Dit spel bestaat niet: het staat hier om de hub te bekijken.)`,
    })),
  ]
    .slice(0, count)
    .map(
      (game, i): ShelfGame => ({
        ...game,
        beaten: going > 0 ? GRANDMOTHERS.slice(0, (i * 3) % 5) : [],
        resume: i < going ? (RESUMES[i % RESUMES.length] ?? null) : null,
        playedAt: count - i,
      }),
    );

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-wood-dark">
      <GameCanvas home />
      {choosing ? (
        <div className={boardLayer}>
          <HangingBoard labelledBy="home-title">
            <h1 id="home-title" className="font-chalk text-4xl text-chalk">
              Samen spelen
            </h1>
            <ChalkRule />
            <GameChoice
              games={games}
              value={chosen}
              people={4}
              onChange={setChosen}
            />
            <button
              type="button"
              onClick={() => setChoosing(false)}
              className={`${outlineButton} mt-4`}
            >
              Terug
            </button>
          </HangingBoard>
        </div>
      ) : (
        <Hub
          games={games}
          together
          onLay={({ id }) => {
            if (isGameId(id)) useHub.getState().setGame(id);
          }}
          onOpen={() => {}}
          onResume={() => {}}
          onTogether={() => setChoosing(true)}
          onCode={() => setChoosing(true)}
        />
      )}
    </main>
  );
}
