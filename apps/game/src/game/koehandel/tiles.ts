import {
  type CardId,
  MONEY_VALUES,
  type MoneyValue,
  type MoneyView,
} from "@lutgarden/koehandel";

/** Your money cards of one value, and which of them you picked. */
export interface MoneyTile {
  value: MoneyValue;
  /** The cards of this value you have. */
  ids: CardId[];
  /** The ones you picked, in the order you picked them. */
  picked: CardId[];
}

/**
 * Your hand by value, from low to high: cards of the same value are all alike, so one button
 * per value is enough, however many you have.
 */
export function moneyTiles(
  money: readonly MoneyView[],
  selected: readonly CardId[],
): MoneyTile[] {
  return MONEY_VALUES.flatMap((value) => {
    const ids = money.filter((c) => c.value === value).map((c) => c.id);
    if (ids.length === 0) return [];
    return [{ value, ids, picked: selected.filter((id) => ids.includes(id)) }];
  });
}

/** The next card to pick of this value; undefined when you picked them all. */
export const nextOf = (tile: MoneyTile): CardId | undefined =>
  tile.ids.find((id) => !tile.picked.includes(id));

/** What the picked cards are worth together. */
export function pickedTotal(tiles: readonly MoneyTile[]): number {
  return tiles.reduce((sum, t) => sum + t.value * t.picked.length, 0);
}
