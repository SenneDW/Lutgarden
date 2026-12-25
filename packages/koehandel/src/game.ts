import { nextRandom, shuffle } from "@lutgarden/cards";
import {
  ALL_MONEY,
  DONKEY_PAYOUTS,
  MONEY_COUNTS,
  START_MONEY,
  scoreOf,
  suggestPayment,
  sumOf,
} from "./money";
import {
  type Action,
  ANIMALS,
  type Animal,
  type ApplyResult,
  type Auction,
  type CardId,
  type Estimate,
  type GameEvent,
  type GameState,
  type GameView,
  MONEY_VALUES,
  type MoneyCard,
  type MoneyValue,
  type MoneyView,
  type Trade,
  type TradeOption,
  type TurnOptions,
} from "./types";

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 5;
/** Every bid is a multiple of this. */
export const BID_STEP = 10;
/** How many events a game remembers. */
const LOG_LENGTH = 40;

export interface NewGameOptions {
  seed: number;
  playerNames: string[];
  /** Two animals at a time under the hammer: the short version of the game. */
  quick?: boolean;
}

export function createGame({
  seed,
  playerNames,
  quick = false,
}: NewGameOptions): GameState {
  const count = playerNames.length;
  if (count < MIN_PLAYERS) throw new Error("A game needs 3 players or more");
  if (count > MAX_PLAYERS) throw new Error("A game takes 5 players at most");

  // Ids are given after the shuffle, so a face-down animal's id says nothing.
  const [order, afterShuffle] = shuffle(
    ANIMALS.flatMap((animal) => [animal, animal, animal, animal]),
    seed,
  );
  const animals: Record<CardId, Animal> = {};
  const deck = order.map((animal, i) => {
    animals[`a${i}`] = animal;
    return `a${i}`;
  });

  const money: Record<CardId, MoneyValue> = {};
  const bank: CardId[] = [];
  for (const value of MONEY_VALUES) {
    for (let i = 0; i < MONEY_COUNTS[value]; i++) {
      const id = `m${bank.length}`;
      money[id] = value;
      bank.push(id);
    }
  }
  const [chance, rng] = nextRandom(afterShuffle);
  const starter = Math.floor(chance * count);
  const start = sumOf(START_MONEY.map((value) => ({ value })));

  let state: GameState = {
    version: 1,
    animals,
    money,
    players: playerNames.map((name) => ({ name, animals: [], money: [] })),
    deck,
    bank,
    quick,
    phase: "playing",
    step: "choose",
    current: starter,
    turnPlayer: starter,
    auction: null,
    trade: null,
    donkeys: 0,
    estimates: playerNames.map(() =>
      playerNames.map(() => ({ amount: start, sure: true })),
    ),
    log: [],
    turn: 1,
    rng,
  };
  for (const value of START_MONEY) state = payOut(state, value);
  return state;
}

/** Everyone gets one card of this value from the bank. Doesn't touch the estimates. */
function payOut(state: GameState, value: MoneyValue): GameState {
  const bank = [...state.bank];
  const players = state.players.map((p) => {
    const at = bank.findIndex((id) => state.money[id] === value);
    if (at < 0) return p;
    const [id] = bank.splice(at, 1);
    return { ...p, money: [...p.money, id as CardId] };
  });
  return { ...state, bank, players };
}

const worthOf = (state: GameState, id: CardId): MoneyValue => {
  const value = state.money[id];
  if (value === undefined) throw new Error(`Unknown money ${id}`);
  return value;
};

const animalOf = (state: GameState, id: CardId): Animal => {
  const animal = state.animals[id];
  if (!animal) throw new Error(`Unknown animal ${id}`);
  return animal;
};

const worth = (state: GameState, ids: readonly CardId[]): number =>
  ids.reduce((sum, id) => sum + worthOf(state, id), 0);

function cardsOf(state: GameState, player: number): MoneyCard[] {
  return (state.players[player]?.money ?? []).map((id) => ({
    id,
    value: worthOf(state, id),
  }));
}

