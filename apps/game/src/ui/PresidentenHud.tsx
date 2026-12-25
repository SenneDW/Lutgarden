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
import { useTables } from "../game/tables";
import { useSeatSpots } from "../scene/seatSpots";
import { CardChips } from "./CardChip";
import {
  BeerMat,
  capital,
  cardsWord,
  Dots,
  joinNames,
  noteFade,
  PhoneMenu,
  scoreCardPlace,
  Total,
} from "./HudBits";
import { BookIcon, HomeIcon, SortIcon } from "./icons";
import { SettingsMenu } from "./SettingsMenu";
import {
  chalkboard,
  outlineButton,
  paperButton,
  paperOutlineButton,
  primaryButton,
} from "./styles";
import {
  chairNote,
  LeaveTableButton,
  PauseButton,
  PauseCard,
  TableVote,
  TurnClock,
} from "./TableBits";
import { TableRoundButtons } from "./TableRound";

/** The titles as the players see them. */
export const PLACE_NAMES: Record<Place, string> = {
  president: "president",
  vicepresident: "vicepresident",
  burger: "burger",
  vicestront: "vicestront",
  stront: "grote stront",
};

/** The current game's players, and which one is you; set on every render of the HUD. */
let names: readonly string[] = [];
let me = 0;

function nameOf(player: number): string {
  return player === me ? "jij" : (names[player] ?? `Speler ${player + 1}`);
}

/** The same after a word like "aan" or "voor". */
const toName = (player: number) => (player === me ? "jou" : nameOf(player));

/** The play to beat: the last play on the trick. */
function lastPlay(view: GameView): Card[] {
  const cards = view.trick.at(-1)?.cards ?? [];
  return cards.flatMap((c) => (c.face ? [c.face] : []));
}

/** One line about a turn, so you can follow what the others did. */
function lastMoveText(move: LastMove, view: GameView): ReactNode {
  const mine = move.player === me;
  const who = mine ? "Je" : nameOf(move.player);
  let text: ReactNode;
  if (move.kind === "pass") {
    text = `${who} past.`;
  } else if (move.kind === "timeout" && move.cards.length === 0) {
    text = `${who} was te laat en past.`;
  } else if (move.kind === "timeout") {
    text = (
      <>
        {who} was te laat en legde de laagste kaart:{" "}
        <CardChips cards={move.cards} />.
      </>
    );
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
  if (move.cleared) {
    extra.push(
      move.cards.length > 0
        ? "Daar kan niemand boven: de stapel gaat weg."
        : "Iedereen paste: de stapel gaat weg.",
    );
  }
  if (extra.length === 0) return text;
  return (
    <>
      {text} {extra.join(" ")}
    </>
  );
}

/** Who chooses the cards to give away now, how many, and for whom. */
function giverOf(view: GameView) {
  const seatOf = (place: Place) =>
    view.players.findIndex((p) => p.place === place);
  const first = view.players[view.current]?.place === "president";
  return {
    from: view.current,
    to: seatOf(first ? "stront" : "vicestront"),
    what: first ? "twee kaarten" : "een kaart",
  };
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
  if (refused === "joker-alone") {
    return "Een joker leg je altijd alleen: eentje slaat alles.";
  }
  if (refused === "twos-alone") {
    return "Een 2 leg je altijd bij een andere kaart, tenzij je alleen nog 2's hebt.";
  }
  if (refused === "wrong-count" && view.options.kind === "give") {
    return `Je moet precies ${cardsWord(view.options.count)} geven.`;
  }
  if (refused === "wrong-count" && view.options.kind === "follow") {
    return `Je moet minstens ${cardsWord(view.options.count)} leggen, of passen.`;
  }
  if (refused === "too-low") {
    return (
      <>
        Te laag: leg hoger dan <CardChips cards={lastPlay(view)} />, of pas.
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
        De kaarten worden geruild
        <Dots />
      </>
    );
  }
  const options = view.options;
  if (options.kind === "wait" && view.phase === "exchange") {
    const { from, to, what } = giverOf(view);
    return (
      <>
        {capital(nameOf(from))} kiest {what} voor {toName(to)}
        <Dots />
      </>
    );
  }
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
  if (options.kind === "give") {
    const to = nameOf(options.to);
    if (chosen.length > 0) {
      return (
        <>
          Je geeft <CardChips cards={chosen} /> aan {to}.
          {chosen.length < options.count && " Kies er nog één."}
        </>
      );
    }
    return options.count === 1
      ? `Kies een kaart voor ${to}. Je krijgt de beste kaart van ${to} terug.`
      : `Kies twee kaarten voor ${to}. Je krijgt de twee beste van ${to} terug.`;
  }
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
      Leg minstens {cardsWord(options.count)} hoger dan{" "}
      <CardChips cards={lastPlay(view)} />, of pas.
    </>
  );
}

/**
 * Puts your hand in order, at the right just above the turn message. The cards are dealt as
 * they come, so it is there until you have used it, every round again.
 */
