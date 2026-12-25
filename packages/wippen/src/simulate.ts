import { chooseAction, type Strength } from "./bot";
import { applyAction, createGame, startNextRound, viewFor } from "./game";
import type { Action, GameView } from "./types";

/** Who plays, and how often. Every player sits in every chair equally often. */
export interface SimulationSetup {
  /** Best a multiple of the number of players. */
  games: number;
  strengths: readonly Strength[];
  seed?: number;
  /** A clock (ms) to time the moves with; without one `slowest` stays 0. */
  clock?: () => number;
}

/** What one player did over all the games. */
export interface Tally {
  strength: Strength;
  /** A shared win counts for a part. */
  wins: number;
  averageScore: number;
}

export interface Simulation {
  games: number;
  players: Tally[];
  averageRounds: number;
  averageTurns: number;
  builds: number;
  wips: number;
  /** The most stacks that ever lay in the pot, to know how much room the table needs. */
  mostStacks: number;
  /** The longest a player thought about one move (ms). */
  slowest: number;
}

const decide = (view: GameView, strength: Strength): Action => {
  const action = chooseAction(view, { strength });
  if (!action) throw new Error("A player whose turn it is found no move");
  return action;
};

/** Plays many matches between computer players and adds up what happened. */
export function simulate({
  games,
  strengths,
  seed = 1,
  clock = () => 0,
}: SimulationSetup): Simulation {
  const count = strengths.length;
  const players = strengths.map(
    (strength): Tally => ({ strength, wins: 0, averageScore: 0 }),
  );
  let rounds = 0;
  let turns = 0;
  let builds = 0;
  let wips = 0;
  let mostStacks = 0;
  let slowest = 0;
  for (let game = 0; game < games; game++) {
    // The same cards for every way to sit, so luck evens out.
    const chairs = strengths.map((_, seat) => (seat + game) % count);
    let s = createGame({
      seed: seed + Math.floor(game / count) * 7919,
      playerNames: chairs.map((p) => `P${p}`),
    });
    while (s.phase !== "match-over") {
      if (s.phase === "round-over") {
        s = startNextRound(s);
        continue;
      }
      const strength = strengths[chairs[s.current] as number] as Strength;
      const view = viewFor(s, s.current);
      const from = clock();
      const action = decide(view, strength);
      slowest = Math.max(slowest, clock() - from);
      const result = applyAction(s, s.current, action);
      if (!result.ok) throw new Error(`${strength}: ${result.error}`);
      s = result.state;
      turns++;
      if (action.type === "build") builds++;
      if (s.lastMove?.wip) wips++;
      mostStacks = Math.max(mostStacks, s.pot.length);
    }
    rounds += s.round;
    const top = Math.max(...s.scores);
    const winners = s.scores.filter((score) => score === top).length;
    chairs.forEach((player, seat) => {
      const tally = players[player] as Tally;
      const score = s.scores[seat] ?? 0;
      if (score === top) tally.wins += 1 / winners;
      tally.averageScore += score / games;
    });
  }
  return {
    games,
    players,
    averageRounds: rounds / games,
    averageTurns: turns / games,
    builds: builds / games,
    wips: wips / games,
    mostStacks,
    slowest,
  };
}
