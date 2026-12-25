import {
  type Card,
  type GameState,
  isJoker,
  type Place,
  type Rank,
  type Suit,
} from "./types";

const SUITS: Record<string, Suit> = {
  h: "hearts",
  d: "diamonds",
  c: "clubs",
  s: "spades",
};
const FACES: Record<string, Rank> = { A: 1, J: 11, Q: 12, K: 13 };

/**
 * A card from short text: "7c" is the 7 of clubs, "Qs" the queen of spades, "10h", "Ad"; "*r"
 * and "*b" are the red and the black joker.
 */
export function card(text: string): Card {
  if (text === "*r") return { joker: "red" };
  if (text === "*b") return { joker: "black" };
  const suit = SUITS[text.slice(-1)];
  const label = text.slice(0, -1);
  const rank = FACES[label] ?? Number(label);
  if (!suit || !Number.isInteger(rank) || rank < 1 || rank > 13) {
    throw new Error(`Unknown card ${text}`);
  }
  return { suit, rank: rank as Rank };
}

/** Several cards from space-separated short text: "5c 5d 2h". */
export function cards(text: string): Card[] {
  return text.trim() === "" ? [] : text.trim().split(/\s+/).map(card);
}

interface RiggedOptions {
  /** One string of cards per player. */
  hands: string[];
  /** The plays on the current trick, in order. */
  trick?: { player: number; cards: string }[];
  /** Cards from tricks already cleared this round. */
  cleared?: string;
  current?: number;
  leader?: number;
  passed?: boolean[];
  finished?: number[];
  places?: Place[] | null;
  round?: number;
  scores?: number[];
  scoreTarget?: number;
}

/** A game state with chosen cards, for testing one rule at a time. */
export function rigged({
  hands,
  trick = [],
  cleared = "",
  current = 0,
  leader,
  passed,
  finished = [],
  places = null,
  round = 1,
  scores,
  scoreTarget = 10,
}: RiggedOptions): GameState {
  const all: Record<string, Card> = {};
  let n = 0;
  const add = (c: Card) => {
    const id = `c${n++}`;
    all[id] = c;
    return id;
  };
  const players = hands.map((hand, i) => ({
    name: `P${i}`,
    hand: cards(hand).map(add),
  }));
  return {
    version: 3,
    cards: all,
    players,
    trick: trick.map((t) => ({
      player: t.player,
      cardIds: cards(t.cards).map(add),
    })),
    cleared: cards(cleared).map(add),
    passed: passed ?? hands.map(() => false),
    finished,
    places,
    exchange: [],
    phase: "playing",
    current,
    dealer: hands.length - 1,
    leader: leader ?? trick[0]?.player ?? current,
    round,
    scoreTarget,
    scores: scores ?? hands.map(() => 0),
    lastRound: null,
    lastMove: null,
    turn: 1,
    rng: 1,
    nextId: n,
  };
}

function same(a: Card, b: Card): boolean {
  if (isJoker(a) || isJoker(b)) {
    return isJoker(a) && isJoker(b) && a.joker === b.joker;
  }
  return a.suit === b.suit && a.rank === b.rank;
}

/** The ids in a player's hand, by short card text. */
export function idsOf(
  state: GameState,
  player: number,
  text: string,
): string[] {
  const hand = state.players[player]?.hand ?? [];
  return cards(text).map((wanted) => {
    const id = hand.find((h) => {
      const c = state.cards[h];
      return c !== undefined && same(c, wanted);
    });
    if (!id)
      throw new Error(`Player ${player} has no ${JSON.stringify(wanted)}`);
    return id;
  });
}

export function handOf(state: GameState, player: number): Card[] {
  return (state.players[player]?.hand ?? []).map(
    (id) => state.cards[id] as Card,
  );
}
