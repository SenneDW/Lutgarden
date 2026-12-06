import {
  type GameView,
  isRedQueen,
  jumpPenalty,
  type LastMove,
  RED_QUEEN_DRAW,
} from "@lutgarden/engine";
import type { ReactNode } from "react";
import { useMotion } from "../game/motion";
import { beatenIn, GRANDMOTHERS, useProgress } from "../game/opponents";
import {
  isJump,
  selectableCards,
  selectedCards,
  topCard,
} from "../game/selection";
import { ME, useGame } from "../game/store";
import { useSeatSpots } from "../scene/seatSpots";
import { CardChip, CardChips } from "./CardChip";
import { SoundMenu } from "./SoundMenu";
import {
  chalkboard,
  outlineButton,
  paperButton,
  paperOutlineButton,
  primaryButton,
} from "./styles";
import { useCountUp } from "./useCountUp";

/** The current game's players by number; set on every render of the HUD. */
let names: readonly string[] = [];

function nameOf(player: number): string {
  return player === ME ? "jij" : (names[player] ?? `Speler ${player + 1}`);
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Annie", "Annie en Janine", "Annie, Janine en Lilianne". */
function joinNames(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} en ${list.at(-1)}`;
}

function cardsWord(count: number, word = "kaart"): string {
  return `${count} ${count === 1 ? word : `${word}en`}`;
}

/** Three dots that take turns, while someone is busy. */
function Dots() {
  return (
    <span className="thinking-dots" aria-hidden="true">
      <span>.</span>
      <span>.</span>
      <span>.</span>
    </span>
  );
}

/** One line about the previous turn, so you can follow what the grandmothers did. */
function lastMoveText(move: LastMove): ReactNode {
  const mine = move.player === ME;
  const who = mine ? "Je" : nameOf(move.player);
  let text: ReactNode;
  if (move.kind === "redeal") {
    text = "Niemand kon openen, dus de kaarten zijn opnieuw gedeeld.";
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
    text = (
      <>
        {who} sprong met {card && <CardChip card={card} />}
        {move.drew > 0
          ? ` en trok ${cardsWord(move.drew, "strafkaart")}.`
          : "; er waren geen kaarten meer om te trekken."}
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

/** What you can do now, in a sentence. */
function statusText(
  view: GameView,
  selected: string[],
  dealing: boolean,
): ReactNode {
  if (dealing) {
    return (
      <>
        {view.dealer === ME ? "Je deelt" : `${nameOf(view.dealer)} deelt`} de
        kaarten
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

function TurnControls() {
  const view = useGame((s) => s.view);
  const selected = useGame((s) => s.selected);
  const playSelection = useGame((s) => s.playSelection);
  const clearSelection = useGame((s) => s.clearSelection);
  const pass = useGame((s) => s.pass);
  const dealing = useMotion((s) => s.dealing);
  const kind = dealing ? "wait" : view.options.kind;
  const jumping = isJump(view, selected);
  const statusKey = dealing
    ? "deal"
    : `${view.turn}-${kind}-${Math.min(selected.length, 1)}`;

  // Side by side on wider screens, so the message and buttons take as little height as can be.
  return (
    <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
      <p
        aria-live="polite"
        className={`${chalkboard} max-w-xl border-[5px] px-4 py-1.5 text-center font-chalk text-[15px] leading-snug text-chalk text-balance sm:text-[17px]`}
      >
        <span key={statusKey} className="inline-block animate-fade-in">
          {statusText(view, selected, dealing)}
        </span>
      </p>
      {(kind === "pass" || (kind !== "wait" && selected.length > 0)) && (
        <div className="flex shrink-0 animate-pop-in gap-3">
          {kind === "pass" && (
            <button type="button" onClick={pass} className={primaryButton}>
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
                {jumping ? "Spring" : `Leg ${cardsWord(selected.length)}`}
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

function Total({ score, points }: { score: number; points: number }) {
  return <>{useCountUp(score, score - points)}</>;
}

/** The score after a round, on a paper card, with the button for the next one. */
/** The end of a match: who won, which grandmothers you beat and who is left. */
function verdictOf(view: GameView, beatenBefore: readonly string[]): string[] {
  const totals = view.players.map((p) => p.score);
  const best = Math.min(...totals);
  const leaders = totals.flatMap((t, i) => (t === best ? [i] : []));
  const lines: string[] = [];
  if (leaders.length > 1) {
    lines.push(
      `Gelijkspel: ${joinNames(leaders.map(nameOf))} hebben elk ${best} strafpunten.`,
    );
  } else if (leaders[0] === ME) {
    lines.push(`Jij wint met ${best} strafpunten.`);
  } else {
    lines.push(
      `${capital(nameOf(leaders[0] ?? 0))} wint met ${best} strafpunten.`,
    );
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

function RoundSummary() {
  const view = useGame((s) => s.view);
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
      )
    : [];
  const limit = view.scoreLimit;
  const over = view.players.flatMap((p, i) => (p.score >= limit ? [i] : []));
  let limitLine = `Het spel gaat door tot iemand ${limit} strafpunten heeft.`;
  if (over.length > 0) {
    const verb = over.length > 1 ? "hebben" : over[0] === ME ? "hebt" : "heeft";
    limitLine = `${capital(joinNames(over.map(nameOf)))} ${verb} ${limit} strafpunten of meer, dus het spel stopt.`;
  }

  return (
    <section
      aria-live="polite"
      className="pointer-events-auto w-full max-w-sm animate-pop-in rounded-md border border-card-edge bg-card p-4 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.5)] [animation-delay:450ms] sm:p-5"
    >
      <h2 className="font-chalk text-2xl text-maroon">
        {matchOver ? "Het spel is voorbij" : `Ronde ${view.round} is voorbij`}
      </h2>
      <p className="mt-1 text-[15px] leading-snug text-pretty">
        {result.winner === ME ? "Jij hebt" : `${nameOf(result.winner)} heeft`}{" "}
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

/** Tally marks for the rounds played, in groups of five, as scratched on a beer mat. */
function Tally({ count }: { count: number }) {
  const shown = Math.min(count, 20);
  const groups = Math.ceil(shown / 5);
  const lines: ReactNode[] = [];
  for (let i = 0; i < shown; i++) {
    const x = Math.floor(i / 5) * 27 + 3;
    const k = i % 5;
    lines.push(
      k < 4 ? (
        <line
          key={i}
          x1={x + k * 5}
          y1={4 + (k % 2)}
          x2={x + k * 5 + 1}
          y2={19}
        />
      ) : (
        <line key={i} x1={x - 3} y1={15} x2={x + 19} y2={7} />
      ),
    );
  }
  return (
    <svg
      aria-hidden="true"
      width={groups * 27}
      height={22}
      viewBox={`0 0 ${groups * 27} 22`}
      className="mt-0.5"
    >
      <g stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        {lines}
      </g>
    </svg>
  );
}

function ScoreLine({ name, score }: { name: string; score: number }) {
  return (
    <span className="block">
      {name} {useCountUp(score)}
    </span>
  );
}

/** The size of the scores on the beer mat by number of players, so four still fit. */
const SCORE_TEXT: Record<number, string> = {
  2: "text-lg sm:text-[28px]",
  3: "text-base sm:text-2xl",
  4: "text-sm sm:text-xl",
};

/** The penalty points on a beer mat, with a tally of the rounds. */
function BeerMat({ className = "" }: { className?: string }) {
  const view = useGame((s) => s.view);
  const scores = view.players.map((p) => `${p.name} ${p.score}`).join(", ");
  const label = `Strafpunten: ${scores}. Het spel stopt bij ${view.scoreLimit}.`;
  return (
    <div
      role="img"
      aria-label={label}
      className={`size-[6.75rem] shrink-0 animate-mat-in motion-reduce:-rotate-8 flex-col items-center justify-center rounded-full bg-beermat text-pencil shadow-[inset_0_0_0_5px_var(--color-beermat),inset_0_0_0_8px_var(--color-card-red),0_3px_8px_rgb(0_0_0/0.5)] [animation-delay:200ms] sm:size-44 sm:shadow-[inset_0_0_0_8px_var(--color-beermat),inset_0_0_0_11px_var(--color-card-red),0_3px_8px_rgb(0_0_0/0.5)] ${className}`}
    >
      <p className="font-body text-[8px] font-bold tracking-[0.08em] text-card-red sm:text-[11px] sm:tracking-[0.18em]">
        STRAFPUNTEN
      </p>
      <p
        className={`mt-0.5 text-center font-pencil leading-[0.95] ${SCORE_TEXT[view.players.length] ?? SCORE_TEXT[4]}`}
      >
        {view.players.map((p) => (
          <ScoreLine key={p.name} name={p.name} score={p.score} />
        ))}
      </p>
      <div className="hidden sm:block">
        <Tally count={view.round} />
      </div>
      <p className="font-body text-[8px] text-card-red sm:text-[11px]">
        tot {view.scoreLimit}
      </p>
    </div>
  );
}

/** A name tag on the table at every grandmother's seat, with how many cards she holds. */
function SeatTags() {
  const view = useGame((s) => s.view);
  const spots = useSeatSpots((s) => s.spots);
  const dealing = useMotion((s) => s.dealing);
  const inPlay = view.phase === "opening" || view.phase === "playing";
  return (
    <ul aria-label="Aan tafel" className="absolute inset-0">
      {view.players.map((p, i) => {
        const spot = spots[i];
        if (i === ME || !spot) return null;
        const turn = inPlay && !dealing && view.current === i;
        return (
          <li
            key={p.name}
            aria-current={turn ? "true" : undefined}
            style={{ left: spot.x, top: spot.y }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 animate-fade-in rounded-md border-2 px-2.5 py-0.5 text-center whitespace-nowrap shadow-[0_2px_6px_rgb(0_0_0/0.45)] transition-colors motion-reduce:transition-none ${
              turn
                ? "border-beermat bg-beermat text-maroon"
                : "border-frame bg-chalkboard text-chalk"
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
          </li>
        );
      })}
    </ul>
  );
}

/** Everything that isn't on the table: plain HTML on top of the 3D view. */
export function Hud({
  onOpenRules,
  onOpenCards,
}: {
  onOpenRules: () => void;
  onOpenCards: () => void;
}) {
  const view = useGame((s) => s.view);
  const recent = useGame((s) => s.recent);
  const goHome = useGame((s) => s.goHome);
  const roundDone = view.phase === "round-over" || view.phase === "match-over";
  names = view.players.map((p) => p.name);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-6">
      <SeatTags />
      <header className="relative flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div
            className={`${chalkboard} animate-drop-in border-[5px] px-3 py-1 sm:border-8 sm:px-5 sm:py-2`}
          >
            <h1 className="font-chalk text-2xl leading-tight text-chalk sm:text-3xl">
              Lutgarden
            </h1>
            <p className="font-chalk text-xs text-chalk/80 sm:text-sm">
              Ronde {view.round} · tot {view.scoreLimit} strafpunten
            </p>
          </div>
          <div className="flex min-w-0 flex-col items-end gap-4">
            <nav
              aria-label="Spel"
              className="grid animate-drop-in grid-cols-2 gap-2 [animation-delay:80ms] sm:flex sm:justify-end"
            >
              <button
                type="button"
                onClick={onOpenCards}
                className={`${outlineButton} px-3 sm:px-4`}
              >
                Kaarten
              </button>
              <button
                type="button"
                onClick={onOpenRules}
                className={`${outlineButton} px-3 sm:px-4`}
              >
                Spelregels
              </button>
              <button
                type="button"
                onClick={goHome}
                className={`${outlineButton} px-3 sm:px-4`}
              >
                Menu
              </button>
              <SoundMenu />
            </nav>
            <BeerMat className="hidden sm:mr-4 sm:flex" />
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
                  className={`max-w-xs animate-slip-in rounded-sm bg-beermat px-3 py-1.5 text-sm leading-snug text-ink shadow-[0_2px_6px_rgb(0_0_0/0.4)] text-pretty sm:max-w-sm ${i % 2 === 0 ? "-rotate-1" : "rotate-[0.6deg]"} ${i < recent.length - 1 ? "hidden opacity-80 sm:block" : ""}`}
                >
                  {lastMoveText(move)}
                </li>
              ))}
            </ol>
          ) : (
            <span />
          )}
          <BeerMat className="flex sm:hidden" />
        </div>
      </header>

      <footer className="relative flex flex-col items-center gap-2.5 pb-[env(safe-area-inset-bottom)]">
        {roundDone ? <RoundSummary /> : <TurnControls />}
      </footer>
    </div>
  );
}
