import type { MoneyView } from "@lutgarden/koehandel";
import type { ReactNode } from "react";
import { useKoehandel } from "../../game/koehandel/store";
import { type MoneyTile, moneyTiles, nextOf } from "../../game/koehandel/tiles";
import { moneyCardImage } from "./images";

/** One value of money: a big button that picks one more card, and a small one to put it back. */
function Tile({ tile }: { tile: MoneyTile }) {
  const toggleCard = useKoehandel((s) => s.toggleCard);
  const { value, ids, picked } = tile;
  const next = nextOf(tile);
  const back = picked.at(-1);
  const some = picked.length > 0;
  // aria-disabled, not disabled: the focus stays on the button when you picked the last one.
  return (
    <li
      className={`pointer-events-auto flex overflow-hidden rounded-md border-2 transition-colors motion-reduce:transition-none ${some ? "border-beermat bg-beermat text-maroon" : "border-cream/80 bg-wood-dark/70 text-cream"}`}
    >
      <button
        type="button"
        onClick={() => back !== undefined && toggleCard(back)}
        aria-disabled={!some}
        aria-label={`Neem een kaart van ${value} terug`}
        className={`min-h-11 w-9 shrink-0 text-2xl leading-none font-bold focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current sm:w-11 ${some ? "hover:bg-maroon/10" : "cursor-default opacity-35"}`}
      >
        −
      </button>
      <button
        type="button"
        onClick={() => next !== undefined && toggleCard(next)}
        aria-disabled={next === undefined}
        aria-label={`Leg een kaart van ${value}: ${picked.length} van ${ids.length} gekozen`}
        className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 border-l-2 border-current/25 pr-2 pl-1.5 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current ${next === undefined ? "cursor-default" : some ? "hover:bg-maroon/10" : "hover:bg-cream/10"}`}
      >
        <img
          src={moneyCardImage(value)}
          alt=""
          draggable={false}
          className="h-9 w-auto rounded-[3px]"
        />
        <span className="min-w-9 text-left leading-none">
          <span className="block text-base font-bold lining-nums tabular-nums">
            {value}
          </span>
          <span className="text-xs lining-nums tabular-nums">
            {picked.length} / {ids.length}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * Your money as buttons, one per value, for the keyboard and small screens; the cards on the
 * table do the same. `children` are the buttons that do something with what you picked.
 */
export function MoneyPicker({
  money,
  selected,
  children,
}: {
  money: readonly MoneyView[];
  selected: readonly string[];
  children: ReactNode;
}) {
  const tiles = moneyTiles(money, selected);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
      {tiles.length > 0 && (
        <ul
          aria-label="Jouw geldkaarten"
          className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:justify-center sm:gap-2"
        >
          {tiles.map((tile) => (
            <Tile key={tile.value} tile={tile} />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
        {children}
      </div>
    </div>
  );
}
