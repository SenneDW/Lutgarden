import {
  type Card,
  type GameView,
  type LastMove,
  type Place,
  placesFor,
} from "@lutgarden/presidenten";
import type { ReactNode } from "react";
import { useMotion } from "../game/motion";
import { GRANDMOTHERS, usePresidentenProgress } from "../game/opponents";
import {
  beatenIn,
  chosenCards,
  type Refusal,
  usePresidenten,
} from "../game/presidenten/store";
import { useGame } from "../game/store";
import { useSeatSpots } from "../scene/seatSpots";
import { CardChips } from "./CardChip";
import {
  capital,
  cardsWord,
  Dots,
  joinNames,
  MatPrint,
  noteFade,
  PhoneMenu,
  SCORE_TEXT,
  ScoreLine,
  Tally,
  Total,
} from "./HudBits";
import { BookIcon, HomeIcon } from "./icons";
import { SettingsMenu } from "./SettingsMenu";
import {
  chalkboard,
  outlineButton,
  paperButton,
  paperOutlineButton,
  primaryButton,
} from "./styles";

/** The titles as the players see them. */
export const PLACE_NAMES: Record<Place, string> = {
  president: "president",
  vicepresident: "vicepresident",
  burger: "burger",
  vicefoet: "vicefoet",
  foet: "foet",
};

/** The current game's players, and which one is you; set on every render of the HUD. */
let names: readonly string[] = [];
let me = 0;

function nameOf(player: number): string {
  return player === me ? "jij" : (names[player] ?? `Speler ${player + 1}`);
}

/** The play to beat: the last play on the trick. */
function lastPlay(view: GameView): Card[] {
  const cards = view.trick.at(-1)?.cards ?? [];
  return cards.flatMap((c) => (c.face ? [c.face] : []));
}

/** One line about a turn, so you can follow what the grandmothers did. */
function lastMoveText(move: LastMove, view: GameView): ReactNode {
  const mine = move.player === me;
  const who = mine ? "Je" : nameOf(move.player);
  let text: ReactNode;
  if (move.kind === "pass") {
    text = `${who} past.`;
  } else if (move.kind === "timeout" && move.cards.length === 0) {
    text = `${who} was te laat en past.`;
  } else {
    text = (
      <>
        {who} legde <CardChips cards={move.cards} />.
      </>
    );
  }
  const extra: string[] = [];
  if (move.out) {
    const at = view.players[move.player]?.finishedAt ?? 0;
    const place = placesFor(view.players.length)[at] ?? "burger";
    extra.push(
      mine
        ? `Je bent uit, als ${PLACE_NAMES[place]}!`
        : `${capital(nameOf(move.player))} is uit, als ${PLACE_NAMES[place]}.`,
    );
  }
  if (move.cleared) extra.push("Iedereen paste: de stapel gaat weg.");
  if (extra.length === 0) return text;
  return (
    <>
      {text} {extra.join(" ")}
    </>
  );
}

/** At the start of a round: what you gave and got in the exchange, if anything. */
function exchangeText(view: GameView): ReactNode {
  const gave = view.exchange.find((x) => x.from === view.me);
  const got = view.exchange.find((x) => x.to === view.me);
  if (!gave || !got) return null;
  const faces = (cards: typeof gave.cards) =>
    cards.flatMap((c) => (c.face ? [c.face] : []));
  return (
    <>
      Ruil: je gaf <CardChips cards={faces(gave.cards)} /> aan {nameOf(gave.to)}{" "}
      en kreeg <CardChips cards={faces(got.cards)} />.
    </>
  );
}

function refusalText(view: GameView, refused: Refusal): ReactNode {
  if (refused === "not-a-play") {
    return "Die kaarten hebben niet dezelfde waarde. Alleen een 2 mag je bij andere kaarten leggen.";
  }
  if (refused === "wrong-count" && view.options.kind === "follow") {
    return `Je moet precies ${cardsWord(view.options.count)} leggen, of passen.`;
  }
  if (refused === "too-low") {
    return (
      <>
        Te laag: leg minstens zo hoog als <CardChips cards={lastPlay(view)} />,
        of pas.
      </>
    );
  }
  return null;
}

