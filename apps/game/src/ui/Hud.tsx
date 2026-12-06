import {
  type GameView,
  isRedQueen,
  jumpPenalty,
  type LastMove,
  RED_QUEEN_DRAW,
} from "@lutgarden/engine";
import type { ReactNode } from "react";
import { selectedCards, topCard } from "../game/selection";
import { ME, PLAYER_NAMES, useGame } from "../game/store";
import { CardChip, CardChips } from "./CardChip";

const button =
  "pointer-events-auto rounded-full px-4 py-2.5 sm:px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";
const primary = `${button} bg-gold text-table hover:bg-cream`;
const secondary = `${button} border border-cream/30 bg-table/70 text-cream hover:bg-cream/10`;

function nameOf(player: number): string {
  return PLAYER_NAMES[player] ?? `Speler ${player + 1}`;
}

function cardsWord(count: number, word = "kaart"): string {
  return `${count} ${count === 1 ? word : `${word}en`}`;
}

/** One line about the previous turn, so you can follow what Lutgarde did. */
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
      {text} {forced.player === ME ? "Jij" : nameOf(forced.player)} moest{" "}
      {cardsWord(forced.count)} trekken door de rode{" "}
      {queens === 1 ? "dame" : "dames"}.
    </>
  );
}

/** What you can do now, in a sentence. */
function statusText(view: GameView, selected: string[]): ReactNode {
  const options = view.options;
  const chosen = selectedCards(view, selected);
  if (options.kind === "wait") return `${nameOf(view.current)} denkt na…`;

  if (options.kind === "pass") {
    return "Geen enkele kaart past op de startkaart. Je geeft de beurt door.";
  }

  if (options.kind === "jump") {
    const top = topCard(view);
    const [card] = chosen;
    if (!card || !top) {
      return "Geen enkele kaart past. Kies een kaart om mee te springen: met hetzelfde symbool kost dat 1 strafkaart, anders 2 of 3.";
    }
    return (
      <>
        Spring met <CardChip card={card} />: je trekt{" "}
        {cardsWord(jumpPenalty(top, card), "strafkaart")}.
        {isRedQueen(card) &&
          ` ${nameOf((view.me + 1) % view.players.length)} moet er ${RED_QUEEN_DRAW} trekken.`}
      </>
    );
  }

  if (chosen.length === 0) {
    const start = view.phase === "opening" ? "Jij mag openen." : "Jouw beurt.";
    return `${start} Kies een of meer kaarten, in de volgorde waarin je ze wilt leggen.`;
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
  const kind = view.options.kind;

  return (
    <>
      <p
        aria-live="polite"
        className="max-w-xl rounded-2xl bg-table/80 px-4 py-2 text-center text-sm text-cream text-balance"
      >
        {statusText(view, selected)}
      </p>
      {(kind === "pass" || selected.length > 0) && (
        <div className="flex gap-3">
          {kind === "pass" && (
            <button type="button" onClick={pass} className={primary}>
              Ik kan niet openen
            </button>
          )}
          {selected.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => playSelection()}
                className={primary}
              >
                {kind === "jump"
                  ? "Spring"
                  : `Leg ${cardsWord(selected.length)}`}
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className={secondary}
              >
                Wis keuze
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}

/** The score after a round, with the button for the next one. */
function RoundSummary() {
  const view = useGame((s) => s.view);
  const nextRound = useGame((s) => s.nextRound);
  const newGame = useGame((s) => s.newGame);
  const result = view.lastRound;
  if (!result) return null;

  const matchOver = view.phase === "match-over";
  const totals = view.players.map((p) => p.score);
  const best = Math.min(...totals);
  const leaders = totals.flatMap((t, i) => (t === best ? [i] : []));
  let verdict = "";
  if (matchOver) {
    const other = (p: number) => totals.find((_, i) => i !== p) ?? 0;
    if (leaders.length > 1) {
      verdict = `Gelijkspel: allebei ${best} strafpunten.`;
    } else if (leaders[0] === ME) {
      verdict = `Jij wint met ${best} strafpunten tegen ${other(ME)}.`;
    } else {
      const winner = leaders[0] ?? 0;
      verdict = `${nameOf(winner)} wint met ${best} strafpunten tegen ${other(winner)}.`;
    }
  }
  const limit = view.scoreLimit;
  const over = totals.flatMap((t, i) => (t >= limit ? [i] : []));
  let limitLine = `Het spel gaat door tot iemand ${limit} strafpunten heeft.`;
  if (over.length > 1) {
    limitLine = `Jullie hebben allebei ${limit} strafpunten of meer, dus het spel stopt.`;
  } else if (over.length === 1) {
    const who = over[0] === ME ? "Jij hebt" : `${nameOf(over[0] ?? 0)} heeft`;
    limitLine = `${who} ${limit} strafpunten of meer, dus het spel stopt.`;
  }

  return (
    <section
      aria-live="polite"
      className="pointer-events-auto w-full max-w-sm rounded-2xl bg-paper p-4 text-ink shadow-xl ring-1 ring-black/10"
    >
      <h2 className="font-serif text-lg font-semibold tracking-tight text-wine">
        {matchOver ? "Het spel is voorbij" : `Ronde ${view.round} is voorbij`}
      </h2>
      <p className="mt-1 text-sm text-pretty">
        {result.winner === ME ? "Jij hebt" : `${nameOf(result.winner)} heeft`}{" "}
        als eerste geen kaarten meer. De kaarten die nog in je hand zitten,
        tellen als strafpunten. {limitLine}
      </p>
      <table className="mt-3 w-full text-sm tabular-nums">
        <thead>
          <tr className="text-left text-xs text-ink/60">
            <th className="font-normal">Speler</th>
            <th className="text-right font-normal">Deze ronde</th>
            <th className="text-right font-normal">Totaal</th>
          </tr>
        </thead>
        <tbody>
          {view.players.map((p, i) => (
            <tr key={p.name} className="border-t border-ink/10">
              <td className="py-1 font-semibold">{p.name}</td>
              <td className="py-1 text-right">{result.points[i] ?? 0}</td>
              <td className="py-1 text-right font-semibold">{p.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {verdict && <p className="mt-3 font-semibold text-pretty">{verdict}</p>}
      <button
        type="button"
        onClick={matchOver ? newGame : nextRound}
        className={`${button} mt-4 w-full bg-wine text-paper hover:bg-wine/85`}
      >
        {matchOver ? "Nieuw spel" : "Volgende ronde"}
      </button>
    </section>
  );
}

/** Everything that isn't on the table: plain HTML on top of the 3D view. */
export function Hud({ onOpenRules }: { onOpenRules: () => void }) {
  const view = useGame((s) => s.view);
  const newGame = useGame((s) => s.newGame);
  const roundDone = view.phase === "round-over" || view.phase === "match-over";
  const opponent = view.players.findIndex((_, i) => i !== ME);
  const opponentCards = view.players[opponent]?.hand.length ?? 0;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-6">
      <header className="flex flex-col items-start gap-1.5">
        <div className="flex w-full items-center justify-between gap-3">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-gold">
            Lutgarden
          </h1>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={onOpenRules}
              className={`${button} border border-gold/50 bg-table/60 text-gold hover:bg-gold/10`}
            >
              Spelregels
            </button>
            <button type="button" onClick={newGame} className={secondary}>
              Nieuw spel
            </button>
          </div>
        </div>
        <div className="text-xs text-cream/75">
          <p>
            Ronde {view.round}
            {!roundDone &&
              ` · ${nameOf(opponent)} heeft nog ${cardsWord(opponentCards)}`}
          </p>
          <p className="tabular-nums">
            Strafpunten:{" "}
            {view.players.map((p) => `${p.name} ${p.score}`).join(" · ")} · het
            spel stopt bij {view.scoreLimit}
          </p>
        </div>
        {view.lastMove && !roundDone && (
          <p className="max-w-sm rounded-2xl bg-table/70 px-3 py-1.5 text-xs text-cream/90 text-pretty">
            {lastMoveText(view.lastMove)}
          </p>
        )}
      </header>

      <footer className="flex flex-col items-center gap-2.5 pb-[env(safe-area-inset-bottom)]">
        {roundDone ? <RoundSummary /> : <TurnControls />}
      </footer>
    </div>
  );
}
