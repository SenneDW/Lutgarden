import { nextRandom, RANKS, sameCard, standardDeck } from "@lutgarden/cards";
import { mySituation, POINTS } from "./game";
import { builtBy, legalMoves, type Situation, takesWith } from "./moves";
import type { Action, Card, GameView, KnownCard, PotView } from "./types";

/**
 * How well a computer player plays. None of them cheats: every level sees only its own view (its
 * own hand, the pot, the cards that were taken and how many cards the others hold).
 *
 * - easy: takes a card of the same rank when it sees one; it only finds sums when it has to, and
 *   then takes the first it finds. Never builds.
 * - medium: takes the most cards it can, whatever they are, and builds when it can't take.
 * - hard: knows what cards are worth (aces, spades, the ten of diamonds and the two of spades),
 *   goes for a wip and doesn't leave an easy one for the next player.
 * - master: also counts the cards that went by, so it knows what the others can still hold; looks
 *   at everyone who plays before its next turn and at what it can take itself by then, and uses
 *   raised and double builds.
 */
export const STRENGTHS = ["easy", "medium", "hard", "master"] as const;
export type Strength = (typeof STRENGTHS)[number];

export interface BotOptions {
  /** How well it plays; "hard" when left out. */
  strength?: Strength;
}

/**
 * A computer player. It only sees its own view, so it can't cheat. See `Strength` for how each
 * level plays.
 */
export function chooseAction(
  view: GameView,
  { strength = "hard" }: BotOptions = {},
): Action | null {
  const now = mySituation(view);
  if (!now) return null;
  const moves = legalMoves(now);
  if (moves.length <= 1) return moves[0] ?? null;
  switch (strength) {
    case "easy":
      return playEasy(view, moves);
    case "medium":
      return playMedium(now, moves);
    case "hard":
      return best(moves, (move) => worthHard(view, now, move));
    case "master":
      return best(moves, (move) => worthMaster(view, now, move));
  }
}

/** The move worth most; the first of equals, so the same view always gives the same move. */
function best(moves: readonly Action[], worth: (move: Action) => number) {
  let top: Action | null = null;
  let most = Number.NEGATIVE_INFINITY;
  for (const move of moves) {
    const value = worth(move);
    if (value > most) {
      top = move;
      most = value;
    }
  }
  return top;
}

const cardOf = (now: Situation, move: Action): KnownCard =>
  now.hand.find((c) => c.id === move.cardId) as KnownCard;

// --- Easy -----------------------------------------------------------------------------------

/**
 * A random number that depends only on what it sees, so the same view always gives the same move
 * (games stay replayable) while different turns still differ.
 */
function randomOf(view: GameView): number {
  return nextRandom(view.turn * 7919 + view.me * 104_729 + view.round * 31)[0];
}

function playEasy(view: GameView, moves: readonly Action[]): Action {
  const takes = moves.filter((m) => m.type === "take");
  const pairs = takes.filter((m) => m.potIds.length === 1);
  const lays = moves.filter((m) => m.type === "lay");
  const fewest = Math.min(...takes.map((m) => m.potIds.length));
  const small = takes.filter((m) => m.potIds.length === fewest);
  const from = [pairs, small, lays].find((some) => some.length > 0) ?? moves;
  return from[Math.floor(randomOf(view) * from.length)] ?? (moves[0] as Action);
}

// --- Medium ---------------------------------------------------------------------------------

function playMedium(now: Situation, moves: readonly Action[]): Action | null {
  return best(moves, (move) => {
    if (move.type === "take") return 100 + move.potIds.length;
    if (move.type === "build") return move.potIds.length;
    // A high card is harder to take with others.
    return cardOf(now, move).face.rank / 100;
  });
}

// --- What cards are worth -------------------------------------------------------------------

/** One more card towards the most cards, and one more spade: a share of those points. */
const PER_CARD = 0.075;
const PER_SPADE = 0.22;
/** What a card is worth on average, when you can't see it. */
const UNKNOWN = PER_CARD + PER_SPADE / 4 + 7 / 52;

function worthOfCard({ suit, rank }: Card): number {
  let value = PER_CARD;
  if (suit === "spades") value += PER_SPADE;
  if (rank === 1) value += POINTS.ace;
  if (suit === "diamonds" && rank === 10) value += POINTS.tenOfDiamonds;
  if (suit === "spades" && rank === 2) value += POINTS.twoOfSpades;
  return value;
}

const worthOfStacks = (stacks: readonly PotView[]) =>
  stacks.reduce(
    (sum, s) => sum + s.cards.reduce((n, c) => n + worthOfCard(c.face), 0),
    0,
  );

/** The most this card can take from the pot, with a wip when that empties it; 0 for nothing. */
function bestTake(
  card: Card,
  pot: readonly PotView[],
  wipCounts: boolean,
): number {
  let most = 0;
  for (const stacks of takesWith(card, pot)) {
    const wip = wipCounts && stacks.length === pot.length ? 1 : 0;
    most = Math.max(most, worthOfStacks(stacks) + wip);
  }
  return most;
}