/** All the money a player has. */
const purse = (state: GameState, player: number) =>
  worth(state, state.players[player]?.money ?? []);

function countOf(state: GameState, player: number, animal: Animal): number {
  return (state.players[player]?.animals ?? []).filter(
    (id) => state.animals[id] === animal,
  ).length;
}

/**
 * The trades a player can offer: every animal they share with someone else. A complete
 * quartet lies with one player, so nobody can trade for it.
 */
export function tradeOptions(state: GameState, player: number): TradeOption[] {
  const options: TradeOption[] = [];
  for (const animal of ANIMALS) {
    const mine = countOf(state, player, animal);
    if (mine === 0) continue;
    for (let k = 1; k < state.players.length; k++) {
      const target = (player + k) % state.players.length;
      const theirs = countOf(state, target, animal);
      if (theirs === 0) continue;
      options.push({ animal, target, stake: mine > 1 && theirs > 1 ? 2 : 1 });
    }
  }
  return options;
}

function record(state: GameState, event: GameEvent, late = false): GameState {
  const seq = (state.log.at(-1)?.seq ?? 0) + 1;
  return {
    ...state,
    log: [...state.log, { seq, late, event }].slice(-LOG_LENGTH),
  };
}

/** Changes what players believe of `about`'s money; `watchers` see the exact amount. */
function noteMoney(
  state: GameState,
  about: number,
  change: (known: Estimate, watcher: number) => Estimate,
): GameState {
  return {
    ...state,
    estimates: state.estimates.map((row, watcher) =>
      row.map((known, i) => (i === about ? change(known, watcher) : known)),
    ),
  };
}

const noteChange = (state: GameState, about: number, amount: number) =>
  noteMoney(state, about, (known) => ({
    ...known,
    amount: Math.max(0, known.amount + amount),
  }));

/**
 * New ids for money that gets another owner. With the old ones, a card that comes back later
 * would tell its first owner that it passed between two others, whose trade is a secret.
 */
function renewed(
  state: GameState,
  ids: readonly CardId[],
): [GameState, CardId[]] {
  const money = { ...state.money };
  let next = Math.max(...Object.keys(money).map((id) => +id.slice(1))) + 1;
  const fresh = ids.map((id) => {
    const value = worthOf(state, id);
    delete money[id];
    const renamed = `m${next++}`;
    money[renamed] = value;
    return renamed;
  });
  return [{ ...state, money }, fresh];
}

/** Puts money cards that lie on the table in a hand. */
function receive(
  state: GameState,
  to: number,
  ids: readonly CardId[],
): GameState {
  const [s, fresh] = renewed(state, ids);
  return {
    ...s,
    players: s.players.map((p, i) =>
      i === to ? { ...p, money: [...p.money, ...fresh] } : p,
    ),
  };
}

/** Moves money cards from one hand to another. */
function handOver(
  state: GameState,
  from: number,
  to: number,
  ids: readonly CardId[],
): GameState {
  const left = {
    ...state,
    players: state.players.map((p, i) =>
      i === from
        ? { ...p, money: p.money.filter((id) => !ids.includes(id)) }
        : p,
    ),
  };
  return receive(left, to, ids);
}

function giveAnimals(
  state: GameState,
  to: number,
  ids: readonly CardId[],
): GameState {
  return {
    ...state,
    players: state.players.map((p, i) => {
      const rest = p.animals.filter((id) => !ids.includes(id));
      return { ...p, animals: i === to ? [...rest, ...ids] : rest };
    }),
  };
}

/** The turn is over: the next player to the left who can do something. */
function endTurn(state: GameState): GameState {
  const count = state.players.length;
  const rested: GameState = {
    ...state,
    auction: null,
    trade: null,
    step: "choose",
  };
  for (let k = 1; k <= count; k++) {
    const player = (state.turnPlayer + k) % count;
    if (rested.deck.length > 0 || tradeOptions(rested, player).length > 0) {
      return { ...rested, turnPlayer: player, current: player };
    }
  }
  // Nothing left to auction and every quartet is complete.
  return { ...rested, phase: "match-over" };
}

