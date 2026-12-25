/** One side of a hidden trade: what it can put down, and how it likes every outcome. */
export interface Bluffer {
  amounts: readonly number[];
  /** How good it is to win the animals and pay `net` more than you get. */
  winning: (net: number) => number;
  /** How good it is to lose them and get `net` more than you pay. */
  losing: (net: number) => number;
}

/** How often both sides think again about what the other will do. */
const ROUNDS = 60;
/** How often the other side is expected to do just anything. */
const WHIMS = 0.15;

export interface Bluff {
  /** For each of your amounts, how often to put it down. */
  odds: number[];
  /** What the trade is worth to you that way. */
  value: number;
}

/**
 * How to play a hidden trade. Both offers change hands and only the difference counts, so
 * there is no best amount: whoever is predictable is outbid by ten. This lets both sides
 * play the trade against each other again and again, each time doing more of what they regret
 * not having done, until neither can do much better ("regret matching").
 *
 * `asks`: you are the challenger, who wins equal offers the second time. The first time
 * (`again`), they mean another round, which can go either way.
 */
export function planBluff(
  me: Bluffer,
  other: Bluffer,
  { asks, again }: { asks: boolean; again: boolean },
): Bluff {
  const mine = me.amounts.map((a) =>
    other.amounts.map((b) => outcome(me, a - b, asks, again)),
  );
  const theirs = other.amounts.map((b) =>
    me.amounts.map((a) => outcome(other, b - a, !asks, again)),
  );
  const myRegrets = me.amounts.map(() => 0);
  const otherRegrets = other.amounts.map(() => 0);
  const plan = me.amounts.map(() => 0);
  let value = 0;
  let weight = 0;
  for (let round = 1; round <= ROUNDS; round++) {
    const myOdds = oddsFrom(myRegrets);
    const otherOdds = oddsFrom(otherRegrets);
    const whims = WHIMS / otherOdds.length;
    const expected = otherOdds.map((p) => p * (1 - WHIMS) + whims);
    const result = regret(myRegrets, myOdds, mine, expected);
    regret(otherRegrets, otherOdds, theirs, myOdds);
    // The later rounds, where both know each other better, count for more.
    myOdds.forEach((p, i) => {
      plan[i] = (plan[i] ?? 0) + round * p;
    });
    value += round * result;
    weight += round;
  }
  return { odds: plan.map((p) => p / weight), value: value / weight };
}

function outcome(
  { winning, losing }: Bluffer,
  net: number,
  asks: boolean,
  again: boolean,
): number {
  if (net > 0) return winning(net);
  if (net < 0) return losing(-net);
  if (again) return (winning(0) + losing(0)) / 2;
  return asks ? winning(0) : losing(0);
}

/** Does more of what would have been better; anything goes while there are no regrets. */
function oddsFrom(regrets: readonly number[]): number[] {
  const total = regrets.reduce((sum, r) => sum + r, 0);
  return regrets.map((r) => (total > 0 ? r / total : 1 / regrets.length));
}

/** Updates the regrets after a round, and returns how good it was. */
function regret(
  regrets: number[],
  odds: readonly number[],
  outcomes: readonly (readonly number[])[],
  other: readonly number[],
): number {
  const each = outcomes.map((row) =>
    row.reduce((sum, u, i) => sum + u * (other[i] ?? 0), 0),
  );
  const result = each.reduce((sum, u, i) => sum + u * (odds[i] ?? 0), 0);
  each.forEach((u, i) => {
    regrets[i] = Math.max(0, (regrets[i] ?? 0) + u - result);
  });
  return result;
}
