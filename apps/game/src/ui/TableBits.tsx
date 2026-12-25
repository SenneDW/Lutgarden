import {
  type ChairView,
  type GameId,
  GRANDMOTHERS,
  SEATS,
  type TableView,
  TURN_SECONDS,
} from "@lutgarden/table";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type TableProblem, useTables } from "../game/tables";
import { DoorIcon, PauseIcon } from "./icons";
import {
  chalkboard,
  outlineButton,
  paperButton,
  paperOutlineButton,
} from "./styles";

/**
 * The pieces of the screen that only exist at a table, the same for every game: hourglass,
 * votes, notices, leaving.
 */

const TURN_MS = TURN_SECONDS * 1000;

/** What went wrong, in a sentence that says what you can do about it. */
const PROBLEMS: Record<TableProblem, string> = {
  "unknown-table": "Die tafel bestaat niet (meer). Kijk de code na.",
  closed: "De tafel is gesloten.",
  full: "Die tafel is al vol.",
  started: "Aan die tafel is het spel al begonnen.",
  "not-host": "Alleen wie de tafel opende, kan dat doen.",
  "too-few":
    "Je hebt minstens één medespeler nodig: wacht op iemand, of vul de stoelen met oma's.",
  "bad-name": "Kies een naam van 2 tot 16 tekens.",
  "not-seated": "Je zit niet meer aan deze tafel.",
  paused: "Het spel staat op pauze.",
  "game-over": "Het spel is voorbij.",
  "not-your-turn": "Het is niet jouw beurt.",
  "illegal-move": "Die zet mag niet. Probeer iets anders.",
  "no-vote": "Die vraag is al beantwoord.",
  "bad-message": "Er ging iets mis. Probeer het opnieuw.",
  "too-fast": "Rustig aan: wacht even en probeer het opnieuw.",
  "seats-taken":
    "Zo weinig stoelen kan niet: er zitten al meer mensen aan tafel.",
  network:
    "De tafels zijn niet bereikbaar. Kijk je verbinding na en probeer het opnieuw.",
  busy: "Er is nu geen tafel vrij. Probeer het zo meteen opnieuw.",
};

/** How many players a game needs at least, in words. */
const AT_LEAST: Record<number, string> = { 3: "drie", 4: "vier" };

