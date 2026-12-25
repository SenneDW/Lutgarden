import { createGame, type NewGameOptions } from "./game";
import type { Situation } from "./moves";
import type {
  Action,
  Build,
  Card,
  CardId,
  GameState,
  KnownCard,
  PotView,
  Rank,
  Suit,
} from "./types";

const SUIT_OF: Record<string, Suit> = {
  h: "hearts",
  d: "diamonds",
  c: "clubs",
  s: "spades",
};
const FACES: Record<string, Rank> = { A: 1, J: 11, Q: 12, K: 13 };

/** "10d" is the ten of diamonds, "As" the ace of spades. */
export function card(code: string): Card {
  const suit = SUIT_OF[code.slice(-1)];
  const name = code.slice(0, -1);
  const rank = FACES[name] ?? (Number(name) as Rank);
  if (!suit || !(rank >= 1 && rank <= 13)) throw new Error(`No card ${code}`);
  return { suit, rank };
}

/** In these tests a card's id is its own code, so moves read like the table. */
const known = (code: string): KnownCard => ({ id: code, face: card(code) });

/** "5h" lies loose; ["5h 2c", { value: 7 }] is a build of seven, by player 1. */
export type PotCode = string | [cards: string, build: Partial<Build>];

export function pot(...codes: PotCode[]): PotView[] {
  return codes.map((code, spot) => {
    const [cards, build] = typeof code === "string" ? [code, null] : code;
    return {
      spot,
      cards: cards.split(" ").map(known),
      build: build && { value: 0, double: false, owner: 1, ...build },
    };
  });
}

/** What player 0 sees with this hand and pot. */
export function situation(hand: string, lying: PotView[]): Situation {
  return { me: 0, hand: hand.split(" ").map(known), pot: lying };
}

export const take = (cardId: CardId, ...potIds: CardId[]): Action => ({
  type: "take",
  cardId,
  potIds,
});
export const build = (
  value: number,
  cardId: CardId,
  ...potIds: CardId[]
): Action => ({ type: "build", cardId, potIds, value });
export const lay = (cardId: CardId): Action => ({ type: "lay", cardId });

export interface Setup {
  hands: string[];
  pot?: PotCode[];
  stock?: string;
  taken?: string[];
  lastTaker?: number | null;
  scores?: number[];
  options?: Partial<NewGameOptions>;
}

const list = (codes: string | undefined) =>
  codes ? codes.split(" ").filter(Boolean) : [];

/** A game in the middle of a round, with exactly these cards. Player 0 is to move. */
export function setup({
  hands,
  pot: lying = [],
  stock,
  taken = [],
  lastTaker = null,
  scores,
  options,
}: Setup): GameState {
  const names = hands.map((_, i) => `P${i}`);
  const fresh = createGame({ seed: 1, playerNames: names, ...options });
  const stacks = pot(...lying);
  const cards: Record<CardId, Card> = {};
  const all = [
    ...hands.flatMap(list),
    ...stacks.flatMap((s) => s.cards.map((c) => c.id)),
    ...list(stock),
    ...taken.flatMap(list),
  ];
  for (const code of all) {
    if (cards[code]) throw new Error(`${code} is there twice`);
    cards[code] = card(code);
  }
  return {
    ...fresh,
    cards,
    players: hands.map((hand, i) => ({
      name: names[i] as string,
      hand: list(hand),
      taken: list(taken[i]),
      wips: [],
    })),
    stock: list(stock),
    pot: stacks.map((s) => ({
      spot: s.spot,
      cardIds: s.cards.map((c) => c.id),
      build: s.build,
    })),
    lastTaker,
    scores: scores ?? fresh.scores,
  };
}