/** What you can do now, in a sentence. */
function statusText(
  view: GameView,
  selected: string[],
  dealing: boolean,
  exchanging: boolean,
  refused: Refusal,
): ReactNode {
  if (dealing) {
    return (
      <>
        {view.dealer === view.me ? "Je deelt" : `${nameOf(view.dealer)} deelt`}{" "}
        de kaarten
        <Dots />
      </>
    );
  }
  if (exchanging) {
    return (
      <>
        De president en de foet ruilen kaarten
        <Dots />
      </>
    );
  }
  const options = view.options;
  if (options.kind === "wait") {
    const out = view.players[view.me]?.finishedAt;
    const prefix =
      out !== null && out !== undefined
        ? `Je bent uit. ${capital(nameOf(view.current))}`
        : capital(nameOf(view.current));
    return (
      <>
        {prefix} denkt na
        <Dots />
      </>
    );
  }
  if (refused) return refusalText(view, refused);
  const chosen = chosenCards(view, selected);
  if (chosen.length > 0) {
    return (
      <>
        Je legt <CardChips cards={chosen} />.
      </>
    );
  }
  if (options.kind === "lead") {
    return "Jij begint de slag: leg één kaart, of meer kaarten van dezelfde waarde.";
  }
  return (
    <>
      Leg {cardsWord(options.count)} die minstens zo hoog{" "}
      {options.count === 1 ? "is" : "zijn"} als{" "}
      <CardChips cards={lastPlay(view)} />, of pas.
    </>
  );
}