/** The pot after a move, as everyone will see it. */
function potAfter(now: Situation, move: Action): PotView[] {
  const card = cardOf(now, move);
  if (move.type === "lay") {
    return [...now.pot, { spot: -1, cards: [card], build: null }];
  }
  const ids = new Set(move.potIds);
  const chosen = (s: PotView) => s.cards.some((c) => ids.has(c.id));
  if (move.type === "take") return now.pot.filter((s) => !chosen(s));
  const same = (s: PotView) => s.build?.value === move.value;
  const joined = now.pot.filter((s) => same(s) || chosen(s));
  const groups = builtBy(now, move)?.groups ?? 1;
  return [
    ...now.pot.filter((s) => !joined.includes(s)),
    {
      spot: -1,
      cards: [...joined.flatMap((s) => s.cards), card],
      build: {
        value: move.value,
        double: groups > 1 || joined.some(same),
        owner: now.me,
      },
    },
  ];
}

/** What a move brings in right away. */
function gainOf(now: Situation, move: Action, left: number, wips: boolean) {
  if (move.type !== "take") return 0;
  const ids = new Set(move.potIds);
  const taken = now.pot.filter((s) => s.cards.some((c) => ids.has(c.id)));
  return (
    worthOfStacks(taken) +
    worthOfCard(cardOf(now, move).face) +
    (left === 0 && wips ? 1 : 0)
  );
}

/** For each rank, the most a card of it can take from this pot (its own worth included). */
function threats(pot: readonly PotView[], wips: boolean) {
  return RANKS.map((rank) => {
    const most = bestTake({ suit: "hearts", rank }, pot, wips);
    return { rank, most: most > 0 ? most + UNKNOWN : 0 };
  })
    .filter((t) => t.most > 0)
    .sort((a, b) => b.most - a.most);
}

/**
 * What a player with `cards` unknown cards will take on average, when they take the best they can.
 * `unseen` says how many cards of each rank they could come from.
 */
function expectedTake(
  found: readonly { rank: number; most: number }[],
  unseen: readonly number[],
  cards: number,
): number {
  const all = unseen.reduce((sum, n) => sum + n, 0);
  if (all === 0) return 0;
  let without = 1;
  let expected = 0;
  for (const { rank, most } of found) {
    const none = Math.max(0, 1 - (unseen[rank] ?? 0) / all) ** cards;
    expected += without * (1 - none) * most;
    without *= none;
  }
  return expected;
}

/** The chance that nobody of `cards` unknown cards has one of this rank. */
function chanceNone(unseen: readonly number[], rank: number, cards: number) {
  const all = unseen.reduce((sum, n) => sum + n, 0);
  return all === 0 ? 1 : Math.max(0, 1 - (unseen[rank] ?? 0) / all) ** cards;
}

/** How many cards of each rank this player hasn't seen (index = rank). */
function unseenRanks(view: GameView, now: Situation, counting: boolean) {
  const known = [
    ...now.hand.map((c) => c.face),
    ...now.pot.flatMap((s) => s.cards.map((c) => c.face)),
    ...(counting ? view.seen : []),
  ];
  const counts = Array.from({ length: 14 }, () => 0);
  for (const card of standardDeck()) {
    if (known.some((k) => sameCard(k, card))) continue;
    counts[card.rank] = (counts[card.rank] ?? 0) + 1;
  }
  return counts;
}

// --- Hard -----------------------------------------------------------------------------------

function worthHard(view: GameView, now: Situation, move: Action): number {
  const wips = view.stock.length > 0;
  const pot = potAfter(now, move);
  const next = view.players[(view.me + 1) % view.players.length];
  const unseen = unseenRanks(view, now, false);
  const cards = next?.hand.length ?? 0;
  const risk = expectedTake(threats(pot, wips), unseen, cards);
  let worth = gainOf(now, move, pot.length, wips) - 0.5 * risk;
  if (move.type === "build") {
    const built = pot.at(-1) as PotView;
    const others = view.players.length - 1;
    const safe = chanceNone(unseen, move.value, cards * others);
    worth += 0.6 * safe * worthOfStacks([built]);
  }
  return worth;
}

// --- Master ---------------------------------------------------------------------------------

function worthMaster(view: GameView, now: Situation, move: Action): number {
  const wips = view.stock.length > 0;
  const pot = potAfter(now, move);
  const count = view.players.length;
  const unseen = unseenRanks(view, now, true);
  const found = threats(pot, wips);
  const rest = now.hand.filter((c) => c.id !== move.cardId);

  // Everyone who plays before you do again. The first gets the first choice.
  let risk = 0;
  let share = 1;
  let between = 0;
  for (let k = 1; k < count; k++) {
    const cards = view.players[(view.me + k) % count]?.hand.length ?? 0;
    between += cards;
    risk += share * expectedTake(found, unseen, cards);
    share *= 0.6;
  }

  // What your other cards can take next time, if it is still there.
  let future = 0;
  for (const card of rest) {
    let most = 0;
    for (const stacks of takesWith(card.face, pot)) {
      const gain = worthOfStacks(stacks) + worthOfCard(card.face);
      const safe = stacks.reduce(
        (chance, s) =>
          chance *
          (s.build
            ? chanceNone(unseen, s.build.value, between)
            : 0.8 ** (count - 1)),
        1,
      );
      most = Math.max(most, gain * safe);
    }
    future = Math.max(future, most);
  }

  // Taking last on the last deal also wins what is left in the pot.
  const lastDeal = view.stock.length === 0;
  const sweep =
    lastDeal && move.type === "take" && rest.length <= 1
      ? 0.5 * worthOfStacks(pot)
      : 0;

  // An opponent's gain counts for less when there are more of them to share it.
  const against = 1 / (count - 1);
  return gainOf(now, move, pot.length, wips) - against * risk + future + sweep;
}
