import type { GameView } from "@lutgarden/koehandel";
import { GRANDMOTHERS } from "../../game/opponents";
import { capital, joinNames, nameOf, type People } from "./sentences";

/**
 * The end of a game in words: who won and, against the grandmothers here, which of them you
 * beat (`beaten`) and who is left. `beatenBefore` is null at a table with other people: only
 * games on your own count for that.
 */
export function verdictOf(
  view: GameView,
  people: People,
  beaten: readonly string[],
  beatenBefore: readonly string[] | null,
): string[] {
  const totals = view.players.map((p) => p.score);
  const best = Math.max(...totals);
  const leaders = totals.flatMap((t, i) => (t === best ? [i] : []));
  const lines: string[] = [];
  if (leaders.length > 1) {
    const who = joinNames(leaders.map((i) => nameOf(people, i)));
    lines.push(`Gelijkspel: ${who} hebben elk ${best} punten.`);
  } else {
    const who = capital(nameOf(people, leaders[0] ?? 0));
    lines.push(`${who} wint met ${best} punten.`);
  }
  if (!beatenBefore) return lines;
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
