import { type GameView, scoreOf } from "@lutgarden/koehandel";
import { ANIMAL_NAMES } from "../../game/koehandel/names";
import { beatenIn, useKoehandel } from "../../game/koehandel/store";
import { useKoehandelProgress } from "../../game/opponents";
import { useGame } from "../../game/store";
import { Total } from "../HudBits";
import { paperButton, paperOutlineButton } from "../styles";
import { MatchOverButtons } from "../TableRound";
import { momentOf } from "./moments";
import { AnimalIcon, Sentence } from "./Sentence";
import { capital, type People } from "./sentences";
import { verdictOf } from "./verdict";

/** The score after the last trade, on a paper card: the quartets, times how many there are. */
export function ScoreCard({
  view,
  people,
}: {
  view: GameView;
  people: People;
}) {
  const remote = useKoehandel((s) => s.remote);
  const rematch = useKoehandel((s) => s.rematch);
  const goHome = useGame((s) => s.goHome);
  const beaten = useKoehandelProgress((s) => s.beaten);
  // The progress already counts this game: leave it out to know who was beaten before.
  const thisGame: string[] = beatenIn(view);
  const verdict = verdictOf(
    view,
    people,
    thisGame,
    remote ? null : beaten.filter((g) => !thisGame.includes(g)),
  );
  // On a phone this card covers the last trade: say here how it went.
  const end = view.log.at(-1);
  const lastTrade = end ? momentOf(end, people) : null;
  const ranking = view.players
    .map((p) => ({ name: p.name, ...scoreOf(p.animals.map((a) => a.animal)) }))
    .sort((a, b) => b.total - a.total);

  return (
    <section
      aria-live="polite"
      className="pointer-events-auto max-h-[calc(100dvh-6rem)] w-full max-w-md animate-pop-in overflow-y-auto rounded-md border border-card-edge bg-card p-4 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.5)] [animation-delay:450ms] sm:p-5"
    >
      <h2 className="font-chalk text-2xl text-maroon">Het spel is voorbij</h2>
      {lastTrade && lastTrade.amounts.length > 0 && (
        <p className="mt-1 rounded-sm bg-beermat px-2 py-1 text-sm leading-snug text-pretty sm:hidden">
          <strong>
            <Sentence parts={lastTrade.title} />.
          </strong>{" "}
          {lastTrade.amounts
            .map(({ who, amount }) => `${capital(who)} legde ${amount}`)
            .join(", ")}
          .
        </p>
      )}
      <p className="mt-1 text-[15px] leading-snug text-pretty">
        Alle kwartetten zijn volledig. Je punten zijn de waarde van je
        kwartetten samen, maal hoeveel je er hebt. Geld telt niet meer mee.
      </p>
      <table className="mt-3 w-full text-[15px] lining-nums tabular-nums">
        <thead>
          <tr className="text-left text-xs text-ink/60">
            <th className="font-normal">Speler en kwartetten</th>
            <th className="text-right font-normal">Som × aantal</th>
            <th className="text-right font-normal">Punten</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map(({ name, quartets, sum, total }) => (
            <tr key={name} className="border-t border-dashed border-ink/25">
              <td className="py-1 pr-2">
                <span className="block font-bold leading-tight">{name}</span>
                <span className="flex flex-wrap">
                  {quartets.map((animal) => (
                    <span key={animal} title={ANIMAL_NAMES[animal].many}>
                      <AnimalIcon animal={animal} className="size-7" />
                      <span className="sr-only">
                        {ANIMAL_NAMES[animal].many}{" "}
                      </span>
                    </span>
                  ))}
                  {quartets.length === 0 && (
                    <span className="text-sm text-ink/60">
                      geen enkel kwartet
                    </span>
                  )}
                </span>
              </td>
              <td className="py-1 text-right whitespace-nowrap text-ink/75">
                {quartets.length > 0 && `${sum} × ${quartets.length}`}
              </td>
              <td className="py-1 pl-2 text-right font-pencil text-[34px] leading-none">
                <Total score={total} points={total} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 space-y-0.5 text-pretty">
        {verdict.map((line, i) => (
          <p key={line} className={i === 0 ? "font-bold" : undefined}>
            {line}
          </p>
        ))}
      </div>
      {remote ? (
        <MatchOverButtons />
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={rematch} className={paperButton}>
            Nog een spel
          </button>
          <button type="button" onClick={goHome} className={paperOutlineButton}>
            Andere oma's
          </button>
        </div>
      )}
    </section>
  );
}