function SortButton() {
  const sorted = usePresidenten((s) => s.sorted);
  const sortHand = usePresidenten((s) => s.sortHand);
  const exchanging = usePresidenten((s) => s.exchangePending);
  const cards = usePresidenten((s) => s.view.players[s.view.me]?.hand.length);
  const dealing = useMotion((s) => s.dealing);
  if (sorted || dealing || exchanging || !cards || cards < 2) return null;
  return (
    <button
      type="button"
      onClick={sortHand}
      className={`${outlineButton} absolute right-0 bottom-full mb-2 animate-drop-in`}
    >
      <SortIcon />
      Sorteer je kaarten
    </button>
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
  // Cards to give away go all at once.
  const ready =
    selected.length > 0 &&
    (view.options.kind !== "give" || selected.length === view.options.count);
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
          {ready && (
            <button
              type="button"
              onClick={() => playSelection()}
              className={primaryButton}
            >
              {kind === "give" ? "Geef" : "Leg"} {cardsWord(selected.length)}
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

/**
 * The end of a match: who won and, against the grandmothers here, which of them you beat and
 * who is left.
 */
function verdictOf(
  view: GameView,
  beatenBefore: readonly string[],
  together: boolean,
): string[] {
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
  if (together) return lines;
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
  const together = usePresidenten((s) => s.remote);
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
        together,
      )
    : [];
  const titles = placesFor(view.players.length);

  return (
    <section
      aria-live="polite"
      className={`${scoreCardPlace} pointer-events-auto animate-pop-in rounded-md border border-card-edge bg-card p-4 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.5)] [animation-delay:450ms] sm:p-5`}
    >
      <h2 className="font-chalk text-2xl text-maroon">
        {matchOver ? "Het spel is voorbij" : `Ronde ${view.round} is voorbij`}
      </h2>
      <p className="mt-1 text-[15px] leading-snug text-pretty">
        Wie eerst uit is, krijgt de meeste punten.{" "}
        {matchOver
          ? `Iemand heeft ${view.scoreTarget} punten, dus het spel stopt.`
          : `Het spel gaat door tot iemand ${view.scoreTarget} punten heeft. De titels tellen in de volgende ronde: de grote stront geeft de twee beste kaarten aan de president, en die kiest wat de grote stront terugkrijgt.`}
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
      {together ? (
        <TableRoundButtons matchOver={matchOver} />
      ) : matchOver ? (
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

/**
 * A name tag at every other player's seat: the name, the title from the last round, and how
 * many cards they hold, or that they passed or are out. At a table it also says when someone
 * is away, or when a grandmother plays for them.
 */
function SeatTags() {
  const view = usePresidenten((s) => s.view);
  const exchanging = usePresidenten((s) => s.exchangePending);
  const chairs = useTables((s) => s.table?.chairs);
  const spots = useSeatSpots((s) => s.spots);
  const dealing = useMotion((s) => s.dealing);
  const inPlay = view.phase === "playing" || view.phase === "exchange";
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
        const away = chairNote(chairs?.[i]);
        return (
          <li
            key={p.name}
            aria-current={turn ? "true" : undefined}
            style={{ left: spot.x, top: spot.y }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 animate-fade-in rounded-md border-2 px-2.5 py-0.5 text-center whitespace-nowrap shadow-[0_2px_6px_rgb(0_0_0/0.45)] transition-colors motion-reduce:transition-none ${
              turn
                ? "border-beermat bg-beermat text-maroon"
                : "border-chalk/60 bg-chalkboard text-chalk"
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
            {away && (
              <span className="block text-[11px] leading-tight italic opacity-85 sm:text-xs">
                {away}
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
  const together = usePresidenten((s) => s.remote);
  const paused = useTables((s) => s.table?.phase === "paused");
  const dealing = useMotion((s) => s.dealing);
  const goHome = useGame((s) => s.goHome);
  const roundDone = view.phase === "round-over" || view.phase === "match-over";
  names = view.players.map((p) => p.name);
  me = view.me;
  const mat = {
    players: view.players,
    round: view.round,
    limit: view.scoreTarget,
    title: "PUNTEN",
    label: "Punten",
  };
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
            <p className="font-chalk text-base leading-tight text-chalk sm:font-body sm:text-[15px] sm:font-bold sm:text-chalk/85">
              Ronde {view.round} · tot {view.scoreTarget}
              <span className="hidden sm:inline"> punten</span>
            </p>
            {myPlace && (
              <p className="font-chalk text-sm leading-tight text-beermat sm:font-body sm:text-[15px] sm:font-bold">
                Jij bent {PLACE_NAMES[myPlace]}
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-col items-end gap-4">
            <div className="flex items-start gap-2 sm:hidden">
              <BeerMat {...mat} />
              <div className="animate-drop-in [animation-delay:80ms]">
                <PhoneMenu
                  together={together}
                  onHome={goHome}
                  onOpenRules={onOpenRules}
                />
              </div>
            </div>
            <nav
              aria-label="Spel"
              className="hidden animate-drop-in gap-2 [animation-delay:80ms] sm:flex"
            >
              {together ? (
                <LeaveTableButton />
              ) : (
                <button
                  type="button"
                  onClick={goHome}
                  aria-label="Menu"
                  title="Menu"
                  className={`${outlineButton} px-3`}
                >
                  <HomeIcon />
                </button>
              )}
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
            <BeerMat {...mat} className="hidden sm:mr-4 sm:flex" />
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
        {roundDone ? (
          <RoundSummary />
        ) : paused ? (
          <PauseCard />
        ) : (
          <>
            <SortButton />
            {together && <TableVote />}
            {together && (
              <div className="flex items-center gap-2">
                <PauseButton />
                <TurnClock />
              </div>
            )}
            <TurnControls />
          </>
        )}
      </footer>
    </div>
  );
}
