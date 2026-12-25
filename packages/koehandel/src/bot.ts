import { nextRandom } from "@lutgarden/cards";
import { type Bluff, type Bluffer, planBluff } from "./bluff";
import { BID_STEP } from "./game";
import { suggestPayment, sumOf } from "./money";
import { type Kind, kindOf, Outlook } from "./outlook";
import {
  type Action,
  ANIMAL_VALUES,
  type Animal,
  type AuctionView,
  type CardId,
  type GameView,
  MONEY_VALUES,
  type MoneyCard,
  type TradeOption,
  type TurnOptions,
} from "./types";

/**
 * How well a computer player plays. None of them cheats: every level sees only its own view
 * (its own money, the animals on the table, and what anyone who pays attention can know of
 * the others' money).
 *
 * - easy: goes by the value on the card, by how many of the animal it already has and by how
 *   full its purse is. It doesn't see that every quartet multiplies the others or who else is
 *   after an animal, and now and then it takes an offer without thinking.
 * - medium: thinks of the points it can still make, with the multiplying and the animals to
 *   come, but only of its own: it doesn't mind who gets ahead, and doesn't keep track of the
 *   others' money. In a trade it offers part of what the animal is worth to it.
 * - hard: also keeps an eye on the others: what a deal does for their chances, and how much
 *   money they should have. Before it answers an offer, it thinks of what could be in it.
 * - master: also puts itself in the others' place: how far they would go in an auction,
 *   whether the auctioneer would rather buy, and whether a trade can wait. It plays every
 *   trade as the bluffing game it is, and bids only what it can pay exactly.
 */
export const STRENGTHS = ["easy", "medium", "hard", "master"] as const;
export type Strength = (typeof STRENGTHS)[number];

export interface BotOptions {
  /** How well it plays; "hard" when left out. */
  strength?: Strength;
}

/** What a computer player looks at when it has to move. */
interface Table {
  view: GameView;
  me: number;
  hand: MoneyCard[];
  purse: number;
  random: () => number;
}

type Options<K extends TurnOptions["kind"]> = Extract<TurnOptions, { kind: K }>;
type Decision = Options<"choose" | "bid" | "decide" | "respond" | "reoffer">;

const PASS: Action = { type: "pass" };
const AUCTION: Action = { type: "auction" };
const ACCEPT: Action = { type: "accept" };

/**
 * A computer player. It only sees its own view, so it can't cheat. See `Strength` for how
 * each level plays.
 */
export function chooseAction(
  view: GameView,
  { strength = "hard" }: BotOptions = {},
): Action | null {
  const { options, me } = view;
  const hand = (view.players[me]?.money ?? []).flatMap((c): MoneyCard[] =>
    c.value === null ? [] : [{ id: c.id, value: c.value }],
  );
  // What there is nothing to think about is the same for everyone.
  if (options.kind === "wait") return null;
  if (options.kind === "pay") {
    const cardIds = suggestPayment(hand, options.amount);
    return { type: "pay", cardIds: cardIds ?? hand.map((c) => c.id) };
  }
  if (options.kind === "choose" && options.trades.length === 0) return AUCTION;
  const random = seededRandom(view);
  if (options.kind === "respond") {
    if (hand.length === 0 || random() < boredom(view, options)) return ACCEPT;
  }
  const table: Table = { view, me, hand, purse: sumOf(hand), random };
  switch (strength) {
    case "easy":
      return playEasy(table, options);
    case "medium":
      return playByFeel(table, options, MEDIUM);
    case "hard":
      return playByFeel(table, options, HARD);
    case "master":
      return playMaster(table, options);
  }
}

/**
 * A random number that depends only on what it sees, so the same view always gives the same
 * move (games stay replayable) while different turns still differ.
 */