/** The highest bid a player may make in this auction. */
function bidLimit(state: GameState, auction: Auction, player: number): number {
  return auction.exposed.includes(player) ? purse(state, player) : ALL_MONEY;
}

const lowestBid = (auction: Auction) => (auction.high?.amount ?? 0) + BID_STEP;

/** The next bidder after `last`, or the end of the bidding when nobody is left. */
function nextBidder(state: GameState, last: number): GameState {
  const auction = state.auction;
  if (!auction) return state;
  const count = state.players.length;
  for (let k = 1; k <= count; k++) {
    const player = (last + k) % count;
    if (
      player !== auction.auctioneer &&
      player !== auction.high?.player &&
      !auction.passed[player] &&
      bidLimit(state, auction, player) >= lowestBid(auction)
    ) {
      return { ...state, step: "bid", current: player };
    }
  }
  if (auction.high) {
    return { ...state, step: "decide", current: auction.auctioneer };
  }
  const won = giveAnimals(state, auction.auctioneer, auction.cardIds);
  return endTurn(
    record(won, {
      type: "free",
      player: auction.auctioneer,
      animals: auction.cardIds.map((id) => animalOf(state, id)),
    }),
  );
}

function openAuction(state: GameState, player: number, late: boolean) {
  const deck = [...state.deck];
  const cardIds: CardId[] = [];
  for (let i = 0; i < (state.quick ? 2 : 1); i++) {
    const id = deck.pop();
    if (id) cardIds.push(id);
  }
  const animals = cardIds.map((id) => animalOf(state, id));
  let s: GameState = { ...state, deck };
  let payout = 0;
  for (const animal of animals) {
    if (animal !== "donkey") continue;
    const value = DONKEY_PAYOUTS[s.donkeys] ?? 0;
    s = { ...payOut(s, value), donkeys: s.donkeys + 1 };
    for (let i = 0; i < s.players.length; i++) s = noteChange(s, i, value);
    payout += value;
  }
  s = {
    ...s,
    auction: {
      auctioneer: player,
      cardIds,
      high: null,
      passed: s.players.map(() => false),
      exposed: [],
      payment: null,
    },
  };
  s = record(
    s,
    { type: "auction", player, animals, payout: payout > 0 ? payout : null },
    late,
  );
  return nextBidder(s, player);
}

/** The auctioneer decided: the buyer pays, or shows that the money isn't there. */
function settleAuction(
  state: GameState,
  auction: Auction,
  buyback: boolean,
  late: boolean,
): GameState {
  const high = auction.high;
  if (!high) return state;
  const from = buyback ? auction.auctioneer : high.player;
  const to = buyback ? high.player : auction.auctioneer;
  const total = purse(state, from);
  if (total < high.amount) {
    // Bid more than they have: everyone sees the money, and the auction starts again.
    const shown = noteMoney(state, from, () => ({ amount: total, sure: true }));
    const again: Auction = {
      ...auction,
      high: null,
      passed: state.players.map(() => false),
      exposed: [...auction.exposed, from],
    };
    return nextBidder(
      record(
        { ...shown, auction: again },
        { type: "exposed", player: from, amount: high.amount, total },
        late,
      ),
      auction.auctioneer,
    );
  }
  return {
    ...state,
    auction: { ...auction, payment: { from, to, buyback } },
    step: "pay",
    current: from,
  };
}

function pay(
  state: GameState,
  auction: Auction,
  cardIds: readonly CardId[],
  late: boolean,
): GameState {
  const { payment, high } = auction;
  if (!payment || !high) return state;
  const paid = worth(state, cardIds);
  let s = handOver(state, payment.from, payment.to, cardIds);
  s = noteChange(noteChange(s, payment.from, -paid), payment.to, paid);
  s = giveAnimals(s, payment.from, auction.cardIds);
  return endTurn(
    record(
      s,
      {
        type: "sold",
        seller: payment.to,
        buyer: payment.from,
        buyback: payment.buyback,
        amount: high.amount,
        paid,
        animals: auction.cardIds.map((id) => animalOf(state, id)),
      },
      late,
    ),
  );
}

