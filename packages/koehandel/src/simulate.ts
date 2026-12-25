import { shuffle } from "@lutgarden/cards";
import { type BotOptions, chooseAction, type Strength } from "./bot";
import { applyAction, createGame, viewFor } from "./game";
import type { Action, GameEvent, GameView } from "./types";

/** How a computer player picks its move; `chooseAction` unless a test wants another one. */
export type Chooser = (view: GameView, options: BotOptions) => Action | null;

/** Far more actions than a normal game needs: whoever gets here goes round in circles. */
const MAX_ACTIONS = 3000;

export interface GameSetup {
  seed: number;
  /** Who sits where, clockwise. */
  strengths: readonly Strength[];
  quick?: boolean;
  maxActions?: number;
  choose?: Chooser;
}

/** How often something happened in a game. */
export interface Counts {
  actions: number;
  /** Animals under the hammer; doing it over after an empty purse doesn't count again. */
  auctions: number;
  bids: number;
  /** Auctions nobody bid in. */
  free: number;
  /** Auctions where the auctioneer used the right to buy. */
  buybacks: number;
  /** Players who had to show all their money. */
  exposures: number;
  trades: number;
  /** Trades that ended by accepting an offer unseen. */
  accepted: number;
  /** Equal offers, the first or the second time. */
  ties: number;
  /** Trades the challenger won. */
  tradesWon: number;
}

export interface GameResult {
  seed: number;
  /** False when the game was stopped at the most actions allowed. */
  finished: boolean;
  /** Per seat. */
  scores: number[];
  /** Per seat: 1 for the winner, shared when more have the most points, 0 without an end. */
  wins: number[];
  counts: Counts;
}

const noCounts = (): Counts => ({
  actions: 0,
  auctions: 0,
  bids: 0,
  free: 0,
  buybacks: 0,
  exposures: 0,
  trades: 0,
  accepted: 0,
  ties: 0,
  tradesWon: 0,
});

function count(counts: Counts, event: GameEvent): void {
  switch (event.type) {
    case "auction":
      counts.auctions++;
      break;
    case "bid":
      counts.bids++;
      break;
    case "free":
      counts.free++;
      break;
    case "exposed":
      counts.exposures++;
      break;
    case "sold":
      if (event.buyback) counts.buybacks++;
      break;
    case "accepted":
      counts.trades++;
      counts.accepted++;
      counts.tradesWon++;
      break;
    case "traded":
      if (event.offer === event.counter) counts.ties++;
      if (event.winner !== null) counts.trades++;
      if (event.winner === event.from) counts.tradesWon++;
      break;
  }
}

/**
 * One whole game between computer players, who see only their own view. Throws when a player
 * makes a move that isn't allowed, with enough to play it again.
 */
export function playGame({
  seed,
  strengths,
  quick = false,
  maxActions = MAX_ACTIONS,
  choose = chooseAction,
}: GameSetup): GameResult {
  let state = createGame({
    seed,
    playerNames: strengths.map((strength, i) => `${strength} ${i + 1}`),
    quick,
  });
  const counts = noCounts();
  while (state.phase === "playing" && counts.actions < maxActions) {
    const player = state.current;
    const strength = strengths[player];
    const action = choose(viewFor(state, player), { strength });
    const result = action && applyAction(state, player, action);
    if (!result?.ok) {
      const move = `${state.step} ${JSON.stringify(action)}`;
      throw new Error(
        `${strength} made a wrong move: ${move} (seed ${seed}, turn ${state.turn})`,
      );
    }
    const seen = state.log.at(-1)?.seq ?? 0;
    state = result.state;
    counts.actions++;
    for (const { seq, event } of state.log) {
      if (seq > seen) count(counts, event);
    }
  }
  const finished = state.phase === "match-over";
  const scores = viewFor(state, 0).players.map((p) => p.score);
  const best = Math.max(...scores);
  const winners = scores.filter((s) => s === best).length;
  return {
    seed,
    finished,
    scores,
    wins: scores.map((s) => (finished && s === best ? 1 / winners : 0)),
    counts,
  };
}

/** What one player, or one chair, did over all the games. */
export interface Tally {
  strength: Strength | null;
  games: number;
  /** Shared wins count for a part. */
  wins: number;
  averageScore: number;
}

export interface SimulationSetup {
  games: number;
  /** The players; they change chairs from game to game. */
  strengths: readonly Strength[];
  quick?: boolean;
  /** The first seed; the same seed gives the same simulation. */
  seed?: number;
  maxActions?: number;
  choose?: Chooser;
}

export interface Simulation {
  games: number;
  /** In the order of `strengths`. */
  players: Tally[];
  /** The chairs in the order they were laid, to see whether one of them is better. */
  seats: Tally[];
  /** Everything that happened in all the games together. */
  totals: Counts;
  /** The most actions in one game. */
  longest: number;
  /** Seeds of the games that didn't end by themselves. */
  unfinished: number[];
}

/**
 * Who sits where in this game: per chair the index of the player. Every deal is played once
 * from each chair before the next one, and each deal has its own order round the table, so
 * nobody profits from the cards, the chair or the neighbour.
 */
export function seating(game: number, count: number, seed: number): number[] {
  const deal = Math.floor(game / count);
  const [order] = shuffle(
    Array.from({ length: count }, (_, i) => i),
    seed + deal,
  );
  return order.map((_, seat) => order[(seat + game) % count] as number);
}

/** Plays many games between computer players and adds up what happened. */
export function simulate({
  games,
  strengths,
  quick,
  seed = 1,
  maxActions,
  choose,
}: SimulationSetup): Simulation {
  const count = strengths.length;
  const tally = (strength: Strength | null): Tally => ({
    strength,
    games: 0,
    wins: 0,
    averageScore: 0,
  });
  const players = strengths.map(tally);
  const seats = strengths.map(() => tally(null));
  const totals = noCounts();
  const unfinished: number[] = [];
  let longest = 0;
  for (let game = 0; game < games; game++) {
    const chairs = seating(game, count, seed);
    const result = playGame({
      seed: seed + Math.floor(game / count),
      strengths: chairs.map((p) => strengths[p] as Strength),
      quick,
      maxActions,
      choose,
    });
    if (!result.finished) unfinished.push(result.seed);
    longest = Math.max(longest, result.counts.actions);
    for (const key of Object.keys(totals) as (keyof Counts)[]) {
      totals[key] += result.counts[key];
    }
    chairs.forEach((player, seat) => {
      for (const t of [players[player], seats[seat]]) {
        if (!t) continue;
        t.games++;
        t.wins += result.wins[seat] ?? 0;
        // A running average, so the numbers are right after every game.
        t.averageScore +=
          ((result.scores[seat] ?? 0) - t.averageScore) / t.games;
      }
    });
  }
  return { games, players, seats, totals, longest, unfinished };
}
