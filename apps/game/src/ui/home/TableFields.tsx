import { type GameId, type NewTable, SEATS } from "@lutgarden/table";
import { useId } from "react";
import { GAME_NAMES, GAMES } from "../../game/hub";
import { LEVELS, levelHint } from "../levels";
import { Segmented } from "../Segmented";
import { StrengthChoice } from "../StrengthChoice";

/** Koehandel's full game, or the "vluggertje" with two animals at a time. */
export function LengthChoice({
  quick,
  onChange,
}: {
  quick: boolean;
  onChange: (quick: boolean) => void;
}) {
  return (
    <Segmented
      legend="Lengte"
      options={[
        { value: "full", label: "Volledig spel" },
        { value: "quick", label: "Vluggertje" },
      ]}
      value={quick ? "quick" : "full"}
      onChange={(value) => onChange(value === "quick")}
      hint={
        quick
          ? "Twee dieren per veiling, ongeveer half zo lang"
          : "Elk dier wordt apart geveild"
      }
    />
  );
}

/**
 * The same settings for another game: the chairs stay as they were when that game allows them,
 * or become the nearest number that still seats everyone who is there.
 */
export function withGame(
  settings: NewTable,
  game: GameId,
  people = 0,
): NewTable {
  const wanted = settings.seats;
  const fits = SEATS[game].filter((n) => n >= people);
  const seats = fits.reduce(
    (best, n) => (Math.abs(n - wanted) < Math.abs(best - wanted) ? n : best),
    fits[0] ?? Math.max(...SEATS[game]),
  );
  return { ...settings, game, seats };
}

/** The games of the café next to each other: which one the table plays. */
function GameChoice({
  value,
  people,
  onChange,
}: {
  value: GameId;
  people: number;
  onChange: (game: GameId) => void;
}) {
  const name = useId();
  return (
    <fieldset className="text-left">
      <legend className="sr-only">Welk spel?</legend>
      <div
        className="grid gap-1 rounded-md border-2 border-chalk/40 p-0.5"
        style={{ gridTemplateColumns: `repeat(${GAMES.length}, 1fr)` }}
      >
        {GAMES.map((game) => {
          const chosen = game === value;
          // Someone would be left standing at a table for this game.
          const tooSmall = Math.max(...SEATS[game]) < people;
          return (
            <label
              key={game}
              className={`pointer-events-auto flex min-h-10 items-center justify-center rounded font-body text-[15px] font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-chalk ${chosen ? "bg-beermat text-maroon" : tooSmall ? "text-chalk/35" : "cursor-pointer text-chalk hover:bg-chalk/10"}`}
            >
              <input
                type="radio"
                name={name}
                value={game}
                checked={chosen}
                disabled={tooSmall}
                onChange={() => onChange(game)}
                className="sr-only"
              />
              {GAME_NAMES[game]}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * How a table plays: the game, the chairs that game allows, the level, and the grandmothers who
 * fill the empty chairs. The same fields when you open a table and in its waiting room.
 */
export function TableFields({
  value,
  people = 0,
  onChange,
}: {
  value: NewTable;
  /** How many people already sit there: they all keep a chair. */
  people?: number;
  onChange: (settings: NewTable) => void;
}) {
  const { game, seats, level, strength, quick } = value;
  const change = (next: Partial<NewTable>) => onChange({ ...value, ...next });
  return (
    <div>
      <GameChoice
        value={game}
        people={people}
        onChange={(next) => onChange(withGame(value, next, people))}
      />
      <Segmented
        legend="Stoelen"
        options={SEATS[game].map((n) => ({
          value: n,
          label: `${n}`,
          // Fewer chairs than people would leave someone standing.
          disabled: n < people,
        }))}
        value={seats}
        onChange={(n) => change({ seats: n })}
      />
      <Segmented
        legend="Niveau"
        options={LEVELS}
        value={level}
        onChange={(next) => change({ level: next })}
        hint={levelHint(level, game)}
      />
      {game === "koehandel" && (
        <LengthChoice quick={quick} onChange={(q) => change({ quick: q })} />
      )}
      <div className="mt-3 short:mt-2">
        <StrengthChoice
          legend="Niveau van de oma's"
          showLegend
          value={strength}
          onChange={(next) => change({ strength: next })}
        />
      </div>
    </div>
  );
}
