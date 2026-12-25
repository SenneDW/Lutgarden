import {
  type GameView,
  isRedQueen,
  jumpPenalty,
  type LastMove,
  MAX_ROUND_POINTS,
  RED_QUEEN_DRAW,
} from "@lutgarden/engine";
import { type ReactNode, useId } from "react";
import { useMotion } from "../game/motion";
import { beatenIn, GRANDMOTHERS, useProgress } from "../game/opponents";
import {
  isJump,
  selectableCards,
  selectedCards,
  topCard,
} from "../game/selection";
import { useSettings } from "../game/settings";
import { useGame, useHard } from "../game/store";
import { useTables } from "../game/tables";
import { useSeatSpots } from "../scene/seatSpots";
import { CardChip, CardChips } from "./CardChip";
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
import { BookIcon, HomeIcon } from "./icons";
import { JumpReason } from "./JumpReason";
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

/** The current game's players by number, and which one is you; set on every render of the HUD. */
let names: readonly string[] = [];
let me = 0;

function nameOf(player: number): string {
  return player === me ? "jij" : (names[player] ?? `Speler ${player + 1}`);
}

/** One line about the previous turn, so you can follow what the grandmothers did. */
function lastMoveText(move: LastMove): ReactNode {
  const mine = move.player === me;
  const who = mine ? "Je" : nameOf(move.player);
  let text: ReactNode;
  if (move.kind === "redeal") {
    text = "Niemand kon openen, dus de kaarten zijn opnieuw gedeeld.";
  } else if (move.kind === "timeout") {
    text =
      move.drew > 0
        ? `${who} was te laat en nam een kaart.`
        : `${who} was te laat; er waren geen kaarten meer om te nemen.`;
  } else if (move.kind === "pass") {
    text = `${who} kon niet openen.`;
  } else if (move.kind === "play") {
    text = (
      <>
        {who} legde <CardChips cards={move.cards} />.
      </>
    );
  } else {
    const [card] = move.cards;
    // A mistake in hard mode: the first card didn't fit, so it became a jump.
    text = (
      <>
        {move.mistake && "Dat paste niet: "}
        {move.mistake ? who.toLowerCase() : who} sprong met{" "}
        {card && <CardChip card={card} />}
        {move.drew > 0 ? (
          <>
            {" "}
            en trok {cardsWord(move.drew, "strafkaart")}
            {card && move.onto && <JumpReason card={card} onto={move.onto} />}.
          </>
        ) : (
          "; er waren geen kaarten meer om te trekken."
        )}
      </>
    );
  }
  const forced = move.forced;
  if (!forced || forced.count === 0) return text;
  const queens = move.cards.filter(isRedQueen).length;
  return (
    <>
      {text} {capital(nameOf(forced.player))} moest {cardsWord(forced.count)}{" "}
      trekken door de rode {queens === 1 ? "dame" : "dames"}.
    </>
  );
}

/**
 * The turn message in hard mode: what you chose and what you can do with it, but never which
 * cards fit or whether any does.
 */
function hardStatusText(
  view: GameView,
  selected: string[],
  refused: boolean,
): ReactNode {
  const chosen = selectedCards(view, selected);
  if (refused && chosen.length > 0) {
    return (
      <>
        <CardChips cards={chosen} /> {chosen.length === 1 ? "past" : "passen"}{" "}
        niet op de startkaart. Kies andere kaarten, of pas als je niet kan
        openen.
      </>
    );
  }
  if (chosen.length === 0) {
    return view.phase === "opening"
      ? "Jij mag openen: kies je kaarten, of pas als je niet kan openen."
      : "Jouw beurt: kies de kaarten die je legt, of één kaart om mee te springen.";
  }
  if (chosen.length === 1 && view.phase === "playing") {
    return (
      <>
        Je kiest <CardChips cards={chosen} />. Leg hem op de stapel, of kies nog
        een kaart. Past hij niet, dan spring je ermee.
      </>
    );
  }
  return (
    <>
      Je legt <CardChips cards={chosen} />. Kies nog een kaart, of leg ze op de
      stapel.
    </>
  );
}

