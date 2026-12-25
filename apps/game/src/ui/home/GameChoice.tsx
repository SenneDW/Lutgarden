import { useId } from "react";
import { playersRange } from "./shelves";

/** Up to this many games stand next to each other; with more it becomes a list to open. */
const SIDE_BY_SIDE = 3;

export interface GameOption<Id extends string> {
  id: Id;
  name: string;
  seats: readonly number[];
}

/**
 * Which game a table plays. A few games stand next to each other as one switch; more of them
 * go in a list, which takes one line however many games the café gets.
 */
export function GameChoice<Id extends string>({
  games,
  value,
  people,
  onChange,
}: {
  games: readonly GameOption<Id>[];
  value: Id;
  /** How many people already sit there: a game for fewer can't be chosen. */
  people: number;
  onChange: (game: Id) => void;
}) {
  const name = useId();
  // Someone would be left standing at a table for this game.
  const tooSmall = (game: GameOption<Id>) => Math.max(...game.seats) < people;

  if (games.length > SIDE_BY_SIDE) {
    return (
      <div className="flex items-center gap-3">
        <label
          htmlFor={name}
          className="block w-16 shrink-0 text-left font-body text-sm font-bold text-chalk"
        >
          Spel
        </label>
        <select
          id={name}
          value={value}
          onChange={(event) => {
            const chosen = games.find((g) => g.id === event.target.value);
            if (chosen) onChange(chosen.id);
          }}
          className="pointer-events-auto min-h-11 w-full min-w-0 flex-1 cursor-pointer rounded-md border-2 border-chalk/40 bg-chalkboard px-2.5 font-body text-base font-bold text-chalk focus-visible:outline-2 focus-visible:outline-chalk"
        >
          {games.map((game) => (
            <option key={game.id} value={game.id} disabled={tooSmall(game)}>
              {game.name} ({playersRange(game.seats)} spelers)
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <fieldset className="text-left">
      <legend className="sr-only">Welk spel?</legend>
      <div
        className="grid gap-1 rounded-md border-2 border-chalk/40 p-0.5"
        style={{ gridTemplateColumns: `repeat(${games.length}, 1fr)` }}
      >
        {games.map((game) => {
          const chosen = game.id === value;
          return (
            <label
              key={game.id}
              className={`pointer-events-auto flex min-h-10 items-center justify-center rounded font-body text-[15px] font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-chalk ${chosen ? "bg-beermat text-maroon" : tooSmall(game) ? "text-chalk/35" : "cursor-pointer text-chalk hover:bg-chalk/10"}`}
            >
              <input
                type="radio"
                name={name}
                value={game.id}
                checked={chosen}
                disabled={tooSmall(game)}
                onChange={() => onChange(game.id)}
                className="sr-only"
              />
              {game.name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
