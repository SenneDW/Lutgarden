import { ANIMALS, type GameView, type TradeOption } from "@lutgarden/koehandel";
import { ANIMAL_NAMES } from "../../game/koehandel/names";
import { AnimalIcon } from "./Sentence";
import { capital, nameOf, type People } from "./sentences";

/** "om 1 koe", "om 2 koeien", and whether winning would complete your quartet. */
function stakeText({ animal, stake }: TradeOption, mine: number): string {
  const { one, many } = ANIMAL_NAMES[animal];
  const what = stake === 1 ? `om 1 ${one}` : `om 2 ${many}`;
  return mine + stake === 4 ? `${what}: kwartet!` : what;
}

/**
 * Every trade you can offer, on a sheet of paper: per animal (the dearest first) a button for
 * everyone who has it too.
 */
export function TradePicker({
  view,
  people,
  trades,
  onChoose,
}: {
  view: GameView;
  people: People;
  trades: readonly TradeOption[];
  onChoose: (trade: TradeOption) => void;
}) {
  const own = view.players[view.me]?.animals ?? [];
  const animals = ANIMALS.filter((a) => trades.some((t) => t.animal === a));
  return (
    <ul className="pointer-events-auto grid max-h-64 w-full max-w-4xl animate-pop-in gap-x-6 overflow-y-auto rounded-md border border-card-edge bg-card px-3 py-1.5 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.5)] sm:max-h-[min(44dvh,20rem)] sm:w-auto sm:min-w-[24rem] sm:px-4 sm:has-[>:nth-child(2)]:grid-cols-2">
      {animals.reverse().map((animal) => {
        const mine = own.filter((a) => a.animal === animal).length;
        return (
          <li
            key={animal}
            className="flex items-center gap-2 border-b border-dashed border-ink/20 py-1.5 last:border-b-0 sm:nth-last-2:odd:border-b-0"
          >
            <AnimalIcon animal={animal} className="size-9" />
            <p className="min-w-16 flex-1 text-[15px] leading-tight font-bold">
              {capital(ANIMAL_NAMES[animal].one)}
              <span className="block text-xs font-normal text-ink/70">
                jij hebt er {mine}
              </span>
            </p>
            <div className="flex flex-wrap justify-end gap-1.5">
              {trades
                .filter((t) => t.animal === animal)
                .map((trade) => (
                  <button
                    key={trade.target}
                    type="button"
                    onClick={() => onChoose(trade)}
                    className="min-h-11 rounded-md border-2 border-maroon px-3 py-0.5 text-[15px] leading-tight font-bold text-maroon transition-colors hover:bg-maroon/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
                  >
                    {nameOf(people, trade.target)}{" "}
                    <span className="block text-xs font-normal">
                      {stakeText(trade, mine)}
                    </span>
                  </button>
                ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
