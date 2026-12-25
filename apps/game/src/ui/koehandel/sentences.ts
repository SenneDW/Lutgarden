import type { Animal } from "@lutgarden/koehandel";
import {
  ANIMAL_NAMES,
  countAnimals,
  someAnimals,
  theAnimal,
} from "../../game/koehandel/names";

/**
 * Building blocks for the sentences of the HUD. A sentence is a list of pieces, so that the
 * animals in it can get their little picture (see Sentence.tsx) and tests can read it as text.
 */
export type Part = string | { animal: Animal; text: string };

/** Who sits at the table, and which of them is you. */
export interface People {
  names: readonly string[];
  me: number;
}

export function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Annie", "Annie en Janine", "Annie, Janine en Lilianne". */
export function joinNames(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} en ${list.at(-1)}`;
}

/** Someone's name, and "jij" for yourself: verbs then have the same form for everyone. */
export function nameOf({ names, me }: People, player: number): string {
  return player === me ? "jij" : (names[player] ?? `Speler ${player + 1}`);
}

/** Who is out of an auction: "Annie past.", "Annie en Lut passen." */
export function passText(names: readonly string[]): string {
  return `${capital(joinNames(names))} ${names.length === 1 ? "past" : "passen"}.`;
}

/** After a preposition: "aan jou", "van Annie". */
export function toName(people: People, player: number): string {
  return player === people.me ? "jou" : nameOf(people, player);
}

/** Puts pieces together, with a capital in front; what is false or null is left out. */
export function sentence(
  ...pieces: (Part | readonly Part[] | false | null)[]
): Part[] {
  const parts = pieces.flatMap((p): readonly Part[] => {
    if (p === false || p === null) return [];
    return typeof p === "string" || "animal" in p ? [p] : p;
  });
  const [first, ...rest] = parts;
  if (first === undefined) return [];
  if (typeof first === "string") return [capital(first), ...rest];
  return [{ ...first, text: capital(first.text) }, ...rest];
}

/** A sentence as plain text. */
export function plain(parts: readonly Part[]): string {
  return parts.map((p) => (typeof p === "string" ? p : p.text)).join("");
}

function list(
  animals: readonly Animal[],
  text: (animal: Animal, count: number) => string,
): Part[] {
  return countAnimals(animals).flatMap(({ animal, count }, i): Part[] => {
    const part = { animal, text: text(animal, count) };
    return i === 0 ? [part] : [" en ", part];
  });
}

/** "een koe", "een koe en een haan", "2 koeien". */
export const some = (animals: readonly Animal[]) => list(animals, someAnimals);

const theOnes = (animal: Animal, count: number) =>
  count === 1 ? theAnimal(animal) : `de ${count} ${ANIMAL_NAMES[animal].many}`;

/** "de koe", "de koe en de haan", "de 2 koeien". */
export const the = (animals: readonly Animal[]) => list(animals, theOnes);

/**
 * The animals of someone that a trade is about: "een koe van Annie", "de 2 koeien van jou".
 * With one at stake its owner can have more of them, so then it is "een".
 */
export function animalsOf(
  people: People,
  owner: number,
  animal: Animal,
  stake: 1 | 2,
): Part[] {
  const text = stake === 1 ? someAnimals(animal, 1) : theOnes(animal, stake);
  return [{ animal, text }, ` van ${toName(people, owner)}`];
}

export function cardsWord(count: number): string {
  return `${count} ${count === 1 ? "kaart" : "kaarten"}`;
}
