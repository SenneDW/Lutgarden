import type { Animal, CardId, MoneyCard, MoneyValue } from "./types";
import { ANIMAL_VALUES, ANIMALS } from "./types";

/** How many cards of each value there are: 55 in all. */
export const MONEY_COUNTS: Readonly<Record<MoneyValue, number>> = {
  0: 10,
  10: 20,
  50: 10,
  100: 5,
  200: 5,
  500: 5,
};

/** What everyone starts with: two bluff cards, four tens and a fifty. */
export const START_MONEY: readonly MoneyValue[] = [0, 0, 10, 10, 10, 10, 50];

/** What everyone gets when the first, second, third and fourth donkey turns up. */
export const DONKEY_PAYOUTS: readonly MoneyValue[] = [50, 100, 200, 500];

/** All the money in the game: nobody can ever bid more. */
export const ALL_MONEY = 4700;

export function sumOf(cards: readonly { value: number }[]): number {
  return cards.reduce((sum, c) => sum + c.value, 0);
}

/**
 * The cards that pay `amount` with the least given away: the smallest total that is enough
 * and, for that total, the fewest cards, so small change is spent last. Never a bluff card.
 * Null when it isn't enough money.
 */
export function suggestPayment(
  cards: readonly MoneyCard[],
  amount: number,
): CardId[] | null {
  if (amount <= 0) return [];
  const useful = cards
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = sumOf(useful);
  if (total < amount) return null;
  // The fewest cards for every total that can be made (at most 4700 / 10 steps).
  const best = new Map<number, CardId[]>([[0, []]]);
  for (const card of useful) {
    for (const [sum, ids] of [...best]) {
      const next = sum + card.value;
      const known = best.get(next);
      if (!known || known.length > ids.length + 1) {
        best.set(next, [...ids, card.id]);
      }
    }
  }
  let cheapest = total;
  for (const sum of best.keys()) {
    if (sum >= amount && sum < cheapest) cheapest = sum;
  }
  return best.get(cheapest) ?? null;
}

export interface Score {
  /** Complete quartets, in the order of `ANIMALS`. */
  quartets: Animal[];
  /** What they are worth together. */
  sum: number;
  /** The sum times the number of quartets. */
  total: number;
}

/** The score of someone with these animals: only quartets count, and they multiply. */
export function scoreOf(animals: readonly Animal[]): Score {
  const quartets = ANIMALS.filter(
    (a) => animals.filter((b) => b === a).length === 4,
  );
  const sum = quartets.reduce((s, a) => s + ANIMAL_VALUES[a], 0);
  return { quartets, sum, total: sum * quartets.length };
}