/** The money cards of an offer leave the challenger's hand and lie face down on the table. */
function makeOffer(
  state: GameState,
  trade: Trade,
  cardIds: readonly CardId[],
  late: boolean,
): GameState {
  const { from, to, animal, stake } = trade;
  const s: GameState = {
    ...state,
    players: state.players.map((p, i) =>
      i === from
        ? { ...p, money: p.money.filter((id) => !cardIds.includes(id)) }
        : p,
    ),
    trade: { ...trade, offer: [...cardIds] },
    step: "respond",
    current: to,
  };
  return record(
    s,
    {
      type: "offer",
      from,
      to,
      animal,
      stake,
      cards: cardIds.length,
      amount: worth(state, cardIds),
    },
    late,
  );
}

/** The animals at stake go from the loser of a trade to the winner. */
function moveStake(state: GameState, trade: Trade, winner: number): GameState {
  const loser = winner === trade.from ? trade.to : trade.from;
  const ids = (state.players[loser]?.animals ?? [])
    .filter((id) => state.animals[id] === trade.animal)
    .slice(-trade.stake);
  return giveAnimals(state, winner, ids);
}

/** `amount` went from one player to another; only the two of them saw how much. */
function noteSecret(
  state: GameState,
  trade: Trade,
  toChallenger: number,
): GameState {
  const { from, to } = trade;
  const saw = (watcher: number) => watcher === from || watcher === to;
  const change = (amount: number) => (known: Estimate, watcher: number) =>
    saw(watcher)
      ? { ...known, amount: Math.max(0, known.amount + amount) }
      : { ...known, sure: false };
  return noteMoney(
    noteMoney(state, from, change(toChallenger)),
    to,
    change(-toChallenger),
  );
}

function accept(state: GameState, trade: Trade, late: boolean): GameState {
  const { from, to, animal, stake, offer } = trade;
  const amount = worth(state, offer);
  let s = receive(state, to, offer);
  s = moveStake(noteSecret(s, trade, -amount), trade, from);
  return endTurn(
    record(
      s,
      {
        type: "accepted",
        from,
        to,
        animal,
        stake,
        cards: offer.length,
        amount,
      },
      late,
    ),
  );
}

function counter(
  state: GameState,
  trade: Trade,
  cardIds: readonly CardId[],
  late: boolean,
): GameState {
  const { from, to, animal, stake, offer, attempt } = trade;
  const offered = worth(state, offer);
  const countered = worth(state, cardIds);
  // Both keep what they got from the other, whoever gets the animal.
  let s = handOver(state, to, from, cardIds);
  s = receive(s, to, offer);
  const equal = offered === countered;
  const again = equal && attempt === 1;
  // That the first offers were equal is public, so everyone knows that nobody's total changed.
  if (!again) s = noteSecret(s, trade, countered - offered);
  const winner = again ? null : countered > offered ? to : from;
  s = record(
    s,
    {
      type: "traded",
      from,
      to,
      animal,
      stake,
      offer: offered,
      counter: countered,
      offerCards: offer.length,
      counterCards: cardIds.length,
      winner,
    },
    late,
  );
  if (winner === null) {
    return {
      ...s,
      trade: { ...trade, offer: [], attempt: 2 },
      step: "reoffer",
      current: from,
    };
  }
  return endTurn(moveStake(s, trade, winner));
}

/** Money cards out of this player's own hand, each at most once. */
function ownMoney(
  state: GameState,
  player: number,
  ids: readonly CardId[],
): boolean {
  const hand = state.players[player]?.money ?? [];
  return (
    Array.isArray(ids) &&
    new Set(ids).size === ids.length &&
    ids.every((id) => hand.includes(id))
  );
}

/** An offer is one card or more; nothing at all only for someone without any money. */
function validOffer(
  state: GameState,
  player: number,
  ids: readonly CardId[],
): boolean {
  const hand = state.players[player]?.money ?? [];
  return ownMoney(state, player, ids) && (ids.length > 0 || hand.length === 0);
}

