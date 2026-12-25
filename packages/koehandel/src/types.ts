/**
 * Koehandel: a bidding and bluffing game with its own cards, for 3 to 5 players. Ten kinds of
 * animals, four of each, are auctioned one by one; players also trade the animals they both
 * have for a hidden amount of money. Only complete quartets count, and more quartets multiply
 * the score. There is no change: whoever can't pay exactly, pays more.
 */

/** Opaque id. For a hidden card it says nothing about the card. */
export type CardId = string;

/** From the cheapest to the dearest quartet. */
export const ANIMALS = [
  "rooster",
  "goose",
  "cat",
  "dog",
  "sheep",
  "goat",
  "donkey",
  "pig",
  "cow",
  "horse",
] as const;
export type Animal = (typeof ANIMALS)[number];

/** What a complete quartet is worth. */
export const ANIMAL_VALUES: Readonly<Record<Animal, number>> = {
  rooster: 10,
  goose: 40,
  cat: 90,
  dog: 160,
  sheep: 250,
  goat: 350,
  donkey: 500,
  pig: 650,
  cow: 800,
  horse: 1000,
};

export const MONEY_VALUES = [0, 10, 50, 100, 200, 500] as const;
export type MoneyValue = (typeof MONEY_VALUES)[number];

export interface AnimalCard {
  id: CardId;
  animal: Animal;
}

export interface MoneyCard {
  id: CardId;
  value: MoneyValue;
}

export interface Player {
  name: string;
  /** The animals lie open on the table. */
  animals: CardId[];
  /** The money is in the hand, hidden from the others. */
  money: CardId[];
}

/**
 * What the player `current` has to do now.
 * - choose: at the start of a turn: auction the top animal, or offer someone a trade.
 * - bid: bid on the animal, or pass for the rest of this auction.
 * - decide: the auctioneer sells to the highest bidder, or buys at that price.
 * - pay: the buyer picks the money cards.
 * - respond: accept the hidden offer, or make a hidden counteroffer.
 * - reoffer: offer and counteroffer were equal: the challenger offers again.
 */
export type Step = "choose" | "bid" | "decide" | "pay" | "respond" | "reoffer";

export type Phase = "playing" | "match-over";

export interface Bid {
  player: number;
  amount: number;
}

export interface Auction {
  auctioneer: number;
  /** The animals under the hammer: one, or two in a quick game. */
  cardIds: CardId[];
  high: Bid | null;
  /** Per player: passed in this auction. A pass is final. */
  passed: boolean[];
  /**
   * Players who bid more than they had in this auction. They showed all their money and can't
   * bid more than that when the auction is done over.
   */
  exposed: number[];
  /** Who has to pay whom, once the auctioneer decided; null before that. */
  payment: { from: number; to: number; buyback: boolean } | null;
}

export interface Trade {
  /** The challenger. */
  from: number;
  to: number;
  animal: Animal;
  /** How many of that animal are at stake: 2 when both have at least two, otherwise 1. */
  stake: 1 | 2;
  /** The challenger's money cards, face down on the table; empty while they offer again. */
  offer: CardId[];
  /** 2 after equal offers: when they are equal again, the challenger gets the animal. */
  attempt: 1 | 2;
}

/**
 * What happened, for the notes beside the table. `amount` fields of a trade are null for
 * whoever wasn't part of it (see `viewFor`); everything else is public.
 */
export type GameEvent =
  /** `payout`: an animal was the donkey, so everyone got this much from the bank. */
  | {
      type: "auction";
      player: number;
      animals: Animal[];
      payout: number | null;
    }
  | { type: "bid"; player: number; amount: number }
  | { type: "pass"; player: number }
  /** Nobody bid: the auctioneer keeps the animals for free. */
  | { type: "free"; player: number; animals: Animal[] }
  /** The buyer couldn't pay and showed `total`; the auction is done over. */
  | { type: "exposed"; player: number; amount: number; total: number }
  /** `buyback`: the auctioneer used the right to buy. `paid` can be more than `amount`. */
  | {
      type: "sold";
      seller: number;
      buyer: number;
      buyback: boolean;
      amount: number;
      paid: number;
      animals: Animal[];
    }
  | {
      type: "offer";
      from: number;
      to: number;
      animal: Animal;
      stake: 1 | 2;
      cards: number;
      amount: number | null;
    }
  | {
      type: "accepted";
      from: number;
      to: number;
      animal: Animal;
      stake: 1 | 2;
      cards: number;
      amount: number | null;
    }
  /**
   * Both offers changed hands. `winner` gets the animals; null when they were equal the first
   * time and the challenger offers again.
   */
  | {
      type: "traded";
      from: number;
      to: number;
      animal: Animal;
      stake: 1 | 2;
      offer: number | null;
      counter: number | null;
      offerCards: number;
      counterCards: number;
      winner: number | null;
    };

export interface LogEntry {
  /** Goes up by one for every entry of a game. */
  seq: number;
  /** The hourglass ran out, so the table did this for the player. */
  late: boolean;
  event: GameEvent;
}

