import type { Animal, MoneyValue } from "@lutgarden/koehandel";
import { ANIMAL_VALUES, ANIMALS } from "@lutgarden/koehandel";
import type { ReactNode } from "react";
import { ANIMAL_NAMES } from "../../game/koehandel/names";
import {
  animalBackImage,
  animalCardImage,
  animalIcon,
  moneyBackImage,
  moneyCardImage,
} from "./images";

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="font-chalk text-xl text-maroon text-balance">{title}</h3>
      <div className="space-y-2 text-pretty">{children}</div>
    </section>
  );
}

export function Example({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-2 rounded-r-md border-l-4 border-mat bg-mat/10 px-3 py-2 text-sm">
      <p className="font-semibold">Voorbeeld</p>
      {children}
    </div>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1 pl-5">{children}</ul>;
}

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="list-decimal space-y-1 pl-5">{children}</ol>;
}

/** What lies in a picture of the rules: an animal, a banknote or one of the two backs. */
export type Pictured = Animal | MoneyValue | "animal-back" | "money-back";

export function pictureOf(card: Pictured): { src: string; alt: string } {
  if (typeof card === "number") {
    return { src: moneyCardImage(card), alt: `geldkaart ${card}` };
  }
  if (card === "animal-back") {
    return { src: animalBackImage(), alt: "gesloten dierkaart" };
  }
  if (card === "money-back") {
    return { src: moneyBackImage(), alt: "gesloten geldkaart" };
  }
  return { src: animalCardImage(card), alt: ANIMAL_NAMES[card].one };
}

/** A row of small cards with a line under it that says what they are. */
export function Cards({
  cards,
  caption,
}: {
  cards: readonly Pictured[];
  caption?: ReactNode;
}) {
  return (
    <figure>
      <div className="flex flex-wrap gap-1.5">
        {cards.map((card, i) => {
          const { src, alt } = pictureOf(card);
          return (
            <img
              // biome-ignore lint/suspicious/noArrayIndexKey: the row never changes, and the same card can lie in it twice.
              key={i}
              src={src}
              alt={alt}
              className="w-14 rounded-md shadow-md sm:w-16"
            />
          );
        })}
      </div>
      {caption && <figcaption className="mt-1 text-sm">{caption}</figcaption>}
    </figure>
  );
}

/** Every animal with what its quartet is worth. */
export function AnimalTable() {
  return (
    <ul className="grid grid-cols-2 gap-x-6">
      {ANIMALS.map((animal) => (
        <li
          key={animal}
          className="flex items-center gap-2 border-b border-ink/10 py-1"
        >
          <img src={animalIcon(animal)} alt="" className="size-8" />
          <span className="grow">{ANIMAL_NAMES[animal].one}</span>
          <strong className="tabular-nums">{ANIMAL_VALUES[animal]}</strong>
        </li>
      ))}
    </ul>
  );
}
