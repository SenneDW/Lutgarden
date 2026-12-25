import type { GameView } from "@lutgarden/koehandel";
import { useCallback, useEffect, useState } from "react";
import { noteFade } from "../HudBits";
import { type Moment, momentOf } from "./moments";
import { notesOf } from "./notes";
import { Sentence } from "./Sentence";
import { capital, cardsWord, type People, plain } from "./sentences";

/** How long a moment stays once the game has moved on (ms); a trade has more to read. */
const TRADE_MS = 9000;
const OTHER_MS = 6000;
/** On a phone it lies over the table, so it leaves sooner. */
const PHONE_MS = 4500;
/** How many notes stay beside the table, and how many next to a moment. */
const NOTES = 5;
const NOTES_WITH_MOMENT = 2;

/** One moment on a paper card, until you close it or a while after the game moved on. */
function MomentCard({
  moment,
  movedOn,
  onClose,
}: {
  moment: Moment;
  movedOn: boolean;
  onClose: (key: number) => void;
}) {
  const { key, title, amounts, lines } = moment;
  const stay = amounts.length > 0 ? TRADE_MS : OTHER_MS;
  useEffect(() => {
    if (!movedOn) return;
    const phone = matchMedia("(max-width: 639px)").matches;
    const timer = setTimeout(() => onClose(key), phone ? PHONE_MS : stay);
    return () => clearTimeout(timer);
  }, [movedOn, onClose, key, stay]);

  return (
    <section
      aria-live="polite"
      className="pointer-events-auto w-full max-w-[290px] animate-pop-in rounded-md border border-card-edge bg-card py-2 pr-1 pl-3 text-ink shadow-[0_6px_16px_rgb(0_0_0/0.5)] sm:max-w-[262px]"
    >
      <div className="flex items-start gap-1">
        <h2 className="min-w-0 flex-1 py-1 font-chalk text-lg leading-tight text-maroon text-balance">
          <Sentence parts={title} />
        </h2>
        <button
          type="button"
          onClick={() => onClose(key)}
          aria-label="Sluiten"
          className="-mt-1 flex size-11 shrink-0 items-center justify-center rounded-full text-xl leading-none text-ink/70 hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-maroon"
        >
          ×
        </button>
      </div>
      {amounts.length > 0 && (
        <table className="my-1 w-[calc(100%-0.5rem)] text-[15px] lining-nums tabular-nums">
          <tbody>
            {amounts.map(({ who, cards, amount }) => (
              <tr key={who} className="border-t border-dashed border-ink/25">
                <th scope="row" className="py-0.5 text-left font-bold">
                  {capital(who)}
                </th>
                <td className="py-0.5 text-[13px] text-ink/70">
                  {cardsWord(cards)}
                </td>
                <td className="py-0.5 text-right font-pencil text-[28px] leading-none text-pencil">
                  {amount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {lines.map((line) => (
        <p
          key={plain(line)}
          className="pr-2 text-sm leading-snug text-pretty last:pb-1"
        >
          <Sentence parts={line} />
        </p>
      ))}
    </section>
  );
}

/**
 * The moments since you sat down at this game (mount it anew for every game): at most the last
 * two, so they never pile up.
 */
function useMoments(view: GameView, people: People) {
  const [seen] = useState(() => view.log.at(-1)?.seq ?? 0);
  const [closed, setClosed] = useState<readonly number[]>([]);
  const close = useCallback(
    (key: number) => setClosed((before) => [...before, key]),
    [],
  );
  const moments = view.log
    .flatMap((entry) =>
      entry.seq > seen ? (momentOf(entry, people) ?? []) : [],
    )
    .slice(-2)
    .filter((m) => !closed.includes(m.key));
  return { moments, close };
}

/**
 * What just happened, at the left of the table: moments on paper, then the last few notes. On
 * a phone only the newest note shows, in the corner, and a moment lies just under the name
 * tags; so the tags, which say who is doing what, always stay in view. It makes way when you
 * have to decide about what lies under it.
 */
export function TableNotes({
  view,
  people,
  deciding,
}: {
  view: GameView;
  people: People;
  deciding: boolean;
}) {
  const { moments, close } = useMoments(view, people);
  const last = view.log.at(-1)?.seq ?? 0;
  const over = view.phase === "match-over";
  const count = moments.length > 0 ? NOTES_WITH_MOMENT : NOTES;
  // A trade on a paper card says it all: no note about the same thing below it.
  const told = moments.flatMap((m) => (m.amounts.length > 0 ? [m.key] : []));
  const notes = over
    ? []
    : notesOf(view.log, people)
        .filter((note) => !told.includes(note.key))
        .slice(-count);

  return (
    <div
      className={`flex min-w-0 flex-col items-start gap-1.5 sm:max-w-[262px] ${over ? "hidden sm:flex" : ""}`}
    >
      {moments.map((moment, i) => (
        // On a phone there is only room for the newest.
        <div
          key={moment.key}
          className={`absolute inset-x-0 top-[7.25rem] justify-center sm:static sm:flex ${deciding || i < moments.length - 1 ? "hidden" : "flex"}`}
        >
          <MomentCard
            moment={moment}
            movedOn={last > moment.key}
            onClose={close}
          />
        </div>
      ))}
      {notes.length > 0 && (
        <ol
          aria-label="Wat er gebeurde"
          className="flex flex-col items-start gap-1.5"
        >
          {notes.map(({ key, parts }, i) => (
            <li
              key={key}
              className={`animate-slip-in rounded-sm bg-beermat px-2 py-0.5 text-[13px] leading-tight sm:px-3 sm:py-1.5 sm:text-sm sm:leading-snug text-ink shadow-[0_2px_6px_rgb(0_0_0/0.4)] text-pretty sm:max-w-[250px] ${key % 2 === 0 ? "-rotate-1" : "rotate-[0.6deg]"} ${noteFade(i, notes.length, 3)}`}
            >
              <Sentence parts={parts} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