/** The full truth of a game. Only the engine (and the table server) sees this. */
export interface GameState {
  version: 1;
  /** Every animal card and every money card of the game. */
  animals: Record<CardId, Animal>;
  money: Record<CardId, MoneyValue>;
  players: Player[];
  /** Animals still to be auctioned, face down; the last one is on top. */
  deck: CardId[];
  /** Money nobody has yet. */
  bank: CardId[];
  /** A quick game auctions two animals at a time. */
  quick: boolean;
  phase: Phase;
  step: Step;
  /** Who has to act now. */
  current: number;
  /** Whose turn it is: the auctioneer or challenger. */
  turnPlayer: number;
  auction: Auction | null;
  trade: Trade | null;
  /** Donkeys turned up so far. */
  donkeys: number;
  /**
   * What a player who paid attention knows of the others' money: `estimates[a][b]` is what
   * player a believes b has. `sure` is false once b traded without a seeing the amounts.
   * An offer on the table still counts as the challenger's money.
   */
  estimates: Estimate[][];
  /** The last events, oldest first. */
  log: LogEntry[];
  /** Goes up by one with every action. */
  turn: number;
  /** State of the seeded random generator, so every game can be replayed. */
  rng: number;
}

export interface Estimate {
  amount: number;
  sure: boolean;
}

export type Action =
  /** choose: turn up the top animal and auction it. */
  | { type: "auction" }
  /** choose: offer `target` a trade for `animal` with these money cards, face down. */
  | { type: "trade"; animal: Animal; target: number; cardIds: CardId[] }
  /** bid: a multiple of 10 above the highest bid. */
  | { type: "bid"; amount: number }
  /** bid: out of this auction. */
  | { type: "pass" }
  /** decide: the highest bidder gets the animal and pays you. */
  | { type: "sell" }
  /** decide: you keep the animal and pay the highest bidder. */
  | { type: "buy" }
  /** pay: with these cards, worth at least the amount. */
  | { type: "pay"; cardIds: CardId[] }
  /** respond: take the hidden offer and hand over the animal. */
  | { type: "accept" }
  /** respond: a hidden offer of your own; whoever offered most gets the animal. */
  | { type: "counter"; cardIds: CardId[] }
  /** reoffer: the challenger's second offer. */
  | { type: "reoffer"; cardIds: CardId[] };

/** Why a move was refused. A code, not a message: the UI decides how to say it. */
export type ApplyError = "game-over" | "not-your-turn" | "illegal-move";

export type ApplyResult =
  | { ok: true; state: GameState }
  | { ok: false; error: ApplyError };

/** A trade a player can offer now. */
export interface TradeOption {
  animal: Animal;
  target: number;
  stake: 1 | 2;
}

/** What a player can do right now. */
export type TurnOptions =
  | { kind: "wait" }
  | { kind: "choose"; canAuction: boolean; trades: TradeOption[] }
  /**
   * `min`: the lowest bid that beats the highest. `max`: the highest bid allowed. That can be
   * more than you have: whoever then can't pay shows all their money, and the auction is done
   * over.
   */
  | { kind: "bid"; min: number; max: number }
  | { kind: "decide"; amount: number; bidder: number; canBuy: boolean }
  | { kind: "pay"; amount: number; to: number }
  | {
      kind: "respond";
      from: number;
      animal: Animal;
      stake: 1 | 2;
      cards: number;
    }
  | { kind: "reoffer"; target: number; animal: Animal; stake: 1 | 2 };

/** A money card as one player sees it: `value` is null when it is face down. */
export interface MoneyView {
  id: CardId;
  value: MoneyValue | null;
}

export interface PlayerView {
  name: string;
  /** Open on the table, in the order they were won. */
  animals: AnimalCard[];
  /**
   * Your own cards have their real id and value. Another player's cards are only backs, with
   * an id made of the seat and the position: it can't be followed from hand to hand.
   */
  money: MoneyView[];
  /**
   * What you can know of this player's money by paying attention. Someone else's offer on the
   * table is still in it; for yourself it is exactly what you hold in your hand.
   */
  estimate: Estimate;
  /** Complete quartets, in the order of `ANIMALS`. */
  quartets: Animal[];
  /** The score when the game would end now: the quartets' sum times their number. */
  score: number;
}

export interface AuctionView {
  auctioneer: number;
  cards: AnimalCard[];
  high: Bid | null;
  passed: boolean[];
  exposed: number[];
  payment: Auction["payment"];
}

export interface TradeView {
  from: number;
  to: number;
  animal: Animal;
  stake: 1 | 2;
  /** Face up only for the challenger. */
  offer: MoneyView[];
  attempt: 1 | 2;
}

/** What one player is allowed to see. The UI only ever draws this. */
export interface GameView {
  me: number;
  players: PlayerView[];
  /** Face-down animals still to come; the last one is on top. Ids say nothing about them. */
  deck: CardId[];
  /** Donkeys turned up so far: the next one pays out more. */
  donkeys: number;
  quick: boolean;
  phase: Phase;
  step: Step;
  current: number;
  turnPlayer: number;
  auction: AuctionView | null;
  trade: TradeView | null;
  log: LogEntry[];
  turn: number;
  options: TurnOptions;
}
