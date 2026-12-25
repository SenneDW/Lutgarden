/**
 * Lets the grandmothers play Koehandel against each other and prints how it went:
 *
 *   bun packages/koehandel/scripts/simulate.ts --games 300 --strengths easy,medium,hard,master
 *
 * --games N        how many games (300); best a multiple of the number of players
 * --strengths A,B  who plays, 3 to 5 of easy, medium, hard and master
 * --quick          the short game, two animals at a time
 * --seed N         the first seed (1)
 * --cap N          stop a game after this many actions
 */
import { parseArgs } from "node:util";
import { STRENGTHS, type Strength } from "../src/bot";
import { MAX_PLAYERS, MIN_PLAYERS } from "../src/game";
import { type Counts, simulate, type Tally } from "../src/simulate";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function wholeNumber(name: string, text: string): number {
  const value = Number(text);
  if (!Number.isInteger(value) || value < 1) {
    fail(`--${name} needs a whole number above 0, not "${text}"`);
  }
  return value;
}

const { values } = parseArgs({
  options: {
    games: { type: "string", default: "300" },
    strengths: { type: "string", default: STRENGTHS.join(",") },
    quick: { type: "boolean", default: false },
    seed: { type: "string", default: "1" },
    cap: { type: "string" },
  },
});

const strengths = values.strengths.split(",").map((name): Strength => {
  const strength = STRENGTHS.find((s) => s === name.trim());
  return (
    strength ?? fail(`Unknown strength "${name}": ${STRENGTHS.join(", ")}`)
  );
});
if (strengths.length < MIN_PLAYERS || strengths.length > MAX_PLAYERS) {
  fail(`Koehandel is for ${MIN_PLAYERS} to ${MAX_PLAYERS} players`);
}

const started = performance.now();
const result = simulate({
  games: wholeNumber("games", values.games),
  strengths,
  quick: values.quick,
  seed: wholeNumber("seed", values.seed),
  maxActions: values.cap ? wholeNumber("cap", values.cap) : undefined,
});
const seconds = (performance.now() - started) / 1000;

const line = (...cells: (string | number)[]) =>
  console.log(
    cells
      .map((c, i) => (i === 0 ? String(c).padEnd(14) : String(c).padStart(9)))
      .join(""),
  );
const percent = (part: number, whole: number) =>
  whole === 0 ? "-" : `${((100 * part) / whole).toFixed(1)}%`;
const tallyLine = (name: string, t: Tally) =>
  line(name, percent(t.wins, t.games), Math.round(t.averageScore));

const kind = values.quick ? "quick games" : "games";
console.log(`${result.games} ${kind} in ${seconds.toFixed(1)} s\n`);
line("player", "wins", "score");
result.players.forEach((t, i) => {
  tallyLine(`${i + 1} ${t.strength}`, t);
});
console.log();
line("chair", "wins", "score");
result.seats.forEach((t, i) => {
  tallyLine(String(i + 1), t);
});

const { totals } = result;
const perGame = (key: keyof Counts) => (totals[key] / result.games).toFixed(1);
console.log();
line("per game", "");
line("actions", perGame("actions"), `max ${result.longest}`);
line("auctions", perGame("auctions"));
line("bids", perGame("bids"));
line("bids/auction", (totals.bids / totals.auctions).toFixed(1));
line("for free", perGame("free"), percent(totals.free, totals.auctions));
line(
  "bought back",
  perGame("buybacks"),
  percent(totals.buybacks, totals.auctions),
);
line("exposed", perGame("exposures"));
line("trades", perGame("trades"));
line("accepted", perGame("accepted"), percent(totals.accepted, totals.trades));
line(
  "won by asker",
  perGame("tradesWon"),
  percent(totals.tradesWon, totals.trades),
);
line("equal offers", perGame("ties"));

console.log(
  result.unfinished.length === 0
    ? "\nEvery game ended."
    : `\n${result.unfinished.length} games didn't end, seeds ${result.unfinished.join(", ")}`,
);
