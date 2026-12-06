import type { Card, GameState, Phase, Rank, Suit } from "./types";

const SUITS: Record<string, Suit> = {
  h: "hearts",
  d: "diamonds",
  c: "clubs",
  s: "spades",
};
const FACES: Record<string, Rank> = { A: 1, J: 11, Q: 12, K: 13 };

/** A card from short text: "7c" is the 7 of clubs, "Qs" the queen of spades, "10h", "Ad". */
export function card(text: string): Card {
  const suit = SUITS[text.slice(-1)];
  const label = text.slice(0, -1);
  const rank = FACES[label] ?? Number(label);
  if (!suit || !Number.isInteger(rank) || rank < 1 || rank > 13) {
    throw new Error(`Unknown card ${text}`);
  }
  return { suit, rank: rank as Rank };
}

/** Several cards from space-separated short text: "5c 5d 6d". */
export function cards(text: string): Card[] {
  return text.trim() === "" ? [] : text.trim().split(/\s+/).map(card);
}

interface RiggedOptions {
  /** One string of cards per player. */
  hands: string[];
  /** The discard pile, bottom first: the last card is the top. */
  discard: string;
  /** The draw pile, bottom first: the last card is drawn first. */
  draw?: string;
  phase?: Phase;
  current?: number;
  round?: number;
  scores?: number[];
  scoreLimit?: number;
}

/** A game state with chosen cards, for testing one rule at a time. */
export function rigged({
  hands,
  discard,
  draw = "",
  phase = "playing",
  current = 0,
  round = 1,
  scores,
  scoreLimit = 100,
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
    version: 4,
    cards: all,
    players,
    discardPile: cards(discard).map(add),
    drawPile: cards(draw).map(add),
    phase,
    current,
    dealer: hands.length - 1,
    starter: 0,
    openingPasses: 0,
    round,
    scoreLimit,
    scores: scores ?? hands.map(() => 0),
    lastRound: null,
    lastMove: null,
    turn: 1,
    rng: 1,
    nextId: n,
  };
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
      return c?.suit === wanted.suit && c.rank === wanted.rank;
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

export function topOf(state: GameState): Card | undefined {
  const id = state.discardPile.at(-1);
  return id === undefined ? undefined : state.cards[id];
}