/** What you can do now, in a sentence. */
function statusText(
  view: GameView,
  selected: string[],
  dealing: boolean,
  hard: boolean,
  refused = false,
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
  const options = view.options;
  const chosen = selectedCards(view, selected);
  if (options.kind === "wait") {
    return (
      <>
        {nameOf(view.current)} denkt na
        <Dots />
      </>
    );
  }

  if (hard) return hardStatusText(view, selected, refused);

  if (options.kind === "pass") {
    return "Geen enkele kaart past op de startkaart: geef de beurt door.";
  }

  const top = topCard(view);
  const [card] = chosen;
  if (card && top && isJump(view, selected)) {
    const next = capital(nameOf((view.me + 1) % view.players.length));
    return (
      <>
        Spring met <CardChip card={card} />: je trekt{" "}
        {cardsWord(jumpPenalty(top, card), "strafkaart")}
        {options.kind === "play" ? " en houdt je dame." : "."}
        {isRedQueen(card) && ` ${next} moet er ${RED_QUEEN_DRAW} trekken.`}
      </>
    );
  }
  if (options.kind === "jump") {
    return "Niets past: kies een kaart om mee te springen.";
  }

  if (chosen.length === 0) {
    if (options.canJump) {
      return "Alleen een zwarte dame past: leg haar, of spring met een andere kaart om haar te houden.";
    }
    const begin = view.phase === "opening" ? "Jij mag openen" : "Jouw beurt";
    return `${begin}: kies je kaarten in de volgorde waarin je ze legt.`;
  }
  if (selectableCards(view, selected).size === 0) {
    return (
      <>
        Je legt <CardChips cards={chosen} />. Er past niets meer bij.
      </>
    );
  }
  return (
    <>
      Je legt <CardChips cards={chosen} />. Kies nog een kaart, of leg ze op de
      stapel.
    </>
  );
}

const SORTS = [
  { sort: "suit", label: "Kleur" },
  { sort: "rank", label: "Waarde" },
] as const;

/**
 * How your hand is sorted: by suit for straights, by rank for doubles. Two radio buttons drawn
 * as one switch, at the right just above the turn message, so it says what it does.
 */
function SortChoice() {
  const handSort = useSettings((s) => s.handSort);
  const toggleHandSort = useSettings((s) => s.toggleHandSort);
  const name = useId();
  return (
    <fieldset className="pointer-events-auto absolute right-0 bottom-full mb-2 flex animate-drop-in items-center gap-2 font-body text-sm text-cream">
      <legend className="sr-only">Sorteer je kaarten op</legend>
      <span
        aria-hidden="true"
        className="font-bold [text-shadow:0_1px_3px_rgb(0_0_0/0.7)]"
      >
        Sorteer op
      </span>
      <span className="flex rounded-full border-2 border-cream/80 bg-wood-dark/70 p-0.5">
        {SORTS.map((s) => (
          <label
            key={s.sort}
            className={`flex min-h-8 cursor-pointer items-center rounded-full px-3 font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cream ${handSort === s.sort ? "bg-cream text-wood-dark" : "hover:bg-cream/10"}`}
          >
            <input
              type="radio"
              name={name}
              value={s.sort}
              checked={handSort === s.sort}
              onChange={() => {
                if (handSort !== s.sort) toggleHandSort();
              }}
              className="sr-only"
            />
            {s.label}
          </label>
        ))}
      </span>
    </fieldset>
  );
}

