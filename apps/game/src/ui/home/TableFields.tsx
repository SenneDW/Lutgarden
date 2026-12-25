import { type GameId, type NewTable, SEATS } from "@lutgarden/table";
import { GAME_NAMES, GAMES } from "../../game/hub";
import { LEVELS, levelHint } from "../levels";
import { Segmented } from "../Segmented";
import { StrengthChoice } from "../StrengthChoice";
import { GameChoice } from "./GameChoice";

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

/** Every game a table can play. */
const OPTIONS = GAMES.map((id) => ({
  id,
  name: GAME_NAMES[id],
  seats: SEATS[id],
}));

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
        games={OPTIONS}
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
