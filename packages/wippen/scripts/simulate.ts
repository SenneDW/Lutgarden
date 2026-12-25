/**
 * Lets the grandmothers play Wippen against each other and prints how it went:
 *
 *   bun packages/wippen/scripts/simulate.ts --games 300 --strengths easy,medium,hard,master
 *
 * --games N        how many matches (300); best a multiple of the number of players
 * --strengths A,B  who plays, 2 to 4 of easy, medium, hard and master
 * --seed N         the first seed (1)
 */
import { parseArgs } from "node:util";
import { STRENGTHS, type Strength } from "../src/bot";
import { MAX_PLAYERS, MIN_PLAYERS } from "../src/game";
import { simulate } from "../src/simulate";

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
    seed: { type: "string", default: "1" },
  },
});

const strengths = values.strengths.split(",").map((name): Strength => {
  const strength = STRENGTHS.find((s) => s === name.trim());
  return (
    strength ?? fail(`Unknown strength "${name}": ${STRENGTHS.join(", ")}`)
  );
});
if (strengths.length < MIN_PLAYERS || strengths.length > MAX_PLAYERS) {
  fail(`Wippen takes ${MIN_PLAYERS} to ${MAX_PLAYERS} players`);
}

const result = simulate({
  games: wholeNumber("games", values.games),
  strengths,
  seed: wholeNumber("seed", values.seed),
  clock: () => performance.now(),
});
for (const { strength, wins, averageScore } of result.players) {
  const share = ((100 * wins) / result.games).toFixed(1);
  console.log(
    `${strength.padEnd(7)} wins ${share.padStart(5)} %   average score ${averageScore.toFixed(1)}`,
  );
}
console.log(
  `per match: ${result.averageRounds.toFixed(1)} rounds, ${result.averageTurns.toFixed(0)} turns, ` +
    `${result.builds.toFixed(1)} builds, ${result.wips.toFixed(1)} wips`,
);
console.log(
  `most stacks in the pot: ${result.mostStacks}; slowest move: ${result.slowest.toFixed(1)} ms`,
);