function TurnControls() {
  const view = useGame((s) => s.view);
  const selected = useGame((s) => s.selected);
  const playSelection = useGame((s) => s.playSelection);
  const clearSelection = useGame((s) => s.clearSelection);
  const pass = useGame((s) => s.pass);
  const refused = useGame((s) => s.openingRefused);
  const hard = useHard();
  const dealing = useMotion((s) => s.dealing);
  const kind = dealing ? "wait" : view.options.kind;
  const jumping = isJump(view, selected);
  const statusKey = dealing
    ? "deal"
    : `${view.turn}-${kind}-${Math.min(selected.length, 2)}-${refused}`;
  // Hard mode doesn't say whether you can open: passing is always offered while opening.
  const canPass = hard
    ? kind !== "wait" && view.phase === "opening" && selected.length === 0
    : kind === "pass";

  // Side by side on wider screens, so the message and buttons take as little height as can be.
  return (
    <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
      <div className="flex items-center gap-2 sm:gap-3">
        <p
          aria-live="polite"
          className={`${chalkboard} max-w-xl border-[5px] px-4 py-1.5 text-center font-chalk text-[15px] leading-snug text-chalk text-balance sm:text-[17px]`}
        >
          <span key={statusKey} className="inline-block animate-fade-in">
            {statusText(view, selected, dealing, hard, refused)}
          </span>
        </p>
      </div>
      {(canPass || (kind !== "wait" && selected.length > 0)) && (
        <div className="flex shrink-0 animate-pop-in flex-wrap justify-center gap-3">
          {canPass && (
            <button
              type="button"
              onClick={pass}
              className={hard ? outlineButton : primaryButton}
            >
              Ik kan niet openen
            </button>
          )}
          {selected.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => playSelection()}
                className={primaryButton}
              >
                {jumping && !hard
                  ? "Spring"
                  : `Leg ${cardsWord(selected.length)}`}
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className={outlineButton}
              >
                Wis keuze
              </button>
            </>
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
  const best = Math.min(...totals);
  const leaders = totals.flatMap((t, i) => (t === best ? [i] : []));
  const lines: string[] = [];
  if (leaders.length > 1) {
    lines.push(
      `Gelijkspel: ${joinNames(leaders.map(nameOf))} hebben elk ${best} strafpunten.`,
    );
  } else if (leaders[0] === view.me) {
    lines.push(`Jij wint met ${best} strafpunten.`);
  } else {
    lines.push(
      `${capital(nameOf(leaders[0] ?? 0))} wint met ${best} strafpunten.`,
    );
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

/** The score after a round, on a paper card, with the button for the next one. */
function RoundSummary() {
  const view = useGame((s) => s.view);
  const together = useGame((s) => s.mode === "table");
  const nextRound = useGame((s) => s.nextRound);
  const rematch = useGame((s) => s.rematch);
  const goHome = useGame((s) => s.goHome);
  const beaten = useProgress((s) => s.beaten);
  const result = view.lastRound;
  if (!result) return null;

  const matchOver = view.phase === "match-over";
  // The progress already counts this match: leave it out to know who was beaten before.
  const thisMatch: string[] = beatenIn(view);
  const verdict = matchOver
    ? verdictOf(
        view,
        beaten.filter((g) => !thisMatch.includes(g)),
        together,
      )
    : [];
  const limit = view.scoreLimit;
  const over = view.players.flatMap((p, i) => (p.score >= limit ? [i] : []));
  let limitLine = `Het spel gaat door tot iemand ${limit} strafpunten heeft.`;
  if (over.length > 0) {
    const verb =
      over.length > 1 ? "hebben" : over[0] === view.me ? "hebt" : "heeft";
    limitLine = `${capital(joinNames(over.map(nameOf)))} ${verb} ${limit} strafpunten of meer, dus het spel stopt.`;
  }

  return (
    <section
      aria-live="polite"
      className={`${scoreCardPlace} pointer-events-auto animate-pop-in rounded-md border border-card-edge bg-card p-4 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.5)] [animation-delay:450ms] sm:p-5`}
    >
      <h2 className="font-chalk text-2xl text-maroon">
        {matchOver ? "Het spel is voorbij" : `Ronde ${view.round} is voorbij`}
      </h2>
      <p className="mt-1 text-[15px] leading-snug text-pretty">
        {result.winner === view.me
          ? "Jij hebt"
          : `${nameOf(result.winner)} heeft`}{" "}
        als eerste geen kaarten meer. De kaarten die nog in je hand zitten,
        tellen als strafpunten. {limitLine}
      </p>
      <table className="mt-3 w-full text-[15px] tabular-nums">
        <thead>
          <tr className="text-left text-xs text-ink/60">
            <th className="font-normal">Speler</th>
            <th className="text-right font-normal">Deze ronde</th>
            <th className="text-right font-normal">Totaal</th>
          </tr>
        </thead>
        <tbody>
          {view.players.map((p, i) => (
            <tr key={p.name} className="border-t border-dashed border-ink/25">
              <td className="py-0.5 font-bold">{p.name}</td>
              <td className="py-0.5 text-right font-pencil text-[28px] leading-none text-pencil">
                +{result.points[i] ?? 0}
                {(result.points[i] ?? 0) >= MAX_ROUND_POINTS && (
                  // One round never costs more: say so, or a capped hand looks wrongly counted.
                  <span className="ml-1 align-middle font-body text-xs text-ink/60">
                    max
                  </span>
                )}
              </td>
              <td className="py-0.5 text-right font-pencil text-[36px] leading-none text-ink">
                <Total score={p.score} points={result.points[i] ?? 0} />
              </td>
            </tr>
          ))}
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
 * A name tag on the table at every other player's seat, with how many cards they hold. At a
 * table it also says when someone is away, or when a grandmother plays for them.
 */
function SeatTags() {
  const view = useGame((s) => s.view);
  const chairs = useTables((s) => s.table?.chairs);
  const spots = useSeatSpots((s) => s.spots);
  const dealing = useMotion((s) => s.dealing);
  const inPlay = view.phase === "opening" || view.phase === "playing";
  return (
    <ul aria-label="Aan tafel" className="absolute inset-0">
      {view.players.map((p, i) => {
        const spot = spots[i];
        if (i === view.me || !spot) return null;
        const turn = inPlay && !dealing && view.current === i;
        const note = chairNote(chairs?.[i]);
        return (
          <li
            key={p.name}
            aria-current={turn ? "true" : undefined}
            style={{ left: spot.x, top: spot.y }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 animate-fade-in rounded-md border-2 px-2.5 py-0.5 text-center whitespace-nowrap shadow-[0_2px_6px_rgb(0_0_0/0.45)] transition-colors motion-reduce:transition-none ${
              turn
                ? "border-beermat bg-beermat text-maroon"
                : "border-chalk/60 bg-chalkboard text-chalk"
            }`}
          >
            <span className="block font-chalk text-[15px] leading-tight sm:text-lg">
              {p.name}
            </span>
            {inPlay && (
              <span className="block text-[11px] leading-tight opacity-85 sm:text-xs">
                {cardsWord(p.hand.length)}
              </span>
            )}
            {note && (
              <span className="block text-[11px] leading-tight italic opacity-85 sm:text-xs">
                {note}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Everything that isn't on the table: plain HTML on top of the 3D view. */
export function Hud({ onOpenRules }: { onOpenRules: () => void }) {
  const view = useGame((s) => s.view);
  const recent = useGame((s) => s.recent);
  const goHome = useGame((s) => s.goHome);
  const together = useGame((s) => s.mode === "table");
  const paused = useTables((s) => s.table?.phase === "paused");
  const roundDone = view.phase === "round-over" || view.phase === "match-over";
  names = view.players.map((p) => p.name);
  me = view.me;
  const mat = {
    players: view.players,
    round: view.round,
    limit: view.scoreLimit,
    title: "STRAFPUNTEN",
    label: "Strafpunten",
  };

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-6">
      <SeatTags />
      <header className="relative flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div
            className={`${chalkboard} animate-drop-in border-4 px-2.5 py-1 sm:border-8 sm:px-5 sm:py-2`}
          >
            {/* On a phone the board only says the round and the limit, to leave room for the table. */}
            <h1 className="sr-only font-chalk text-3xl leading-tight text-chalk sm:not-sr-only sm:block">
              Lutgarden
            </h1>
            <p className="font-chalk text-base leading-tight text-chalk sm:font-body sm:text-[15px] sm:font-bold sm:text-chalk/85">
              Ronde {view.round} · tot {view.scoreLimit}
              <span className="hidden sm:inline"> strafpunten</span>
            </p>
          </div>
          <div className="flex min-w-0 flex-col items-end gap-4">
            {/* On a phone the beer mat sits next to the menu button, so the table can move up. */}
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
        <div className="flex items-start justify-between gap-3">
          {recent.length > 0 && !roundDone ? (
            <ol
              aria-label="Vorige zetten"
              className="flex flex-col items-start gap-1.5"
            >
              {/* On a phone only the newest note shows, so the cards across the table stay in view. */}
              {recent.map(({ turn, move }, i) => (
                <li
                  key={turn}
                  className={`max-w-xs animate-slip-in rounded-sm bg-beermat px-3 py-1.5 text-sm leading-snug text-ink shadow-[0_2px_6px_rgb(0_0_0/0.4)] text-pretty sm:max-w-sm ${i % 2 === 0 ? "-rotate-1" : "rotate-[0.6deg]"} ${noteFade(i, recent.length, view.players.length)}`}
                >
                  {lastMoveText(move)}
                </li>
              ))}
            </ol>
          ) : (
            <span />
          )}
        </div>
      </header>

      <footer className="relative flex flex-col items-center gap-2.5 pb-[env(safe-area-inset-bottom)]">
        {roundDone ? (
          <RoundSummary />
        ) : paused ? (
          <PauseCard />
        ) : (
          <>
            <SortChoice />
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
