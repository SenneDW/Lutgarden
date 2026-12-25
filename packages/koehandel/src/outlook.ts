import { DONKEY_PAYOUTS, START_MONEY, sumOf } from "./money";
import { ANIMAL_VALUES, ANIMALS, type Animal, type GameView } from "./types";

/** An animal as its place in `ANIMALS`: the sums below go through all ten, very often. */
export type Kind = number;
export const kindOf = (animal: Animal): Kind => ANIMALS.indexOf(animal);
const VALUES = ANIMALS.map((animal) => ANIMAL_VALUES[animal]);

/** How strongly money decides who gets a quartet: twice the money is 1.5 times the chance. */
const MONEY_POWER = 0.6;
/** Someone without a penny can still get lucky. */
const POCKET_MONEY = 15;
/** Money from donkeys to come counts for what it will do in the last trades... */
const DONKEYS_LATER = 0.8;
/** ...but it doesn't help much to buy the next animals. */
const DONKEYS_SOON = 0.25;
/** Whoever has none of an animal yet still buys some, but less keenly. */
const NEWCOMER = 0.75;
/** Animals still to come count for more: everyone can plan for those. */
const TO_COME = 1.5;
/** How much to believe of an estimate after a trade nobody else saw the amounts of. */
const TRUST = 0.5;

/** Everyone's own points are divided by this, to be about as big as chances to win. */
const MANY_POINTS = 12_000;

const payouts = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0);

/**
 * How good a position is for everyone at the table, as far as one player can know it from
 * its view. Nobody can work out a whole game, so it is an estimate: each quartet will go to
 * someone who has some of it or can still buy some, more likely to whoever has more of the
 * animal and more money. From those chances follow the points to expect.
 *
 * `after` answers the question behind every decision in this game: what if this player gets
 * these animals, for this much money?
 */
export class Outlook {
  readonly count: number;
  /** What each player has, as far as this player knows. */
  readonly purses: readonly number[];
  private readonly herds: number[][];
  private readonly money: number[];
  /** Per kind: how many are still to be turned up. */
  private readonly deck: number[];
  /** What the donkeys will still bring everyone. */
  private readonly toCome: number;
  private readonly watchful: boolean;

  /**
   * `watchful`: looks at what everyone has, and sees the outlook as each one's chance to win.
   * Without it, the outlook is only the points to expect for oneself, and everyone else has
   * as much money as they got from the bank.
   */
  constructor(view: GameView, watchful: boolean) {
    this.count = view.players.length;
    this.watchful = watchful;
    this.herds = view.players.map((player) => {
      const herd = VALUES.map(() => 0);
      for (const { animal } of player.animals) add(herd, kindOf(animal), 1);
      return herd;
    });
    this.deck = VALUES.map(
      (_, kind) =>
        4 - this.herds.reduce((sum, herd) => sum + (herd[kind] ?? 0), 0),
    );
    for (const { animal } of view.auction?.cards ?? []) {
      add(this.deck, kindOf(animal), -1);
    }
    this.money = watchful ? believedPurses(view) : fairPurses(view);
    this.purses = this.money;
    this.toCome = payouts(DONKEY_PAYOUTS.slice(view.donkeys));
  }

  /** The outlook for each player as things are now. */
  now(): number[] {
    const { count, herds, money, deck } = this;
    // This runs hundreds of times for one move, hence the plain loops.
    const might: number[] = [];
    const reach: number[] = [];
    const points: number[] = [];
    const quartets: number[] = [];
    const alone: number[] = [];
    const claims: number[] = [];
    for (let p = 0; p < count; p++) {
      const purse = Math.max(0, money[p] ?? 0) + POCKET_MONEY;
      might.push((purse + DONKEYS_LATER * this.toCome) ** MONEY_POWER);
      reach.push((purse + DONKEYS_SOON * this.toCome) ** MONEY_POWER);
      points.push(0);
      quartets.push(0);
      alone.push(0);
      claims.push(0);
    }
    for (let kind = 0; kind < VALUES.length; kind++) {
      const left = deck[kind] ?? 0;
      let keenness = 0;
      if (left > 0) {
        for (let p = 0; p < count; p++) {
          keenness += (reach[p] ?? 0) * ((herds[p]?.[kind] ?? 0) + NEWCOMER);
        }
      }
      const share = left > 0 ? (TO_COME * left) / keenness : 0;
      let all = 0;
      for (let p = 0; p < count; p++) {
        const has = herds[p]?.[kind] ?? 0;
        const expects = has + share * (reach[p] ?? 0) * (has + NEWCOMER);
        const claim = expects * (might[p] ?? 0);
        claims[p] = claim;
        all += claim;
      }
      if (all === 0) continue;
      const value = VALUES[kind] ?? 0;
      for (let p = 0; p < count; p++) {
        const chance = (claims[p] ?? 0) / all;
        add(points, p, value * chance);
        add(quartets, p, chance);
        add(alone, p, value * chance * (1 - chance));
      }
    }
    // The points to expect of a sum of quartets times their number, when each is a chance.
    let total = 0;
    for (let p = 0; p < count; p++) {
      const score = (points[p] ?? 0) * (quartets[p] ?? 0) + (alone[p] ?? 0);
      // The most points win, so being ahead counts double.
      points[p] = this.watchful ? score * score : score / MANY_POINTS;
      total += points[p] ?? 0;
    }
    return this.watchful && total > 0 ? points.map((s) => s / total) : points;
  }

  /**
   * The outlook once `winner` got one of each of `kinds` and paid `amount` to `other`. The
   * animals come from the auction, or from `other` in a trade.
   */
  after(
    kinds: readonly Kind[],
    winner: number,
    other: number,
    amount: number,
    trade = false,
  ): number[] {
    const move = (sign: 1 | -1) => {
      for (const kind of kinds) {
        add(this.herds[winner], kind, sign);
        if (trade) add(this.herds[other], kind, -sign);
      }
      add(this.money, winner, -sign * amount);
      add(this.money, other, sign * amount);
    };
    move(1);
    const outlook = this.now();
    move(-1);
    return outlook;
  }

  /** What `ask` gives for each animal that can be turned up next, by how likely it is. */
  expectNext(ask: (kind: Kind) => number): number {
    const all = payouts(this.deck);
    let expected = 0;
    for (let kind = 0; kind < VALUES.length; kind++) {
      const left = this.deck[kind] ?? 0;
      if (left === 0) continue;
      add(this.deck, kind, -1);
      expected += (left / all) * ask(kind);
      add(this.deck, kind, 1);
    }
    return expected;
  }
}

function add(numbers: number[] | undefined, at: number, amount: number): void {
  if (numbers) numbers[at] = (numbers[at] ?? 0) + amount;
}

/** What everyone has: exact when it is sure, otherwise somewhere towards the average. */
function believedPurses(view: GameView): number[] {
  const known = (i: number) =>
    i === view.me || view.players[i]?.estimate.sure === true;
  const unsure = view.players.filter((_, i) => !known(i));
  const average =
    unsure.reduce((sum, p) => sum + p.estimate.amount, 0) /
    Math.max(1, unsure.length);
  return view.players.map(({ estimate }, i) =>
    known(i) ? estimate.amount : average + TRUST * (estimate.amount - average),
  );
}

/** Your own money, and for everyone else what the bank gave them so far. */
function fairPurses(view: GameView): number[] {
  const given =
    sumOf(START_MONEY.map((value) => ({ value }))) +
    payouts(DONKEY_PAYOUTS.slice(0, view.donkeys));
  return view.players.map(({ estimate }, i) =>
    i === view.me ? estimate.amount : given,
  );
}
