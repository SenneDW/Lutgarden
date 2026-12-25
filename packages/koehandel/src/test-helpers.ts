import { nextRandom } from "@lutgarden/cards";
import { applyAction, tradeOptions, turnOptions } from "./game";
import { MONEY_COUNTS } from "./money";
import {
  type Action,
  ANIMALS,
  type Animal,
  type CardId,
  type GameState,
  MONEY_VALUES,
  type MoneyValue,
} from "./types";

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean);

/** Animals from space-separated names: "cow cow pig". */
export function animals(text: string): Animal[] {
  return words(text).map((word) => {
    const animal = ANIMALS.find((a) => a === word);
    if (!animal) throw new Error(`Unknown animal ${word}`);
    return animal;
  });
}

/** Money from space-separated values: "0 10 10 50". */
export function money(text: string): MoneyValue[] {
  return words(text).map((word) => {
    const value = MONEY_VALUES.find((v) => String(v) === word);
    if (value === undefined) throw new Error(`Unknown money ${word}`);
    return value;
  });
}

interface RiggedOptions {
  /** The animals and the money of each player. */
  players: { animals?: string; money?: string }[];
  /** The animals still to be auctioned; the first one is turned up first. */
  deck?: string;
  quick?: boolean;
  /** Who is at turn, at the start of it. */
  current?: number;
  /** Donkeys turned up before. */
  donkeys?: number;
}

/**
 * A game with chosen cards at the start of a turn, for testing one rule at a time. The money
 * comes out of the real 55 cards, so what the players don't have lies in the bank.
 */
export function rigged({
  players,
  deck = "",
  quick = false,
  current = 0,
  donkeys = 0,
}: RiggedOptions): GameState {
  const animalCards: Record<CardId, Animal> = {};
  const addAnimal = (animal: Animal) => {
    const id = `a${Object.keys(animalCards).length}`;
    animalCards[id] = animal;
    return id;
  };
  const moneyCards: Record<CardId, MoneyValue> = {};
  const bank: CardId[] = [];
  for (const value of MONEY_VALUES) {
    for (let i = 0; i < MONEY_COUNTS[value]; i++) {
      const id = `m${bank.length}`;
      moneyCards[id] = value;
      bank.push(id);
    }
  }
  const take = (value: MoneyValue) => {
    const at = bank.findIndex((id) => moneyCards[id] === value);
    if (at < 0) throw new Error(`No ${value} left in the bank`);
    return bank.splice(at, 1)[0] as CardId;
  };
  const seated = players.map((p, i) => ({
    name: `P${i}`,
    animals: animals(p.animals ?? "").map(addAnimal),
    money: money(p.money ?? "").map(take),
  }));
  const purses = seated.map((p) =>
    p.money.reduce((sum, id) => sum + (moneyCards[id] ?? 0), 0),
  );
  return {
    version: 1,
    animals: animalCards,
    money: moneyCards,
    players: seated,
    deck: animals(deck).reverse().map(addAnimal),
    bank,
    quick,
    phase: "playing",
    step: "choose",
    current,
    turnPlayer: current,
    auction: null,
    trade: null,
    donkeys,
    estimates: players.map(() =>
      purses.map((amount) => ({ amount, sure: true })),
    ),
    log: [],
    turn: 1,
    rng: 1,
  };
}

/** Does a move that has to be allowed. */
export function act(
  state: GameState,
  player: number,
  action: Action,
): GameState {
  const result = applyAction(state, player, action);
  if (!result.ok) throw new Error(`${result.error} (${action.type})`);
  return result.state;
}

/** Money cards in a player's hand with these values: "10 10 50". */
export function moneyIds(
  state: GameState,
  player: number,
  text: string,
): CardId[] {
  const hand = [...(state.players[player]?.money ?? [])];
  return money(text).map((value) => {
    const at = hand.findIndex((id) => state.money[id] === value);
    if (at < 0) throw new Error(`Player ${player} has no ${value} left`);
    return hand.splice(at, 1)[0] as CardId;
  });
}

/** What a player has in the hand, from low to high: "0 10 50". */
export function moneyOf(state: GameState, player: number): string {
  return (state.players[player]?.money ?? [])
    .map((id) => state.money[id] ?? 0)
    .sort((a, b) => a - b)
    .join(" ");
}

/** The animals in front of a player, sorted by name: "cow cow pig". */
export function animalsOf(state: GameState, player: number): string {
  return (state.players[player]?.animals ?? [])
    .map((id) => state.animals[id] ?? "")
    .sort()
    .join(" ");
}

export function purseOf(state: GameState, player: number): number {
  return (state.players[player]?.money ?? []).reduce(
    (sum, id) => sum + (state.money[id] ?? 0),
    0,
  );
}

/** Seeded random numbers as a function, for tests that play at random. */
export function randomFrom(seed: number): () => number {
  let rng = seed;
  return () => {
    const [value, next] = nextRandom(rng);
    rng = next;
    return value;
  };
}

/**
 * A random legal move for whoever is at turn. It bids and bluffs far wilder than the
 * grandmothers, also with money it doesn't have, so games pass through every corner of the
 * rules.
 */
export function randomMove(state: GameState, random: () => number): Action {
  const player = state.current;
  const options = turnOptions(state, player);
  const hand = state.players[player]?.money ?? [];
  const some = (): CardId[] => {
    const share = random();
    const picked = hand.filter(() => random() < share);
    return picked.length > 0 ? picked : hand.slice(0, 1);
  };
  switch (options.kind) {
    case "wait":
      throw new Error("Nobody has to move");
    case "choose": {
      const trades = tradeOptions(state, player);
      const trade = trades[Math.floor(random() * trades.length)];
      if (!trade || (options.canAuction && random() < 0.6)) {
        return { type: "auction" };
      }
      const { animal, target } = trade;
      return { type: "trade", animal, target, cardIds: some() };
    }
    case "bid": {
      if (random() < 0.4) return { type: "pass" };
      const room = Math.floor((options.max - options.min) / 10);
      const jump = Math.floor(random() ** 6 * (room + 1));
      return { type: "bid", amount: options.min + jump * 10 };
    }
    case "decide":
      return options.canBuy && random() < 0.4
        ? { type: "buy" }
        : { type: "sell" };
    case "pay": {
      // Lays down random cards until it is enough.
      const ids: CardId[] = [];
      let paid = 0;
      const rest = [...hand];
      while (paid < options.amount) {
        const [id] = rest.splice(Math.floor(random() * rest.length), 1);
        if (!id) throw new Error("Not enough money to pay");
        ids.push(id);
        paid += state.money[id] ?? 0;
      }
      return { type: "pay", cardIds: ids };
    }
    case "respond":
      return random() < 0.4
        ? { type: "accept" }
        : { type: "counter", cardIds: some() };
    case "reoffer":
      return { type: "reoffer", cardIds: some() };
  }
}