function TurnControls() {
  const view = usePresidenten((s) => s.view);
  const selected = usePresidenten((s) => s.selected);
  const refused = usePresidenten((s) => s.refused);
  const exchanging = usePresidenten((s) => s.exchangePending);
  const playSelection = usePresidenten((s) => s.playSelection);
  const clearSelection = usePresidenten((s) => s.clearSelection);
  const pass = usePresidenten((s) => s.pass);
  const dealing = useMotion((s) => s.dealing);
  const kind = dealing || exchanging ? "wait" : view.options.kind;
  const statusKey = dealing
    ? "deal"
    : `${view.turn}-${kind}-${Math.min(selected.length, 2)}-${refused}`;

  return (
    <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
      <p
        aria-live="polite"
        className={`${chalkboard} max-w-xl border-[5px] px-4 py-1.5 text-center font-chalk text-[15px] leading-snug text-chalk text-balance sm:text-[17px]`}
      >
        <span key={statusKey} className="inline-block animate-fade-in">
          {statusText(view, selected, dealing, exchanging, refused)}
        </span>
      </p>
      {kind !== "wait" && (selected.length > 0 || kind === "follow") && (
        <div className="flex shrink-0 animate-pop-in flex-wrap justify-center gap-3">
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => playSelection()}
              className={primaryButton}
            >
              Leg {cardsWord(selected.length)}
            </button>
          )}
          {kind === "follow" && (
            <button
              type="button"
              onClick={() => pass()}
              className={selected.length > 0 ? outlineButton : primaryButton}
            >
              Pas
            </button>
          )}
          {selected.length > 0 && (
            <button
              type="button"
              onClick={clearSelection}
              className={outlineButton}
            >
              Wis keuze
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The end of a match: who won and which grandmothers you beat, and who is left. */
function verdictOf(view: GameView, beatenBefore: readonly string[]): string[] {
  const totals = view.players.map((p) => p.score);
  const best = Math.max(...totals);
  const leaders = totals.flatMap((t, i) => (t === best ? [i] : []));
  const lines: string[] = [];
  if (leaders.length > 1) {
    lines.push(
      `Gelijkspel: ${joinNames(leaders.map(nameOf))} hebben elk ${best} punten.`,
    );
  } else if (leaders[0] === view.me) {
    lines.push(`Jij wint met ${best} punten.`);
  } else {
    lines.push(`${capital(nameOf(leaders[0] ?? 0))} wint met ${best} punten.`);
  }
  const beaten = beatenIn(view);
  if (beaten.length > 0) lines.push(`Je hebt ${joinNames(beaten)} verslagen.`);
  const all = new Set([...beatenBefore, ...beaten]);
  const left = GRANDMOTHERS.filter((g) => !all.has(g));
  if (left.length === 0 && beaten.length > 0) {
    lines.push("Daarmee heb je alle vier de oma's verslagen!");
  } else if (left.length > 0) {
    lines.push(`Nog te verslaan: ${joinNames(left)}.`);
  }
  return lines;
}

/** The finishing order after a round, with titles and points, and the next step. */
function RoundSummary() {
  const view = usePresidenten((s) => s.view);
  const nextRound = usePresidenten((s) => s.nextRound);
  const rematch = usePresidenten((s) => s.rematch);
  const goHome = useGame((s) => s.goHome);
  const beaten = usePresidentenProgress((s) => s.beaten);
  const result = view.lastRound;
  if (!result) return null;

  const matchOver = view.phase === "match-over";
  const thisMatch: string[] = beatenIn(view);
  const verdict = matchOver
    ? verdictOf(
        view,
        beaten.filter((g) => !thisMatch.includes(g)),
      )
    : [];
  const titles = placesFor(view.players.length);

  return (
    <section
      aria-live="polite"
      className="pointer-events-auto w-full max-w-sm animate-pop-in rounded-md border border-card-edge bg-card p-4 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.5)] [animation-delay:450ms] sm:p-5"
    >
      <h2 className="font-chalk text-2xl text-maroon">
        {matchOver ? "Het spel is voorbij" : `Ronde ${view.round} is voorbij`}
      </h2>
      <p className="mt-1 text-[15px] leading-snug text-pretty">
        Wie eerst uit is, krijgt de meeste punten.{" "}
        {matchOver
          ? `Iemand heeft ${view.scoreTarget} punten, dus het spel stopt.`
          : `Het spel gaat door tot iemand ${view.scoreTarget} punten heeft. De titels tellen in de volgende ronde: de foet geeft de twee beste kaarten aan de president.`}
      </p>
      <table className="mt-3 w-full text-[15px] tabular-nums">
        <thead>
          <tr className="text-left text-xs text-ink/60">
            <th className="font-normal">Speler</th>
            <th className="font-normal">Titel</th>
            <th className="text-right font-normal">Ronde</th>
            <th className="text-right font-normal">Totaal</th>
          </tr>
        </thead>
        <tbody>
          {result.order.map((player, place) => {
            const p = view.players[player];
            if (!p) return null;
            const points = result.points[player] ?? 0;
            return (
              <tr key={p.name} className="border-t border-dashed border-ink/25">
                <td className="py-0.5 font-bold">{p.name}</td>
                <td className="py-0.5">
                  {capital(PLACE_NAMES[titles[place] ?? "burger"])}
                </td>
                <td className="py-0.5 text-right font-pencil text-[28px] leading-none text-pencil">
                  +{points}
                </td>
                <td className="py-0.5 text-right font-pencil text-[36px] leading-none text-ink">
                  <Total score={p.score} points={points} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {verdict.length > 0 && (
        <div className="mt-2 space-y-0.5 text-pretty">
          {verdict.map((line, i) => (
            <p key={line} className={i === 0 ? "font-bold" : undefined}>
              {line}
            </p>
          ))}
        </div>
      )}
      {matchOver ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={rematch} className={paperButton}>
            Nog een spel
          </button>
          <button type="button" onClick={goHome} className={paperOutlineButton}>
            Andere oma's
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={nextRound}
          className={`${paperButton} mt-4 w-full`}
        >
          Volgende ronde
        </button>
      )}
    </section>
  );
}

/** The points pencilled on a printed beer mat, with a tally of the rounds. */
function BeerMat({ className = "" }: { className?: string }) {
  const view = usePresidenten((s) => s.view);
  const scores = view.players.map((p) => `${p.name} ${p.score}`).join(", ");
  const label = `Punten: ${scores}. Het spel stopt bij ${view.scoreTarget}.`;
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative size-24 shrink-0 animate-mat-in motion-reduce:-rotate-8 rounded-full bg-beermat bg-[radial-gradient(circle_at_38%_30%,rgb(255_255_255/0.45),transparent_62%)] text-pencil shadow-[0_3px_8px_rgb(0_0_0/0.5),inset_0_0_0_1.5px_rgb(110_80_40/0.28),inset_0_-3px_6px_rgb(110_80_40/0.12)] [animation-delay:200ms] sm:size-44 ${className}`}
    >
      <MatPrint limit={view.scoreTarget} title="PUNTEN" />
      <div className="absolute inset-x-[19%] top-[28%] bottom-[21%] flex flex-col items-center justify-center">
        <p
          className={`grid grid-cols-[auto_auto] items-baseline gap-x-1.5 font-pencil leading-[0.95] tabular-nums sm:gap-x-2.5 ${SCORE_TEXT[view.players.length] ?? SCORE_TEXT[4]}`}
        >
          {view.players.map((p) => (
            <ScoreLine key={p.name} name={p.name} score={p.score} />
          ))}
        </p>
        <div className="hidden sm:block">
          <Tally count={view.round} />
        </div>
      </div>
    </div>
  );
}

/**
 * A name tag at every other player's seat: the name, the title from the last round, and how
 * many cards they hold, or that they passed or are out.
 */
function SeatTags() {
  const view = usePresidenten((s) => s.view);
  const exchanging = usePresidenten((s) => s.exchangePending);
  const spots = useSeatSpots((s) => s.spots);
  const dealing = useMotion((s) => s.dealing);
  const inPlay = view.phase === "playing";
  const titles = placesFor(view.players.length);
  return (
    <ul aria-label="Aan tafel" className="absolute inset-0">
      {view.players.map((p, i) => {
        const spot = spots[i];
        if (i === view.me || !spot) return null;
        const turn = inPlay && !dealing && !exchanging && view.current === i;
        let note: string | null = null;
        if (inPlay && p.finishedAt !== null) {
          note = `uit: ${PLACE_NAMES[titles[p.finishedAt] ?? "burger"]}`;
        } else if (inPlay) {
          note = `${cardsWord(p.hand.length)}${p.passed ? " · past" : ""}`;
        }
        return (
          <li
            key={p.name}
            aria-current={turn ? "true" : undefined}
            style={{ left: spot.x, top: spot.y }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 animate-fade-in rounded-md border-2 px-2.5 py-0.5 text-center whitespace-nowrap shadow-[0_2px_6px_rgb(0_0_0/0.45)] transition-colors motion-reduce:transition-none ${
              turn
                ? "border-beermat bg-beermat text-maroon"
                : "border-frame bg-chalkboard text-chalk"
            } ${p.passed && inPlay ? "opacity-75" : ""}`}
          >
            <span className="block font-chalk text-[15px] leading-tight sm:text-lg">
              {p.name}
            </span>
            {p.place && (
              <span className="block text-[11px] leading-tight font-bold sm:text-xs">
                {capital(PLACE_NAMES[p.place])}
              </span>
            )}
            {note && (
              <span className="block text-[11px] leading-tight opacity-85 sm:text-xs">
                {note}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Everything of Presidenten that isn't on the table: plain HTML on top of the 3D view. */
export function PresidentenHud({ onOpenRules }: { onOpenRules: () => void }) {
  const view = usePresidenten((s) => s.view);
  const recent = usePresidenten((s) => s.recent);
  const exchanging = usePresidenten((s) => s.exchangePending);
  const dealing = useMotion((s) => s.dealing);
  const goHome = useGame((s) => s.goHome);
  const roundDone = view.phase === "round-over" || view.phase === "match-over";
  names = view.players.map((p) => p.name);
  me = view.me;
  const myPlace = view.players[view.me]?.place ?? null;
  // The exchange stays in view until the first trick is cleared.
  const exchange =
    !dealing && !exchanging && view.cleared.length === 0
      ? exchangeText(view)
      : null;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-6">
      <SeatTags />
      <header className="relative flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div
            className={`${chalkboard} animate-drop-in border-4 px-2.5 py-1 sm:border-8 sm:px-5 sm:py-2`}
          >
            <h1 className="sr-only font-chalk text-3xl leading-tight text-chalk sm:not-sr-only sm:block">
              Presidenten
            </h1>
            <p className="font-chalk text-base leading-tight text-chalk sm:text-sm sm:text-chalk/80">
              Ronde {view.round} · tot {view.scoreTarget}
              <span className="hidden sm:inline"> punten</span>
            </p>
            {myPlace && (
              <p className="font-chalk text-sm leading-tight text-beermat">
                Jij bent {PLACE_NAMES[myPlace]}
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-col items-end gap-4">
            <div className="flex items-start gap-2 sm:hidden">
              <BeerMat className="flex" />
              <div className="animate-drop-in [animation-delay:80ms]">
                <PhoneMenu
                  together={false}
                  onHome={goHome}
                  onOpenRules={onOpenRules}
                />
              </div>
            </div>
            <nav
              aria-label="Spel"
              className="hidden animate-drop-in gap-2 [animation-delay:80ms] sm:flex"
            >
              <button
                type="button"
                onClick={goHome}
                aria-label="Menu"
                title="Menu"
                className={`${outlineButton} px-3`}
              >
                <HomeIcon />
              </button>
              <button
                type="button"
                onClick={onOpenRules}
                aria-label="Spelregels"
                title="Spelregels"
                className={`${outlineButton} px-3`}
              >
                <BookIcon />
              </button>
              <SettingsMenu />
            </nav>
            <BeerMat className="hidden sm:mr-4 sm:flex" />
          </div>
        </div>
        {!roundDone && (exchange || recent.length > 0) && (
          <ol
            aria-label="Vorige zetten"
            className="flex flex-col items-start gap-1.5"
          >
            {exchange && (
              <li className="max-w-xs animate-slip-in rounded-sm bg-card px-3 py-1.5 text-sm leading-snug text-ink shadow-[0_2px_6px_rgb(0_0_0/0.4)] text-pretty sm:max-w-sm">
                {exchange}
              </li>
            )}
            {recent.map(({ turn, move }, i) => (
              <li
                key={turn}
                className={`max-w-xs animate-slip-in rounded-sm bg-beermat px-3 py-1.5 text-sm leading-snug text-ink shadow-[0_2px_6px_rgb(0_0_0/0.4)] text-pretty sm:max-w-sm ${i % 2 === 0 ? "-rotate-1" : "rotate-[0.6deg]"} ${noteFade(i, recent.length, view.players.length)}`}
              >
                {lastMoveText(move, view)}
              </li>
            ))}
          </ol>
        )}
      </header>

      <footer className="relative flex flex-col items-center gap-2.5 pb-[env(safe-area-inset-bottom)]">
        {roundDone ? <RoundSummary /> : <TurnControls />}
      </footer>
    </div>
  );
}