/** The sentence for a problem; how many people a table needs depends on its game. */
function problemText(problem: TableProblem, game: GameId | undefined): string {
  const atLeast = game && AT_LEAST[SEATS[game][0] ?? 2];
  if (problem === "too-few" && atLeast) {
    return `Je moet minstens met ${atLeast} zijn: wacht op medespelers, of vul de stoelen met oma's.`;
  }
  return PROBLEMS[problem];
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Annie", "Annie en Janine", "Annie, Janine en Lilianne". */
export function joinNames(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} en ${list.at(-1)}`;
}

/** A chair's name as you read it: "jij" for your own. */
export function chairName(table: TableView, chair: number): string {
  return chair === table.me ? "jij" : (table.chairs[chair]?.name ?? "iemand");
}

/**
 * What to say on the name tag of someone's seat: they are away, or a grandmother plays for
 * them. Null when there is nothing special, as for a grandmother in her own chair.
 */
export function chairNote(chair: ChairView | undefined): string | null {
  if (chair?.kind === "person" && !chair.connected) return "even weg";
  if (
    chair?.kind === "grandmother" &&
    ![...GRANDMOTHERS, "Oma"].includes(chair.name)
  ) {
    return "een oma speelt";
  }
  return null;
}

/** Minutes and seconds: "1:47". */
export function clock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The table server's time, kept up to date four times a second while `active`. */
export function useServerNow(active: boolean): number {
  const [now, setNow] = useState(
    () => Date.now() + useTables.getState().offset,
  );
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now() + useTables.getState().offset);
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** An hourglass whose top holds `fraction` of the sand; the rest lies at the bottom. */
function HourglassIcon({ fraction }: { fraction: number }) {
  const top = Math.sqrt(Math.min(1, Math.max(0, fraction)));
  const bottom = Math.sqrt(1 - Math.min(1, Math.max(0, fraction)));
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0">
      <g fill="currentColor" opacity={0.9}>
        <polygon
          points={`12,12 ${12 - 6 * top},${12 - 7.5 * top} ${12 + 6 * top},${12 - 7.5 * top}`}
        />
        <polygon
          points={`${12 - 6 * bottom},20 ${12 + 6 * bottom},20 12,${20 - 6 * bottom}`}
        />
      </g>
      {fraction > 0 && fraction < 1 && (
        <line x1="12" y1="12" x2="12" y2="20" stroke="currentColor" />
      )}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 2.5h14M5 21.5h14" />
        <path d="M6.5 2.5c0 5 5 6.5 5 9.5s-5 4.5-5 9.5M17.5 2.5c0 5-5 6.5-5 9.5s5 4.5 5 9.5" />
      </g>
    </svg>
  );
}

/** The hourglass of whoever's turn it is, with the time that is left. */
export function TurnClock() {
  const table = useTables((s) => s.table);
  const paused = table?.phase === "paused";
  const deadline = table?.deadline ?? null;
  const now = useServerNow(deadline !== null && !paused);
  const current = table?.game?.current;
  if (!table || deadline === null || current === undefined) return null;
  const left = Math.min(
    TURN_MS,
    paused ? (table.remaining ?? 0) : deadline - now,
  );
  const mine = current === table.me;
  const hurry = left <= 20_000;
  const who = mine ? "Jouw beurt" : capital(chairName(table, current));
  return (
    <div
      role="timer"
      aria-label={`${who}: nog ${clock(left)}`}
      className={`pointer-events-auto flex min-h-11 animate-fade-in items-center gap-2 border-[3px] px-3 py-1 font-chalk transition-colors motion-reduce:transition-none ${hurry ? "rounded-[14px] border-beermat bg-beermat text-maroon shadow-[0_4px_10px_rgb(0_0_0/0.45)]" : `${chalkboard} text-chalk`}`}
    >
      <HourglassIcon fraction={left / TURN_MS} />
      <span className="text-[15px] sm:text-base">{who}</span>
      <span className="min-w-[3ch] text-right font-body text-[17px] font-bold tabular-nums">
        {clock(left)}
      </span>
    </div>
  );
}

const paperCard =
  "pointer-events-auto w-full max-w-sm animate-pop-in rounded-md border border-card-edge bg-card p-4 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.5)] sm:p-5";

/** An open question to the table: a pause, playing on, or a grandmother for someone. */
export function TableVote() {
  const table = useTables((s) => s.table);
  const send = useTables((s) => s.send);
  if (!table?.vote || table.me === null) return null;
  const { vote, me } = table;
  if (vote.kind === "replace" && vote.about === me) {
    // The others are asked about you: a nudge, without their answers.
    return (
      <section aria-live="polite" className={paperCard}>
        <p className="font-bold text-pretty">Je was twee keer te laat.</p>
        <p className="mt-1 text-[15px] text-pretty">
          Speel je zet, of de anderen laten een oma voor je verder spelen.
        </p>
      </section>
    );
  }
  const asker = vote.yes[0];
  const askedByMe = asker === me;
  const answer = (yes: boolean) => send({ type: "vote", kind: vote.kind, yes });
  const toAnswer = vote.voters.includes(me) && !vote.yes.includes(me);
  const waitingFor = vote.voters
    .filter((v) => !vote.yes.includes(v))
    .map((v) => chairName(table, v));

  let question: string;
  let yes: string;
  let no: string;
  if (vote.kind === "replace") {
    const who = vote.about === null ? "Iemand" : chairName(table, vote.about);
    question = `${capital(who)} reageert niet. Laat je een oma overnemen?`;
    yes = "Ja, laat een oma spelen";
    no = "Nee, wacht nog";
  } else if (vote.kind === "pause") {
    question = askedByMe
      ? "Je vroeg een pauze."
      : `${capital(chairName(table, asker ?? 0))} vraagt een pauze.`;
    yes = "Pauzeer";
    no = "Speel door";
  } else {
    question = askedByMe
      ? "Je wil verder spelen."
      : `${capital(chairName(table, asker ?? 0))} wil verder spelen.`;
    yes = "Speel verder";
    no = "Nog even niet";
  }

  return (
    <section aria-live="polite" className={paperCard}>
      <p className="font-bold text-pretty">{question}</p>
      {toAnswer ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => answer(true)}
            className={paperButton}
          >
            {yes}
          </button>
          <button
            type="button"
            onClick={() => answer(false)}
            className={paperOutlineButton}
          >
            {no}
          </button>
        </div>
      ) : (
        <p className="mt-1 text-[15px] text-pretty">
          {waitingFor.length > 0
            ? `Wachten op ${joinNames(waitingFor)}.`
            : "Even geduld."}
        </p>
      )}
    </section>
  );
}

/** The game is paused: it goes on once everyone wants to play on. */
export function PauseCard() {
  const table = useTables((s) => s.table);
  const send = useTables((s) => s.send);
  if (!table || table.phase !== "paused") return null;
  if (table.vote?.kind === "resume") return <TableVote />;
  return (
    <section aria-live="polite" className={paperCard}>
      <h2 className="font-chalk text-2xl text-maroon">Pauze</h2>
      <p className="mt-1 text-[15px] leading-snug text-pretty">
        Het spel staat stil, de zandloper ook. Het gaat verder zodra iedereen
        aan tafel dat wil.
      </p>
      <button
        type="button"
        onClick={() => send({ type: "vote", kind: "resume", yes: true })}
        className={`${paperButton} mt-3 w-full`}
      >
        Speel verder
      </button>
    </section>
  );
}

/** Asks the table for a pause. */
export function PauseButton() {
  const table = useTables((s) => s.table);
  const send = useTables((s) => s.send);
  const playing =
    table?.phase === "playing" &&
    (table.game?.phase === "opening" || table.game?.phase === "playing");
  return (
    <button
      type="button"
      onClick={() => send({ type: "vote", kind: "pause", yes: true })}
      disabled={!playing || table?.vote != null}
      aria-label="Vraag een pauze"
      title="Vraag een pauze"
      className={`${outlineButton} px-3 disabled:pointer-events-none disabled:opacity-50`}
    >
      <PauseIcon />
    </button>
  );
}

/**
 * Leaves the table, after asking: during a game a grandmother takes your chair. A small modal
 * on paper; Esc or "Blijf" keeps you seated.
 */
export function LeaveTableButton({
  rowClassName,
}: {
  /** Draw it as a row with its name, as in the phone menu, instead of an icon button. */
  rowClassName?: string;
}) {
  const table = useTables((s) => s.table);
  const leave = useTables((s) => s.leave);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const over = table?.game?.phase === "match-over";
  const ask = () => (over ? leave() : ref.current?.showModal());

  const dialog = (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-md border-[6px] border-frame bg-card p-5 text-ink shadow-2xl backdrop:bg-black/60"
    >
      <h2 id={titleId} className="font-chalk text-2xl text-maroon">
        De tafel verlaten?
      </h2>
      <p className="mt-1 text-[15px] leading-snug text-pretty">
        Een oma neemt je stoel over, zodat de anderen verder kunnen spelen. Met
        de code kom je niet meer terug in dit spel.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            ref.current?.close();
            leave();
          }}
          className={paperButton}
        >
          Verlaat de tafel
        </button>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className={paperOutlineButton}
        >
          Blijf
        </button>
      </div>
    </dialog>
  );

  return (
    <>
      {rowClassName ? (
        <button type="button" onClick={ask} className={rowClassName}>
          <DoorIcon />
          Verlaat de tafel
        </button>
      ) : (
        <button
          type="button"
          onClick={ask}
          aria-label="Verlaat de tafel"
          title="Verlaat de tafel"
          className={`${outlineButton} px-3`}
        >
          <DoorIcon />
        </button>
      )}
      {/* In the body, so it still shows when the phone menu it was opened from closes. */}
      {createPortal(dialog, document.body)}
    </>
  );
}

/** While the connection is being restored, and whatever just went wrong. */
export function TableNotices() {
  const lost = useTables((s) => s.lost && s.table !== null);
  const problem = useTables((s) => s.problem);
  const game = useTables((s) => s.table?.gameId);
  const dismiss = useTables((s) => s.dismiss);

  useEffect(() => {
    if (!problem) return;
    const timer = setTimeout(dismiss, 6000);
    return () => clearTimeout(timer);
  }, [problem, dismiss]);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex flex-col items-center gap-2 px-3 sm:top-6">
      {lost && (
        <output className="animate-drop-in rounded-md bg-maroon px-4 py-2 font-body text-[15px] font-bold text-cream shadow-[0_3px_8px_rgb(0_0_0/0.45)]">
          Verbinding kwijt, opnieuw verbinden…
        </output>
      )}
      {problem && (
        <div
          role="alert"
          className="pointer-events-auto flex max-w-sm animate-slip-in items-start gap-3 rounded-sm bg-beermat py-2 pr-2 pl-4 text-[15px] leading-snug text-ink shadow-[0_3px_8px_rgb(0_0_0/0.45)] text-pretty"
        >
          <p className="py-0.5">{problemText(problem, game)}</p>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Melding sluiten"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-xl leading-none text-ink/70 hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-maroon"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
