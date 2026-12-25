import type { Strength } from "@lutgarden/engine";
import type { GameId } from "@lutgarden/table";
import { useState } from "react";
import {
  firstCompany,
  GRANDMOTHERS,
  type Grandmother,
  OPPONENTS,
  STRENGTH_LABELS,
  STRENGTH_OF,
} from "../../game/opponents";
import { useSettings } from "../../game/settings";
import { chalkLink } from "../HangingBoard";
import { StrengthChoice } from "../StrengthChoice";
import { outlineButton, primaryButton } from "../styles";
import { joinNames } from "../TableBits";
import { LengthChoice } from "./TableFields";

/** What you choose besides whom to play with; each game takes what it knows. */
export interface PlayOptions {
  strength: Strength;
  quick: boolean;
}

/** A grandmother with her level; crossed out once you beat her. */
function GrandmotherButton({
  name,
  beaten,
  chosen,
  loud = false,
  onClick,
}: {
  name: Grandmother;
  beaten: boolean;
  /** Left out when a press starts the game straight away. */
  chosen?: boolean;
  /** Drawn as a main action. */
  loud?: boolean;
  onClick: () => void;
}) {
  const light = chosen || loud;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onClick}
      className={`${light ? primaryButton : outlineButton} flex-col gap-0 py-1`}
    >
      {chosen === undefined && <span className="sr-only">Speel tegen </span>}
      <span
        className={`font-chalk text-xl font-normal ${beaten ? `line-through decoration-2 ${light ? "" : "opacity-60"}` : ""}`}
      >
        {name}
      </span>
      <span
        className={`text-xs font-normal ${light ? "text-maroon/80" : "text-cream/75"}`}
      >
        {STRENGTH_LABELS[STRENGTH_OF[name]]}
        {beaten && <span className="sr-only"> (verslagen)</span>}
      </span>
    </button>
  );
}

/** What the button says: whom you will play with, or how many are still missing. */
function startLabel(chosen: readonly Grandmother[], min: number): string {
  const missing = min - chosen.length;
  if (missing > 0) {
    return missing === 1 ? "Kies nog een oma" : `Kies nog ${missing} oma's`;
  }
  if (chosen.length === GRANDMOTHERS.length) return "Speel met alle vier";
  return `Speel met ${joinNames(chosen)}`;
}

/**
 * Starting a new game from its page, in one press. Where one grandmother is enough, each of them
 * is a button that starts the game against her; for more at once you pick them. A game that
 * needs more has its table filled already: play, or press a name to change who sits there.
 */
export function PlayWith({
  game,
  beaten,
  again,
  onPlay,
}: {
  game: GameId;
  beaten: readonly Grandmother[];
  /** There is a game to go on with, so this is the second choice on the page. */
  again: boolean;
  onPlay: (names: readonly Grandmother[], options: PlayOptions) => void;
}) {
  const { min, max } = OPPONENTS[game];
  const [picking, setPicking] = useState(min > 1);
  const [chosen, setChosen] = useState(() => firstCompany(game, beaten));
  const [quick, setQuick] = useState(false);
  const strength = useSettings((s) => s.strength);
  const setStrength = useSettings((s) => s.setStrength);
  const next = GRANDMOTHERS.find((name) => !beaten.includes(name));
  const play = (names: readonly Grandmother[]) =>
    onPlay(names, { strength, quick });
  const toggle = (name: Grandmother) =>
    setChosen((list) => {
      if (list.includes(name)) return list.filter((n) => n !== name);
      return list.length < max ? [...list, name] : list;
    });

  let question = picking ? "Met wie speel je?" : "Tegen wie speel je?";
  if (again)
    question = picking ? "Of een nieuw spel met:" : "Of een nieuw spel tegen:";

  return (
    <div>
      <h2 className="font-body text-[17px] leading-snug font-bold text-cream [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
        {question}
      </h2>
      <div className="mt-2 grid max-w-[35rem] grid-cols-2 gap-2 sm:grid-cols-4 md:max-lg:not-low:grid-cols-2">
        {GRANDMOTHERS.map((name) => (
          <GrandmotherButton
            key={name}
            name={name}
            beaten={beaten.includes(name)}
            chosen={picking ? chosen.includes(name) : undefined}
            loud={!picking && !again && name === next}
            onClick={() => (picking ? toggle(name) : play([name]))}
          />
        ))}
      </div>
      {picking && (
        <div className="max-w-[35rem]">
          {/* One alone plays at her own level; in Lutgarden you choose it for more of them. */}
          {game === "lutgarde" && chosen.length > 1 && (
            <div className="mt-1">
              <StrengthChoice value={strength} onChange={setStrength} />
            </div>
          )}
          {game === "koehandel" && (
            <LengthChoice quick={quick} onChange={setQuick} />
          )}
          <button
            type="button"
            disabled={chosen.length < min}
            onClick={() => play(chosen)}
            className={`${again ? outlineButton : `${primaryButton} text-lg!`} mt-3 min-h-12! w-full disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:px-7`}
          >
            {startLabel(chosen, min)}
          </button>
        </div>
      )}
      {min === 1 && (
        <button
          type="button"
          onClick={() => {
            // More of them starts with two; you add or change from there.
            if (!picking) setChosen(firstCompany(game, beaten, 2));
            setPicking(!picking);
          }}
          className={`${chalkLink} ${picking ? "sm:ml-2" : "-ml-2"} mt-1`}
        >
          {picking ? "Toch tegen één oma" : "Met meer oma's tegelijk"}
        </button>
      )}
    </div>
  );
}
