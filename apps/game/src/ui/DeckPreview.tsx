import {
  ANIMAL_VALUES,
  ANIMALS,
  type Animal,
  MONEY_VALUES,
} from "@lutgarden/koehandel";
import { type Card, fullDeck } from "@lutgarden/presidenten";
import { type ReactNode, useEffect, useRef } from "react";
import { cardName } from "../game/cardNames";
import { ANIMAL_NAMES } from "../game/koehandel/names";
import { drawFace } from "../scene/cardTextures";
import {
  CARD_ART_HEIGHT,
  CARD_ART_WIDTH,
  drawAnimalBack,
  drawAnimalCard,
  drawMoneyBack,
  drawMoneyCard,
} from "../scene/koehandel/art";
import { animalIcon } from "./koehandel/images";

type Draw = (ctx: CanvasRenderingContext2D) => void;

function CardCanvas({ draw, label }: { draw: Draw; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) draw(ctx);
  }, [draw]);
  return (
    <canvas
      ref={ref}
      width={CARD_ART_WIDTH}
      height={CARD_ART_HEIGHT}
      className="w-full rounded-lg shadow-md"
      aria-label={label}
    />
  );
}

/** Made once: a new function on every render would draw every card again. */
const PLAYING_CARDS = fullDeck().map((card: Card) => ({
  label: cardName(card),
  draw: (ctx: CanvasRenderingContext2D) => drawFace(ctx, card),
}));

const ANIMAL_CARDS = [
  ...ANIMALS.map((animal: Animal) => ({
    label: `${ANIMAL_NAMES[animal].one}, ${ANIMAL_VALUES[animal]}`,
    draw: (ctx: CanvasRenderingContext2D) => drawAnimalCard(ctx, animal),
  })),
  { label: "achterkant van de dieren", draw: drawAnimalBack },
];

const MONEY_CARDS = [
  ...MONEY_VALUES.map((value) => ({
    label: `geld, ${value}`,
    draw: (ctx: CanvasRenderingContext2D) => drawMoneyCard(ctx, value),
  })),
  { label: "achterkant van het geld", draw: drawMoneyBack },
];

const KOEHANDEL = [...ANIMAL_CARDS, ...MONEY_CARDS];

function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-chalk text-2xl text-chalk">{title}</h2>
      {children}
    </section>
  );
}

/** Every card face and back side by side, for checking the card art. Open with `?deck`. */
export function DeckPreview() {
  return (
    <main className="min-h-dvh overflow-auto bg-wood p-6">
      <h1 className="mb-4 font-chalk text-3xl text-chalk">
        Lutgarden: alle kaarten
      </h1>
      <Shelf title="Lutgarde, Wippen en Presidenten (met de jokers)">
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-7 lg:grid-cols-13">
          {PLAYING_CARDS.map((card) => (
            <CardCanvas key={card.label} {...card} />
          ))}
        </div>
      </Shelf>
      <Shelf title="Koehandel: dieren">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {ANIMAL_CARDS.map((card) => (
            <CardCanvas key={card.label} {...card} />
          ))}
        </div>
      </Shelf>
      <Shelf title="Koehandel: geld">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {MONEY_CARDS.map((card) => (
            <CardCanvas key={card.label} {...card} />
          ))}
        </div>
      </Shelf>
      <Shelf title="Koehandel: klein">
        <div className="flex flex-wrap gap-2">
          {KOEHANDEL.map((card) => (
            <div key={card.label} className="w-[60px]">
              <CardCanvas {...card} />
            </div>
          ))}
        </div>
        {["bg-chalkboard text-chalk", "bg-card text-ink"].map((ground) => (
          <div
            key={ground}
            className={`mt-3 flex flex-wrap items-center gap-3 rounded-md px-3 py-2 ${ground}`}
          >
            {ANIMALS.map((animal) => (
              <span key={animal} className="flex items-center gap-1">
                <img src={animalIcon(animal)} alt="" className="size-10" />
                <img src={animalIcon(animal)} alt="" className="size-5" />
                {ANIMAL_NAMES[animal].one}
              </span>
            ))}
          </div>
        ))}
      </Shelf>
    </main>
  );
}