/** The state after this action, or null when the rules don't allow it. */
function perform(
  state: GameState,
  player: number,
  action: Action,
  late: boolean,
): GameState | null {
  const { step, auction, trade } = state;
  switch (action.type) {
    case "auction":
      if (step !== "choose" || state.deck.length === 0) return null;
      return openAuction(state, player, late);
    case "trade": {
      if (step !== "choose") return null;
      const option = tradeOptions(state, player).find(
        (o) => o.animal === action.animal && o.target === action.target,
      );
      if (!option || !validOffer(state, player, action.cardIds)) return null;
      const { animal, target, stake } = option;
      return makeOffer(
        state,
        { from: player, to: target, animal, stake, offer: [], attempt: 1 },
        action.cardIds,
        late,
      );
    }
    case "bid": {
      if (step !== "bid" || !auction) return null;
      const { amount } = action;
      if (
        !Number.isInteger(amount) ||
        amount % BID_STEP !== 0 ||
        amount < lowestBid(auction) ||
        amount > bidLimit(state, auction, player)
      ) {
        return null;
      }
      const next = { ...auction, high: { player, amount } };
      return nextBidder(
        record({ ...state, auction: next }, { type: "bid", player, amount }),
        player,
      );
    }
    case "pass": {
      if (step !== "bid" || !auction) return null;
      const passed = auction.passed.map((p, i) => p || i === player);
      return nextBidder(
        record(
          { ...state, auction: { ...auction, passed } },
          { type: "pass", player },
          late,
        ),
        player,
      );
    }
    case "sell":
      if (step !== "decide" || !auction) return null;
      return settleAuction(state, auction, false, late);
    case "buy":
      if (step !== "decide" || !auction?.high) return null;
      if (purse(state, player) < auction.high.amount) return null;
      return settleAuction(state, auction, true, late);
    case "pay":
      if (step !== "pay" || !auction?.high) return null;
      if (!ownMoney(state, player, action.cardIds)) return null;
      if (worth(state, action.cardIds) < auction.high.amount) return null;
      return pay(state, auction, action.cardIds, late);
    case "accept":
      if (step !== "respond" || !trade) return null;
      return accept(state, trade, late);
    case "counter":
      if (step !== "respond" || !trade) return null;
      if (!validOffer(state, player, action.cardIds)) return null;
      return counter(state, trade, action.cardIds, late);
    case "reoffer":
      if (step !== "reoffer" || !trade) return null;
      if (!validOffer(state, player, action.cardIds)) return null;
      return makeOffer(state, trade, action.cardIds, late);
    default:
      // Moves can come from the network: anything unknown is just not allowed.
      return null;
  }
}

function act(
  state: GameState,
  player: number,
  action: Action | null,
  late: boolean,
): ApplyResult {
  if (state.phase !== "playing") return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  const next = action && perform(state, player, action, late);
  return next
    ? { ok: true, state: { ...next, turn: state.turn + 1 } }
    : { ok: false, error: "illegal-move" };
}

export function applyAction(
  state: GameState,
  player: number,
  action: Action,
): ApplyResult {
  return act(state, player, action, false);
}

/**
 * The hourglass of `player` ran out: the table does the most ordinary thing for them. It
 * auctions (or, when everything is sold, offers its lowest card for the first trade there
 * is), passes, sells, pays as cheaply as possible, or accepts an offer.
 */
export function timeOut(state: GameState, player: number): ApplyResult {
  const cards = cardsOf(state, player).sort((a, b) => a.value - b.value);
  const lowest = cards.slice(0, 1).map((c) => c.id);
  const action = ((): Action | null => {
    switch (state.step) {
      case "choose": {
        if (state.deck.length > 0) return { type: "auction" };
        const [option] = tradeOptions(state, player);
        if (!option) return null;
        const { animal, target } = option;
        return { type: "trade", animal, target, cardIds: lowest };
      }
      case "bid":
        return { type: "pass" };
      case "decide":
        return { type: "sell" };
      case "pay": {
        const ids = suggestPayment(cards, state.auction?.high?.amount ?? 0);
        return ids && { type: "pay", cardIds: ids };
      }
      case "respond":
        return { type: "accept" };
      case "reoffer":
        return { type: "reoffer", cardIds: lowest };
    }
  })();
  return act(state, player, action, true);
}

