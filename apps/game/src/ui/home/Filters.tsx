import { useId } from "react";
import {
  type Filter,
  filterChoices,
  type Length,
  type ShelfGame,
} from "./shelves";

const LENGTH_LABELS: Record<Length, string> = {
  short: "kwartier",
  medium: "half uur",
  long: "langer",
};

/** A few choices next to each other; press the chosen one again and it no longer counts. */
function Choice<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { value: T; label: string; spoken: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
}) {
  const id = useId();
  if (options.length === 0) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: toggle buttons, not the fields of a form.
    <div
      role="group"
      aria-labelledby={id}
      className="flex items-center gap-2 sm:gap-2.5"
    >
      <span
        id={id}
        className="font-body text-[17px] leading-none whitespace-nowrap text-cream italic max-sm:w-[5.9rem] max-[22rem]:w-[5rem] max-[22rem]:text-[15px] sm:text-[19px]"
      >
        {legend}
      </span>
      <div className="flex overflow-hidden rounded-md border-2 border-cream/80 bg-wood-dark/60">
        {options.map((option) => {
          const chosen = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={chosen}
              aria-label={option.spoken}
              onClick={() => onChange(chosen ? null : option.value)}
              className={`min-h-10 min-w-11 cursor-pointer border-cream/50 px-3 max-[22rem]:px-2 font-body text-[15px] font-bold whitespace-nowrap transition-colors not-first:border-l focus-visible:outline-2 focus-visible:-outline-offset-4 ${chosen ? "bg-beermat text-maroon focus-visible:outline-maroon" : "text-cream hover:bg-cream/15 focus-visible:outline-chalk"}`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Choosing by how many you are and how long you have; nothing while there are few games. */
export function Filters({
  games,
  value,
  onChange,
}: {
  games: readonly ShelfGame[];
  value: Filter;
  onChange: (filter: Filter) => void;
}) {
  const { players, lengths } = filterChoices(games);
  if (players.length === 0 && lengths.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-7 gap-y-2">
      <Choice
        legend="Met hoeveel?"
        options={players.map((n) => ({
          value: n,
          label: `${n}`,
          spoken: `Met ${n} spelers`,
        }))}
        value={value.players}
        onChange={(next) => onChange({ ...value, players: next })}
      />
      <Choice
        legend="Hoelang?"
        options={lengths.map((length) => ({
          value: length,
          label: LENGTH_LABELS[length],
          spoken: `Hoelang: ${LENGTH_LABELS[length]}`,
        }))}
        value={value.length}
        onChange={(next) => onChange({ ...value, length: next })}
      />
    </div>
  );
}
