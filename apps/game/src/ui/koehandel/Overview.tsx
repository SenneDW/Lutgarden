import {
  ANIMAL_VALUES,
  ANIMALS,
  DONKEY_PAYOUTS,
  type GameView,
} from "@lutgarden/koehandel";
import { useId } from "react";
import { ANIMAL_NAMES } from "../../game/koehandel/names";
import { purseText } from "../../game/koehandel/purse";
import { useHard } from "../../game/store";
import { outlineButton } from "../styles";
import { animalsInPlay } from "./notes";
import { AnimalIcon } from "./Sentence";
import { capital } from "./sentences";

/** The players from your own chair on, the way they sit around the table. */
function seatsFrom(view: GameView): number[] {
  const count = view.players.length;
  return view.players.map((_, i) => (view.me + i) % count);
}

function deckText({ deck }: GameView): string {
  if (deck.length === 0) return "Alle dieren zijn geveild.";
  return deck.length === 1
    ? "Nog 1 dier op de stapel."
    : `Nog ${deck.length} dieren op de stapel.`;
}

/** How many donkeys came, and what the next one brings everybody. */
export function donkeyText(donkeys: number): string {
  const next = DONKEY_PAYOUTS[donkeys];
  if (next === undefined) return "Alle 4 de ezels zijn geweest.";
  const came =
    donkeys === 0 ? "Nog geen ezel gezien." : `Ezels: ${donkeys} van de 4.`;
  return `${came} De volgende geeft iedereen ${next}.`;
}

/**
 * Who has which animals: the ten animals with what a quartet of them is worth, against the
 * players. Complete quartets are circled, and the animals the table is busy with stand out.
 */
function OverviewTable({ view }: { view: GameView }) {
  const hard = useHard();
  const seats = seatsFrom(view);
  const busy = animalsInPlay(view);
  const cell = "p-0 text-center";
  return (
    <>
      <table className="w-full table-fixed border-collapse text-[13px] leading-none lining-nums tabular-nums">
        <caption className="sr-only">Wie heeft wat?</caption>
        <thead>
          <tr>
            <th className="w-[57px] pb-1 text-left text-[11px] font-normal text-ink/65">
              Kwartet
            </th>
            {seats.map((i) => {
              const name = view.players[i]?.name ?? "";
              return (
                <th
                  key={name}
                  title={name}
                  className={`truncate pb-1 ${seats.length > 4 ? "text-[10.5px] tracking-tight" : "px-px text-[12px]"} ${i === view.me ? "text-maroon" : ""}`}
                >
                  {i === view.me ? "Jij" : name}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {ANIMALS.map((animal) => (
            <tr
              key={animal}
              className={`h-[25px] border-t border-ink/15 ${busy.includes(animal) ? "bg-maroon/15" : ""}`}
            >
              <th
                scope="row"
                title={capital(ANIMAL_NAMES[animal].one)}
                className="p-0 text-left font-normal"
              >
                <span className="flex items-center gap-1">
                  <AnimalIcon animal={animal} className="size-[23px]" />
                  <span className="sr-only">{ANIMAL_NAMES[animal].one}</span>
                  <span className="text-ink/75">{ANIMAL_VALUES[animal]}</span>
                </span>
              </th>
              {seats.map((i) => {
                const p = view.players[i];
                const count =
                  p?.animals.filter((a) => a.animal === animal).length ?? 0;
                return (
                  <td key={p?.name} className={cell}>
                    {count === 0 ? (
                      <span aria-hidden="true" className="text-ink/25">
                        ·
                      </span>
                    ) : count === 4 ? (
                      <span
                        title="Volledig kwartet"
                        className="inline-flex size-[21px] items-center justify-center rounded-full bg-maroon font-bold text-cream"
                      >
                        4<span className="sr-only">, volledig kwartet</span>
                      </span>
                    ) : (
                      <span className="text-[15px] font-bold">{count}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-[23px] border-t-2 border-ink/40">
            <th scope="row" className="p-0 text-left text-[11px] font-normal">
              Geldkaarten
            </th>
            {seats.map((i) => (
              <td key={view.players[i]?.name} className={cell}>
                {view.players[i]?.money.length}
              </td>
            ))}
          </tr>
          {!hard && (
            <tr className="h-[23px] border-t border-ink/15">
              <th scope="row" className="p-0 text-left text-[11px] font-normal">
                Geld
              </th>
              {seats.map((i) => {
                const p = view.players[i];
                return (
                  <td key={p?.name} className={`${cell} text-[12px]`}>
                    {p && purseText(p.estimate, hard)?.replace("± ", "±")}
                  </td>
                );
              })}
            </tr>
          )}
          <tr className="h-[23px] border-t border-ink/15 font-bold">
            <th scope="row" className="p-0 text-left text-[11px]">
              Punten
            </th>
            {seats.map((i) => (
              <td key={view.players[i]?.name} className={cell}>
                {view.players[i]?.score}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      <p className="mt-1.5 border-t border-dashed border-ink/30 pt-1.5 text-[12px] leading-snug">
        {deckText(view)} {donkeyText(view.donkeys)}
      </p>
    </>
  );
}

const paper =
  "pointer-events-auto rounded-sm border border-card-edge bg-card text-ink shadow-[0_4px_12px_rgb(0_0_0/0.45)]";

/** On a wide screen the overview always lies at the right edge of the table. */
export function OverviewPanel({ view }: { view: GameView }) {
  return (
    <aside
      aria-label="Wie heeft wat?"
      className={`${paper} absolute top-20 right-6 hidden max-h-[calc(100dvh-6rem)] w-[260px] animate-fade-in overflow-y-auto px-2 py-2 lg:block`}
    >
      <OverviewTable view={view} />
    </aside>
  );
}

/** On smaller screens a button brings it up; it closes with Esc or a tap beside it. */
export function OverviewButton({ view }: { view: GameView }) {
  const id = useId();
  return (
    <div className="lg:hidden">
      <button
        type="button"
        popoverTarget={id}
        className={`${outlineButton} w-[5.5rem] px-1! py-0! text-sm! leading-tight sm:py-2! sm:text-[15px]! sm:w-auto sm:px-4! sm:whitespace-nowrap`}
      >
        Wie heeft wat?
      </button>
      <div
        id={id}
        popover="auto"
        className={`${paper} fixed inset-auto top-[4.25rem] right-3 m-0 max-h-[calc(100dvh-5rem)] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto px-3 py-2.5 sm:top-20 sm:right-6`}
      >
        <p className="pb-1.5 font-chalk text-xl text-maroon">Wie heeft wat?</p>
        <OverviewTable view={view} />
      </div>
    </div>
  );
}