export function turnOptions(state: GameState, player: number): TurnOptions {
  if (state.phase !== "playing" || state.current !== player) {
    return { kind: "wait" };
  }
  const { auction, trade } = state;
  switch (state.step) {
    case "choose":
      return {
        kind: "choose",
        canAuction: state.deck.length > 0,
        trades: tradeOptions(state, player),
      };
    case "bid":
      if (!auction) break;
      return {
        kind: "bid",
        min: lowestBid(auction),
        max: bidLimit(state, auction, player),
      };
    case "decide":
      if (!auction?.high) break;
      return {
        kind: "decide",
        amount: auction.high.amount,
        bidder: auction.high.player,
        canBuy: purse(state, player) >= auction.high.amount,
      };
    case "pay":
      if (!auction?.high || !auction.payment) break;
      return {
        kind: "pay",
        amount: auction.high.amount,
        to: auction.payment.to,
      };
    case "respond":
      if (!trade) break;
      return {
        kind: "respond",
        from: trade.from,
        animal: trade.animal,
        stake: trade.stake,
        cards: trade.offer.length,
      };
    case "reoffer":
      if (!trade) break;
      return {
        kind: "reoffer",
        target: trade.to,
        animal: trade.animal,
        stake: trade.stake,
      };
  }
  return { kind: "wait" };
}

/** A trade's amounts are only for the two who traded (the offer only for who made it). */
function eventFor(event: GameEvent, me: number): GameEvent {
  if (event.type === "offer") {
    return me === event.from ? event : { ...event, amount: null };
  }
  if (event.type !== "accepted" && event.type !== "traded") return event;
  if (me === event.from || me === event.to) return event;
  return event.type === "accepted"
    ? { ...event, amount: null }
    : { ...event, offer: null, counter: null };
}

export function viewFor(state: GameState, me: number): GameView {
  // Once the game is over the money is worth nothing, and everyone may see it.
  const over = state.phase !== "playing";
  const moneyOf = (ids: readonly CardId[], owner: number, place: string) =>
    ids.map(
      (id, i): MoneyView =>
        owner === me
          ? { id, value: worthOf(state, id) }
          : { id: `${place}-${i}`, value: over ? worthOf(state, id) : null },
    );
  const { auction, trade } = state;

  return {
    me,
    players: state.players.map((p, i) => {
      const animals = p.animals.map((id) => ({
        id,
        animal: animalOf(state, id),
      }));
      const score = scoreOf(animals.map((a) => a.animal));
      return {
        name: p.name,
        animals,
        money: moneyOf(p.money, i, `p${i}`),
        estimate:
          i === me
            ? { amount: purse(state, i), sure: true }
            : (state.estimates[me]?.[i] ?? { amount: 0, sure: false }),
        quartets: score.quartets,
        score: score.total,
      };
    }),
    deck: state.deck,
    donkeys: state.donkeys,
    quick: state.quick,
    phase: state.phase,
    step: state.step,
    current: state.current,
    turnPlayer: state.turnPlayer,
    auction: auction && {
      auctioneer: auction.auctioneer,
      cards: auction.cardIds.map((id) => ({ id, animal: animalOf(state, id) })),
      high: auction.high,
      passed: auction.passed,
      exposed: auction.exposed,
      payment: auction.payment,
    },
    trade: trade && {
      from: trade.from,
      to: trade.to,
      animal: trade.animal,
      stake: trade.stake,
      offer: moneyOf(trade.offer, trade.from, "offer"),
      attempt: trade.attempt,
    },
    log: state.log.map((entry) => ({
      ...entry,
      event: eventFor(entry.event, me),
    })),
    turn: state.turn,
    options: turnOptions(state, me),
  };
}
