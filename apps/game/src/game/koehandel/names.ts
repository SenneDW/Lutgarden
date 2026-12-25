import type { Animal } from "@lutgarden/koehandel";

/** The animals as the players see them. */
interface AnimalName {
  one: string;
  many: string;
  /** With "het" instead of "de". */
  het?: true;
}

export const ANIMAL_NAMES: Record<Animal, AnimalName> = {
  rooster: { one: "haan", many: "hanen" },
  goose: { one: "gans", many: "ganzen" },
  cat: { one: "kat", many: "katten" },
  dog: { one: "hond", many: "honden" },
  sheep: { one: "schaap", many: "schapen", het: true },
  goat: { one: "geit", many: "geiten" },
  donkey: { one: "ezel", many: "ezels" },
  pig: { one: "varken", many: "varkens", het: true },
  cow: { one: "koe", many: "koeien" },
  horse: { one: "paard", many: "paarden", het: true },
};

/** "de koe", "het paard". */
export function theAnimal(animal: Animal): string {
  const { one, het } = ANIMAL_NAMES[animal];
  return `${het ? "het" : "de"} ${one}`;
}

/** "een koe", "2 koeien". */
export function someAnimals(animal: Animal, count: number): string {
  const { one, many } = ANIMAL_NAMES[animal];
  return count === 1 ? `een ${one}` : `${count} ${many}`;
}

/** The different animals in a list, in the order they first appear, with how many of each. */
export function countAnimals(
  animals: readonly Animal[],
): { animal: Animal; count: number }[] {
  return [...new Set(animals)].map((animal) => ({
    animal,
    count: animals.filter((a) => a === animal).length,
  }));
}