function seededRandom(view: GameView): () => number {
  let seed = view.turn * 7919 + view.me * 104_729;
  for (const c of view.players[view.me]?.money ?? []) {
    for (const ch of c.id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  }
  return () => {
    const [value, next] = nextRandom(seed);
    seed = next;
    return value;
  };
}

/** After this many trades for the same animal, someone gets bored with it. */
const LONG_DUEL = 5;

/**
 * How likely it is to just give in. Three people with the last four of an animal can keep
 * winning them back from each other. Whoever gives up their last one is out of it, so this
 * makes sure that it ends.
 */
function boredom(
  view: GameView,
  { animal, stake }: Options<"respond">,
): number {
  if (view.deck.length > 0) return 0;
  const herd = view.players[view.me]?.animals ?? [];
  if (herd.filter((c) => c.animal === animal).length > stake) return 0;
  const trades = view.log.filter(
    ({ event }) =>
      (event.type === "traded" || event.type === "accepted") &&
      event.animal === animal,
  ).length;
  return Math.max(0, trades - LONG_DUEL + 1) / 4;
}

// --- Money ----------------------------------------------------------------------------------

/** A whole number of tens. */
const tens = (amount: number) => Math.floor(amount / BID_STEP) * BID_STEP;

/**
 * Cards for a hidden offer of at least `amount`, with bluff cards to make it look like more.
 * Always at least one card, as long as there is one.
 */
function offerCards(
  hand: readonly MoneyCard[],
  amount: number,
  bluffs: number,
): CardId[] {
  const zeros = hand.filter((c) => c.value === 0).slice(0, bluffs);
  const ids = [
    ...(suggestPayment(hand, amount) ?? []),
    ...zeros.map((c) => c.id),
  ];
  if (ids.length > 0) return ids;
  const [lowest] = [...hand].sort((a, b) => a.value - b.value);
  return lowest ? [lowest.id] : [];
}

/** The highest amount up to `max` that `wanted` still says yes to; `from` when none does. */
function highest(
  from: number,
  max: number,
  wanted: (amount: number) => boolean,
): number {
  let yes = Math.floor(from / BID_STEP);
  let no = Math.floor(max / BID_STEP) + 1;
  while (no - yes > 1) {
    const middle = Math.floor((yes + no) / 2);
    if (wanted(middle * BID_STEP)) yes = middle;
    else no = middle;
  }
  return yes * BID_STEP;
}

// --- Easy -----------------------------------------------------------------------------------

/** How much dearer an animal gets with none, one, two and three of them in the herd. */
const FONDNESS = [0.5, 1, 2, 4] as const;

/** Money burns a hole in its pocket: with this much, it pays the full price and half more. */
const RICH = 600;

/** What someone who only looks at the value on the card would give for this animal. */
function askingPrice({ view, me, purse }: Table, animal: Animal): number {
  const herd = view.players[me]?.animals ?? [];
  const has = herd.filter((c) => c.animal === animal).length;
  const price = (ANIMAL_VALUES[animal] / 4) * (FONDNESS[has] ?? 1) + 20;
  return price * (0.5 + purse / RICH);
}

function playEasy(table: Table, options: Decision): Action {
  const { view, hand, purse, random } = table;
  const priceOf = (cards: readonly { animal: Animal }[]) =>
    cards.reduce((sum, c) => sum + askingPrice(table, c.animal), 0);
  const offer = (animal: Animal, stake: number, least: number) => {
    const price = askingPrice(table, animal) * stake;
    const amount = price * (least + (1 - least) * random());
    return tens(Math.min(purse, amount));
  };
  switch (options.kind) {
    case "choose": {
      if (options.canAuction && random() < 0.6) return AUCTION;
      const price = (t: TradeOption) => askingPrice(table, t.animal) * t.stake;
      const [best] = [...options.trades].sort((a, b) => price(b) - price(a));
      if (!best) return AUCTION;
      const amount = offer(best.animal, best.stake, 0.5);
      return tradeAction(best, offerCards(hand, amount, 1));
    }
    case "bid": {
      const price = priceOf(view.auction?.cards ?? []);
      const limit = tens(
        Math.min(purse, options.max, price * (0.8 + 0.4 * random())),
      );
      if (options.min > limit) return PASS;
      const jump = tens((limit - options.min) * (0.2 + 0.6 * random()));
      return { type: "bid", amount: options.min + jump };
    }
    case "decide": {
      const price = priceOf(view.auction?.cards ?? []);
      const cheap = options.amount < 0.7 * price;
      return { type: options.canBuy && cheap ? "buy" : "sell" };
    }
    case "respond": {
      if (random() < 0.2) return ACCEPT;
      const amount = offer(options.animal, options.stake, 0.3);
      return { type: "counter", cardIds: offerCards(hand, amount, 0) };
    }
    case "reoffer": {
      const amount = offer(options.animal, options.stake, 0.3);
      return { type: "reoffer", cardIds: offerCards(hand, amount, 1) };
    }
  }
}

function tradeAction(
  { animal, target }: TradeOption,
  cardIds: CardId[],
): Action {
  return { type: "trade", animal, target, cardIds };
}

// --- Medium and hard ------------------------------------------------------------------------

interface Feel {
  /** Looks at everyone's chances, not only at its own points. */
  watchful: boolean;
  /** The least it puts down in a trade, as a part of the fair price. */
  leastOffer: number;
  /** How much better a trade has to make its outlook before it leaves an auction for it. */
  tradeGain: number;
}

const MEDIUM: Feel = { watchful: false, leastOffer: 0.75, tradeGain: 0.03 };
const HARD: Feel = { watchful: true, leastOffer: 0.85, tradeGain: 0.15 };

const stakeOf = (animal: Animal, stake: 1 | 2): Kind[] =>
  stake === 2 ? [kindOf(animal), kindOf(animal)] : [kindOf(animal)];

const kindsOf = (auction: AuctionView | null): Kind[] =>
  (auction?.cards ?? []).map((c) => kindOf(c.animal));

function playByFeel(table: Table, options: Decision, feel: Feel): Action {
  const { view, me, hand, purse, random } = table;
  const { auction } = view;
  const outlook = new Outlook(view, feel.watchful);
  /** My outlook after `winner` gets the animals under the hammer. */
  const sold = (winner: number, other: number, amount: number) =>
    outlook.after(kindsOf(auction), winner, other, amount)[me] ?? 0;
  /** Part of the price at which it would as soon win the trade as lose it and be paid. */
  const offer = (animal: Animal, stake: 1 | 2, other: number) => {
    const kinds = stakeOf(animal, stake);
    const most = Math.min(purse, (outlook.purses[other] ?? 0) + BID_STEP);
    const fair = highest(0, most, (amount) => {
      const won = outlook.after(kinds, me, other, amount, true);
      const lost = outlook.after(kinds, other, me, amount, true);
      return (won[me] ?? 0) > (lost[me] ?? 0);
    });
    const { leastOffer } = feel;
    return tens(fair * (leastOffer + (1 - leastOffer) * random()));
  };
  switch (options.kind) {
    case "choose": {
      const now = outlook.now()[me] ?? 0;
      // The richer of the two wins more often than not.
      const promise = ({ animal, target, stake }: TradeOption) => {
        const kinds = stakeOf(animal, stake);
        const odds = purse / (purse + (outlook.purses[target] ?? 0) + 1);
        const won = outlook.after(kinds, me, target, 0, true)[me] ?? 0;
        const lost = outlook.after(kinds, target, me, 0, true)[me] ?? 0;
        return won * odds + lost * (1 - odds);
      };
      const [best] = options.trades
        .map((trade) => ({ trade, promise: promise(trade) }))
        .sort((a, b) => b.promise - a.promise);
      if (!best) return AUCTION;
      if (options.canAuction && best.promise < now * (1 + feel.tradeGain)) {
        return AUCTION;
      }
      const { animal, stake, target } = best.trade;
      const bluffs = random() < 0.5 ? 1 : 0;
      const amount = offer(animal, stake, target);
      return tradeAction(best.trade, offerCards(hand, amount, bluffs));
    }
    case "bid": {
      if (!auction) return PASS;
      const { auctioneer, high } = auction;
      const without = high
        ? sold(high.player, auctioneer, high.amount)
        : sold(auctioneer, auctioneer, 0);
      const wanted = (amount: number) => sold(me, auctioneer, amount) > without;
      const max = Math.min(purse, options.max);
      if (options.min > max || !wanted(options.min)) return PASS;
      const limit = highest(options.min, max, wanted);
      const jump = tens((limit - options.min) * (0.3 + 0.5 * random()));
      return { type: "bid", amount: options.min + jump };
    }
    case "decide": {
      const { bidder, amount, canBuy } = options;
      const better =
        canBuy && sold(me, bidder, amount) > sold(bidder, me, amount);
      return { type: better ? "buy" : "sell" };
    }
    case "respond": {
      if (feel.watchful) return answerOffer(table, outlook, options);
      const amount = offer(options.animal, options.stake, options.from);
      if (amount === 0) return ACCEPT;
      return { type: "counter", cardIds: offerCards(hand, amount, 0) };
    }
    case "reoffer": {
      const amount = offer(options.animal, options.stake, options.target);
      return { type: "reoffer", cardIds: offerCards(hand, amount, 1) };
    }
  }
}

// --- Master ---------------------------------------------------------------------------------

/** Bids on until it is this much worse off than without the animal: the others may stop. */
const EAGERNESS = 0.05;
/** How far it jumps at once towards what it expects to have to pay. */
const JUMP = 0.3;
/** How sure it is that the others see what is best for them (smaller is surer). */
const DOUBT = 0.02;
/** How many different amounts it considers for each side of a trade. */
const AMOUNTS = 8;
/** How many trades it works out. */
const TRADES = 6;
/** How much more it goes for its better offers, without ever being fully predictable. */
const FOCUS = 4;

function playMaster(table: Table, options: Decision): Action {
  const { view, me, hand, random } = table;
  const outlook = new Outlook(view, true);
  switch (options.kind) {
    case "choose":
      return chooseMaster(table, outlook, options);
    case "bid":
      return bidMaster(table, outlook, options);
    case "decide": {
      const { bidder, amount, canBuy } = options;
      // Selling to someone who can't pay costs nothing: everyone sees the money.
      if (!canBuy || cantPay(view, bidder, amount)) return { type: "sell" };
      const kinds = kindsOf(view.auction);
      const price = payable(hand).find((sum) => sum >= amount) ?? amount;
      const bought = outlook.after(kinds, me, bidder, price)[me] ?? 0;
      const sold = outlook.after(kinds, bidder, me, amount)[me] ?? 0;
      return { type: bought > sold ? "buy" : "sell" };
    }
    case "respond":
      return answerOffer(table, outlook, options);
    case "reoffer": {
      const { animal, stake, target } = options;
      const { odds, amounts } = planTrade(table, outlook, {
        kinds: stakeOf(animal, stake),
        other: target,
        asks: true,
        again: false,
      });
      const amount = pick(odds, amounts, random);
      return { type: "reoffer", cardIds: disguised(table, amount) };
    }
  }
}

/** Every amount that can be paid exactly, from 0 up. */
function payable(hand: readonly MoneyCard[]): number[] {
  const sums = new Set([0]);
  for (const { value } of hand) {
    if (value > 0) for (const sum of [...sums]) sums.add(sum + value);
  }
  return [...sums].sort((a, b) => a - b);
}

/** Everyone knows that this player doesn't have so much money. */
function cantPay(view: GameView, player: number, amount: number): boolean {
  const estimate = view.players[player]?.estimate;
  return estimate?.sure === true && estimate.amount < amount;
}

/**
 * The outlook when `bidder` has the highest bid: the auctioneer sells or uses the right to
 * buy, whatever is likely better for them.
 */
function hammer(
  { me }: Table,
  outlook: Outlook,
  kinds: readonly Kind[],
  auctioneer: number,
  bidder: number,
  amount: number,
): number[] {
  const sold = outlook.after(kinds, bidder, auctioneer, amount);
  if ((outlook.purses[auctioneer] ?? 0) < amount) return sold;
  const bought = outlook.after(kinds, auctioneer, bidder, amount);
  const gain = (bought[auctioneer] ?? 0) - (sold[auctioneer] ?? 0);
  if (auctioneer === me) return gain > 0 ? bought : sold;
  const buys = 1 / (1 + Math.exp(-gain / DOUBT));
  return sold.map((s, i) => s * (1 - buys) + (bought[i] ?? 0) * buys);
}

/**
 * How far `bidder` would go: the most it can pay and still be better off than when `rival`
 * gets the animals for a little less. 0 when it wouldn't bid more than `from`.
 */
function limitOf(
  outlook: Outlook,
  kinds: readonly Kind[],
  auctioneer: number,
  bidder: number,
  rival: number,
  from: number,
): number {
  const limit = highest(from, outlook.purses[bidder] ?? 0, (amount) => {
    const won = outlook.after(kinds, bidder, auctioneer, amount);
    const lost =
      rival === auctioneer
        ? outlook.after(kinds, auctioneer, bidder, amount)
        : outlook.after(kinds, rival, auctioneer, amount - BID_STEP);
    return (won[bidder] ?? 0) > (lost[bidder] ?? 0);
  });
  return limit > from ? limit : 0;
}

/** The price when the two who want it most bid against each other. */
function priceFor(limits: readonly number[], least: number): number {
  const [first = 0, second = 0] = [...limits].sort((a, b) => b - a);
  return Math.max(least, BID_STEP, Math.min(first, second + BID_STEP));
}

function bidMaster(
  table: Table,
  outlook: Outlook,
  options: Options<"bid">,
): Action {
  const { view, me, hand, random } = table;
  const { auction } = view;
  // Only bids what it can pay exactly: for anything between, it would pay more anyway.
  const bids = payable(hand).filter(
    (sum) => sum >= options.min && sum <= options.max,
  );
  const [lowest] = bids;
  if (!auction || lowest === undefined) return PASS;
  const { auctioneer, high, passed } = auction;
  if (high && cantPay(view, high.player, high.amount)) return PASS;

  const kinds = kindsOf(auction);
  const now = high?.amount ?? 0;
  const rivals = view.players.flatMap((_, player) => {
    if (player === me || player === auctioneer || passed[player]) return [];
    const limit = limitOf(outlook, kinds, auctioneer, player, me, now);
    return [
      { player, limit: player === high?.player ? Math.max(limit, now) : limit },
    ];
  });
  rivals.sort((a, b) => b.limit - a.limit);
  const [first] = rivals;
  const expected = (bidder: number, amount: number) =>
    hammer(table, outlook, kinds, auctioneer, bidder, amount)[me] ?? 0;
  const limits = rivals.map((r) => r.limit);
  const without =
    first && first.limit > 0
      ? expected(first.player, priceFor(limits, now))
      : (outlook.after(kinds, auctioneer, auctioneer, 0)[me] ?? 0);
  const wanted = (amount: number) =>
    expected(me, amount) > without * (1 - EAGERNESS);
  if (!wanted(lowest)) return PASS;

  const limit = bids.filter(wanted).at(-1) ?? lowest;
  const target = Math.min(limit, (first?.limit ?? 0) + BID_STEP);
  const jump = JUMP + (1 - JUMP) * 0.5 * random();
  const aim = options.min + (target - options.min) * jump;
  const amount = bids.find((bid) => bid >= aim && bid <= limit);
  return { type: "bid", amount: amount ?? limit };
}

function chooseMaster(
  table: Table,
  outlook: Outlook,
  options: Options<"choose">,
): Action {
  const { view, me, random } = table;
  const others = view.players.map((_, i) => i).filter((i) => i !== me);
  /** What to expect of auctioning the next animal. */
  const auction = () =>
    outlook.expectNext((kind) => {
      const limits = others.map((player) => ({
        player,
        limit: limitOf(outlook, [kind], me, player, me, 0),
      }));
      const first = limits.reduce((a, b) => (b.limit > a.limit ? b : a));
      const price = priceFor(
        limits.map((l) => l.limit),
        0,
      );
      const after =
        first.limit > 0
          ? hammer(table, outlook, [kind], me, first.player, price)
          : outlook.after([kind], me, me, 0);
      return after[me] ?? 0;
    });
  let best = options.canAuction ? auction() : -1;
  let action: Action = AUCTION;
  const trades = options.trades
    .map((trade) => {
      const kinds = stakeOf(trade.animal, trade.stake);
      const won = outlook.after(kinds, me, trade.target, 0, true)[me] ?? 0;
      return { trade, kinds, won };
    })
    .sort((a, b) => b.won - a.won)
    .slice(0, TRADES);
  for (const { trade, kinds, won } of trades) {
    if (won <= best) continue;
    const { value, odds, amounts } = planTrade(table, outlook, {
      kinds,
      other: trade.target,
      asks: true,
      again: true,
    });
    if (value <= best) continue;
    best = value;
    action = tradeAction(trade, disguised(table, pick(odds, amounts, random)));
  }
  return action;
}

// --- Bluffing -------------------------------------------------------------------------------

/** Accepts a hidden offer, or answers it with one of its own. */
function answerOffer(
  table: Table,
  outlook: Outlook,
  { animal, stake, from, cards }: Options<"respond">,
): Action {
  const { view, hand, random } = table;
  // Nothing against nothing is another round, but only with a card on the table.
  const canTie =
    view.trade?.attempt === 1 && hand.some((card) => card.value === 0);
  const { odds, amounts } = planTrade(table, outlook, {
    kinds: stakeOf(animal, stake),
    other: from,
    asks: false,
    again: canTie,
    cards,
  });
  const amount = pick(odds, amounts, random);
  if (amount === 0 && !canTie) return ACCEPT;
  return { type: "counter", cardIds: disguised(table, amount) };
}

interface Haggle {
  /** The animals at stake. */
  kinds: readonly Kind[];
  /** Who the trade is with. */
  other: number;
  /** It is the challenger itself. */
  asks: boolean;
  /** Equal offers mean another round. */
  again: boolean;
  /** How many cards the other one put down, when there is an offer already. */
  cards?: number;
}

/** Works out a trade: what it could put down, how often, and what that is worth. */
function planTrade(
  { me, hand }: Table,
  outlook: Outlook,
  { kinds, other, asks, again, cards }: Haggle,
): Bluff & { amounts: readonly number[] } {
  const known = new Map<string, number[]>();
  const result = (winner: number, net: number, player: number): number => {
    const key = `${winner} ${net}`;
    let after = known.get(key);
    if (!after) {
      const loser = winner === me ? other : me;
      after = outlook.after(kinds, winner, loser, net, true);
      known.set(key, after);
    }
    return after[player] ?? 0;
  };
  const side = (player: number, rival: number, all: number[]): Bluffer => {
    const winning = (net: number) => result(player, net, player);
    const losing = (net: number) => result(rival, net, player);
    // Beyond this it would rather lose the animals for nothing than win them.
    const purse = outlook.purses[player] ?? 0;
    const most = highest(0, purse, (net) => winning(net) > losing(0));
    const amounts = all.filter((amount, i) => i === 0 || amount <= most);
    return { amounts: spread(amounts), winning, losing };
  };
  const canBluff = hand.length === 0 || hand.some((c) => c.value === 0);
  const mine = payable(hand);
  // An offer needs a card, so without a bluff card it can't be nothing. An answer can.
  const own = side(me, other, asks && !canBluff ? mine.slice(1) : mine);
  const most = Math.min(
    outlook.purses[other] ?? 0,
    (outlook.purses[me] ?? 0) + BID_STEP,
  );
  const theirs: number[] = [];
  for (let amount = 0; amount <= most; amount += BID_STEP) {
    if (fewestCards(amount) <= (cards ?? Infinity)) theirs.push(amount);
  }
  const plan = planBluff(own, side(other, me, theirs), {
    asks,
    again,
  });
  return { ...plan, amounts: own.amounts };
}

/** With fewer cards than this, an offer can't be this much. */
function fewestCards(amount: number): number {
  let rest = amount;
  let cards = 0;
  for (const value of [...MONEY_VALUES].reverse()) {
    if (value === 0) break;
    cards += Math.floor(rest / value);
    rest %= value;
  }
  return cards;
}

/** A handful of these amounts, evenly from the lowest to the highest. */
function spread(amounts: readonly number[]): number[] {
  if (amounts.length <= AMOUNTS) return [...amounts];
  const step = (amounts.length - 1) / (AMOUNTS - 1);
  return Array.from(
    { length: AMOUNTS },
    (_, i) => amounts[Math.round(i * step)] ?? 0,
  );
}

/** Draws one of the amounts, mostly one of the better ones. */
function pick(
  odds: readonly number[],
  amounts: readonly number[],
  random: () => number,
): number {
  const weights = odds.map((p) => p ** FOCUS);
  let left = random() * weights.reduce((sum, w) => sum + w, 0);
  const at = weights.findIndex((w) => {
    left -= w;
    return left < 0;
  });
  return amounts[at] ?? amounts[0] ?? 0;
}

/** An offer of one to three cards or more, so their number says little about the amount. */
function disguised({ hand, random }: Table, amount: number): CardId[] {
  const needed = suggestPayment(hand, amount)?.length ?? 0;
  const count = 1 + Math.floor(3 * random());
  return offerCards(hand, amount, Math.max(0, count - needed));
}
