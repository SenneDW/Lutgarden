import { type GameView, POINTS, type RoundScore } from "@lutgarden/wippen";
import { type ReactNode, useState } from "react";
import { GRANDMOTHERS, useWippenProgress } from "../../game/opponents";
import { useGame } from "../../game/store";
import { beatenIn, useWippen } from "../../game/wippen/store";
import { capital, joinNames, scoreCardPlace, Total } from "../HudBits";
import { paperButton, paperOutlineButton } from "../styles";
import { TableRoundButtons } from "../TableRound";

/**
 * The end of a match: who won and, against the grandmothers here, which of them you beat and who
 * is left.
 */
export function verdictOf(
  view: GameView,
  beatenBefore: readonly string[],
  together: boolean,
): string[] {
  const nameOf = (player: number) =>
    player === view.me ? "jij" : (view.players[player]?.name ?? "iemand");
  const totals = view.players.map((p) => p.score);
  const best = Math.max(...totals);
  const winners = totals.flatMap((t, i) => (t === best ? [i] : []));
  const [first = 0, ...others] = winners;
  const lines = [
    others.length > 0
      ? `Gelijkspel: ${joinNames(winners.map(nameOf))} winnen samen met ${best} punten.`
      : `${capital(nameOf(first))} wint met ${best} punten.`,
  ];
  if (together) return lines;
  const beaten = beatenIn(view);
  if (beaten.length > 0) lines.push(`Je hebt ${joinNames(beaten)} verslagen.`);
  const all = new Set([...beatenBefore, ...beaten]);
  const left = GRANDMOTHERS.filter((g) => !all.has(g));
  if (left.length > 0) lines.push(`Nog te verslaan: ${joinNames(left)}.`);
  else if (beaten.length > 0)
    lines.push("Daarmee heb je alle vier de oma's verslagen!");
  return lines;
}

interface Part {
  label: string;
  points: (score: RoundScore) => number;
  /** How many cards it was about. */
  count?: (score: RoundScore) => number;
}

/** Everything that gives points in a round. */
export const PARTS: readonly Part[] = [
  {
    label: "Meeste kaarten",
    points: (s) => (s.mostCards ? POINTS.mostCards : 0),
    count: (s) => s.cards,
  },
  {
    label: "Meeste schoppen",
    points: (s) => (s.mostSpades ? POINTS.mostSpades : 0),
    count: (s) => s.spades,
  },
  {
    label: "Ruiten 10",
    points: (s) => (s.tenOfDiamonds ? POINTS.tenOfDiamonds : 0),
  },
  {
    label: "Schoppen 2",
    points: (s) => (s.twoOfSpades ? POINTS.twoOfSpades : 0),
  },
  { label: "Azen", points: (s) => s.aces * POINTS.ace },
  { label: "Wips", points: (s) => s.wips },
];

function Row({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <tr className={`border-t border-dashed border-ink/25 ${className}`}>
      <th scope="row" className="py-0.5 pr-2 text-left font-normal">
        {label}
      </th>
      {children}
    </tr>
  );
}

/** What everyone's cards were worth, part by part, and the next step. */
export function RoundSummary() {
  const view = useWippen((s) => s.view);
  const nextRound = useWippen((s) => s.nextRound);
  const rematch = useWippen((s) => s.rematch);
  const together = useWippen((s) => s.remote);
  const goHome = useGame((s) => s.goHome);
  const beatenNow = useWippenProgress((s) => s.beaten);
  // The match is added to the list as it ends; the verdict needs the list from before that.
  const [thisMatch] = useState<string[]>(() => beatenIn(view));
  const scores = view.lastRound;
  if (!scores) return null;
  const matchOver = view.phase === "match-over";
  const verdict = matchOver
    ? verdictOf(
        view,
        beatenNow.filter((g) => !thisMatch.includes(g)),
        together,
      )
    : [];

  return (
    <section
      aria-live="polite"
      className={`${scoreCardPlace} pointer-events-auto animate-pop-in rounded-md border border-card-edge bg-card p-4 text-ink shadow-[0_8px_22px_rgb(0_0_0/0.5)] [animation-delay:450ms] sm:p-5`}
    >
      <h2 className="font-chalk text-2xl text-maroon">
        {matchOver ? "Het spel is voorbij" : `Ronde ${view.round} is voorbij`}
      </h2>
      <table className="mt-2 w-full text-[14px] tabular-nums sm:text-[15px]">
        <thead>
          <tr>
            <th className="sr-only">Punten voor</th>
            {view.players.map((p) => (
              <th key={p.name} className="py-0.5 pl-1.5 text-right font-bold">
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PARTS.map(({ label, points, count }) => (
            <Row key={label} label={label}>
              {scores.map((score, i) => {
                const won = points(score);
                return (
                  <td
                    key={view.players[i]?.name}
                    className="py-0.5 pl-1.5 text-right whitespace-nowrap"
                  >
                    {count && (
                      <span className="mr-1 text-xs text-ink/60">
                        <span className="sr-only">met </span>
                        {count(score)}
                        <span className="sr-only"> kaarten: </span>
                      </span>
                    )}
                    <span className={won > 0 ? "font-bold" : "text-ink/45"}>
                      {won > 0 ? `+${won}` : "–"}
                    </span>
                  </td>
                );
              })}
            </Row>
          ))}
          <Row label="Deze ronde" className="border-solid">
            {scores.map((score, i) => (
              <td
                key={view.players[i]?.name}
                className="py-0.5 pl-1.5 text-right font-pencil text-[26px] leading-none text-pencil"
              >
                +{score.points}
              </td>
            ))}
          </Row>
          <Row label="Totaal">
            {view.players.map((p, i) => (
              <td
                key={p.name}
                className="py-0.5 pl-1.5 text-right font-pencil text-[34px] leading-none text-ink"
              >
                <Total score={p.score} points={scores[i]?.points ?? 0} />
              </td>
            ))}
          </Row>
        </tbody>
      </table>
      {!matchOver && (
        <p className="mt-2 text-sm leading-snug text-pretty">
          Het spel stopt na de ronde waarin iemand {view.scoreTarget} punten
          haalt.
        </p>
      )}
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
          className={`${paperButton} mt-3 w-full`}
        >
          Volgende ronde
        </button>
      )}
    </section>
  );
}
