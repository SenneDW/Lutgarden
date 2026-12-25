import type { Strength } from "@lutgarden/engine";
import type { GameId } from "@lutgarden/table";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  GRANDMOTHERS,
  type Grandmother,
  OPPONENTS,
  randomOpponents,
  STRENGTH_LABELS,
  STRENGTH_OF,
} from "../../game/opponents";
import { useSettings } from "../../game/settings";
import { chalkLink } from "../HangingBoard";
import { StrengthChoice } from "../StrengthChoice";
import { outlineButton, primaryButton } from "../styles";
import { joinNames } from "../TableBits";
import { LengthChoice } from "./TableFields";

const COUNT_WORDS = ["", "één", "twee", "drie", "vier"];

/** The question of a panel; it takes the focus, so a screen reader starts there. */
function PanelHeading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <h2
      ref={heading}
      tabIndex={-1}
      className="font-chalk text-2xl text-chalk outline-none"
    >
      {children}
    </h2>
  );
}

/** A grandmother with her level; crossed out once you beat her. */
function GrandmotherButton({
  name,
  beaten,
  chosen,
  onClick,
}: {
  name: Grandmother;
  beaten: boolean;
  /** Left out when a click starts the game straight away. */
  chosen?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onClick}
      className={`${chosen ? primaryButton : outlineButton} flex-col gap-0 py-1`}
    >
      <span
        className={`font-chalk text-xl font-normal ${beaten ? `line-through decoration-2 ${chosen ? "" : "opacity-60"}` : ""}`}
      >
        {name}
      </span>
      <span
        className={`text-xs font-normal ${chosen ? "text-maroon/80" : "text-cream/75"}`}
      >
        {STRENGTH_LABELS[STRENGTH_OF[name]]}
        {beaten && <span className="sr-only"> (verslagen)</span>}
      </span>
    </button>
  );
}

/**
 * Choosing whom to play Lutgarde against: one grandmother, each at her own strength from Janine
 * (easy) to Lut (the grandmaster), or two or three of them picked at random, at the strength you
 * choose. A grandmother you beat is crossed out, as on the menu.
 */
export function ChooseOpponents({
  beaten,
  onChoose,
  onBack,
}: {
  beaten: readonly Grandmother[];
  onChoose: (opponents: readonly string[], strength?: Strength) => void;
  onBack: () => void;
}) {
  const { max } = OPPONENTS.lutgarde;
  const more = Array.from({ length: max - 1 }, (_, i) => i + 2);
  const strength = useSettings((s) => s.strength);
  const setStrength = useSettings((s) => s.setStrength);

  return (
    <div className="mt-3 animate-fade-in">
      <PanelHeading>Tegen wie speel je?</PanelHeading>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {GRANDMOTHERS.map((name) => (
          <GrandmotherButton
            key={name}
            name={name}
            beaten={beaten.includes(name)}
            onClick={() => onChoose([name])}
          />
        ))}
      </div>
      <p className="mt-3 font-body text-sm text-chalk/75">
        Of met meer oma's tegelijk:
      </p>
      <StrengthChoice value={strength} onChange={setStrength} />
      <div className="mt-1 grid grid-cols-2 gap-2">
        {more.map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => onChoose(randomOpponents(count), strength)}
            className={outlineButton}
          >
            {count} oma's
          </button>
        ))}
      </div>
      <button type="button" onClick={onBack} className={`${chalkLink} mt-1`}>
        Terug
      </button>
    </div>
  );
}

/**
 * Choosing whom to play the other games with: one or more of the grandmothers, each at her
 * own level. You pick them; they sit from your left in the order you picked them. Koehandel also
 * asks whether you want the full game or the short one.
 */
export function PickGrandmothers({
  game,
  beaten,
  onChoose,
  onBack,
}: {
  game: Exclude<GameId, "lutgarde">;
  beaten: readonly Grandmother[];
  onChoose: (opponents: readonly string[], quick: boolean) => void;
  onBack: () => void;
}) {
  const { min, max } = OPPONENTS[game];
  const [chosen, setChosen] = useState<Grandmother[]>([]);
  const [quick, setQuick] = useState(false);
  const toggle = (name: Grandmother) =>
    setChosen((list) => {
      if (list.includes(name)) return list.filter((n) => n !== name);
      return list.length < max ? [...list, name] : list;
    });
  const counts = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const words = counts.map((n) => COUNT_WORDS[n] ?? String(n));
  const ready = chosen.length >= min;
  const missing = min - chosen.length;

  let label = missing === 1 ? "Kies nog een oma" : `Kies ${words[0]} oma's`;
  if (min === 1 && missing === 1) label = "Kies een oma";
  if (chosen.length === GRANDMOTHERS.length) label = "Speel met alle vier";
  else if (ready) label = `Speel met ${joinNames(chosen)}`;

  return (
    <div className="mt-3 animate-fade-in">
      <PanelHeading>Met wie speel je?</PanelHeading>
      <p className="mt-1 font-body text-sm text-chalk/75 text-pretty">
        Kies {words.slice(0, -1).join(", ")} of {words.at(-1)} oma's. Elke oma
        speelt op haar eigen niveau.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {GRANDMOTHERS.map((name) => (
          <GrandmotherButton
            key={name}
            name={name}
            beaten={beaten.includes(name)}
            chosen={chosen.includes(name)}
            onClick={() => toggle(name)}
          />
        ))}
      </div>
      {game === "koehandel" && (
        <LengthChoice quick={quick} onChange={setQuick} />
      )}
      <button
        type="button"
        disabled={!ready}
        onClick={() => onChoose(chosen, quick)}
        className={`${primaryButton} mt-4 w-full disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {label}
      </button>
      <button type="button" onClick={onBack} className={`${chalkLink} mt-1`}>
        Terug
      </button>
    </div>
  );
}
