import { nextRandom } from "@lutgarden/cards";
import { isJoker, isRedQueen, sameCard, standardDeck } from "./deck";
import { RED_QUEEN_DRAW } from "./game";
import { bestSequence, canOpen, type HandCard, nextCards } from "./moves";
import { jumpPenalty, rankDistance } from "./ranks";
import { penaltyPoints } from "./score";
import type { Action, Card, GameView, TurnOptions } from "./types";

/**
 * How well a grandmother plays. None of them cheats: every level sees only her own view (her
 * own hand, the discard pile and how many cards the others hold), so the cards are dealt fair
 * and luck still counts.
 *
 * - easy: puts down a card that fits, and sometimes a second; jumps with any card.
 * - medium: mostly puts down as many cards as she can (now and then just the first that
 *   fits), and jumps as cheaply as she can.
 * - hard: like medium, but gets rid of high spades and red queens first and saves her black
 *   queens for later.
 * - master: weighs every move: what her hand would still be worth if someone went out now,
 *   how likely the next player is to fit the card she leaves on top (counting the cards that
 *   are already on the discard pile), whether her remaining cards still connect, and when a
 *   red queen hurts most.
 */
export const STRENGTHS = ["easy", "medium", "hard", "master"] as const;
export type Strength = (typeof STRENGTHS)[number];

export interface BotOptions {
  /** How well she plays; "hard" when left out. */
  strength?: Strength;
}

/** Penalty points a card is worth on its own: its rank for spades, 1 for the rest. */
function cardWeight(card: Card): number {
  return card.suit === "spades" ? card.rank : 1;
}

/**
 * The card to jump with: the one that costs the fewest penalty cards, preferring a red queen
 * (the next player draws too) and otherwise the card that would weigh most in the hand.
 */
function bestJump(top: Card, cards: readonly HandCard[]): HandCard | null {
  const value = (h: HandCard) =>
    -jumpPenalty(top, h.card) * 100 +
    (isRedQueen(h.card) ? 150 : 0) +
    cardWeight(h.card);
  return cards.reduce<HandCard | null>(
    (best, h) => (best === null || value(h) > value(best) ? h : best),
    null,
  );
}

type PlayOptions = Extract<TurnOptions, { kind: "play" }>;

interface Table {
  view: GameView;
  top: Card;
  hand: HandCard[];
}

/**
 * A grandmother at the table, played by the computer. She only sees her own view, so she
 * can't cheat. See `Strength` for how each level plays.
 */
export function chooseAction(
  view: GameView,
  { strength = "hard" }: BotOptions = {},
): Action | null {
  const options = view.options;
  if (options.kind === "wait") return null;
  if (options.kind === "pass") return { type: "pass" };

  const top = view.discardPile.at(-1)?.face;
  const hand: HandCard[] = [];
  for (const c of view.players[view.me]?.hand ?? []) {
    if (c.face) hand.push({ id: c.id, card: c.face });
  }
  if (!top || hand.length === 0) return null;
  const table: Table = { view, top, hand };

  switch (strength) {
    case "easy":
      return playEasy(table, options);
    case "medium":
      return playMedium(table, options);
    case "hard":
      return playHard(table, options);
    case "master":
      return playMaster(table, options);
  }
}

// --- Easy -----------------------------------------------------------------------------------

/**
 * A random number that depends only on what she sees, so the same view always gives the same
 * move (games stay replayable) while different turns still differ.
 */
function seededRandom(view: GameView): () => number {
  let seed = view.turn * 7919 + view.me * 104_729;
  for (const c of view.players[view.me]?.hand ?? []) {
    for (const ch of c.id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  }
  return () => {
    const [value, next] = nextRandom(seed);
    seed = next;
    return value;
  };
}

function pick<T>(items: readonly T[], random: () => number): T | undefined {
  return items[Math.floor(random() * items.length)];
}

function playEasy({ view, top, hand }: Table, options: TurnOptions): Action {
  const random = seededRandom(view);
  if (options.kind === "jump") {
    const card = pick(hand, random) as HandCard;
    return { type: "jump", cardId: card.id };
  }
  const starts = hand.filter((h) =>
    (options as PlayOptions).startCards.includes(h.id),
  );
  const sequence = [pick(starts, random) as HandCard];
  // Now and then she sees that another card follows, and puts it down too.
  while (random() < 0.4) {
    const fits = nextCards(
      top,
      sequence.map((h) => h.card),
      hand.filter((h) => !sequence.includes(h)),
    );
    const next = pick(fits, random);
    const card = hand.find((h) => h.id === next);
    if (!card) break;
    sequence.push(card);
  }
  return { type: "play", cardIds: sequence.map((h) => h.id) };
}

// --- Medium ---------------------------------------------------------------------------------

function playMedium({ view, top, hand }: Table, options: TurnOptions): Action {
  if (options.kind === "jump") {
    const cheapest = hand.reduce((best, h) =>
      jumpPenalty(top, h.card) < jumpPenalty(top, best.card) ? h : best,
    );
    return { type: "jump", cardId: cheapest.id };
  }
  // One turn in three she stops after the first card that fits, without looking further.
  if (seededRandom(view)() < 1 / 3) {
    const first = hand.find((h) =>
      (options as PlayOptions).startCards.includes(h.id),
    ) as HandCard;
    return { type: "play", cardIds: [first.id] };
  }
  const sequence = bestSequence(top, hand, (s) => s.length);
  return { type: "play", cardIds: sequence.map((h) => h.id) };
}

// --- Hard -----------------------------------------------------------------------------------

/**
 * - Playing: she puts down as many cards as she can, preferring to get rid of high spades and
 *   red queens (which make the next player draw) and saving black queens (jokers) for later.
 * - Jumping: see bestJump.
 * - Keeping a joker: when only a black queen fits and she still has plenty of cards, she jumps
 *   instead, as long as that costs just one card.
 */
function playHard({ top, hand }: Table, options: TurnOptions): Action | null {
  if (options.kind === "jump") {
    const jump = bestJump(top, hand);
    return jump ? { type: "jump", cardId: jump.id } : null;
  }
  const play = options as PlayOptions;

  const score = (sequence: readonly HandCard[]) => {
    let total = sequence.length * 100;
    if (sequence.length === hand.length) total += 10_000;
    for (const h of sequence) {
      total += cardWeight(h.card);
      if (isRedQueen(h.card)) total += 150;
      if (isJoker(h.card)) total -= 30;
    }
    return total;
  };
  const sequence = bestSequence(top, hand, score);
  if (sequence.length === 0) return null;

  const onlyJokers = sequence.every((h) => isJoker(h.card));
  if (play.canJump && onlyJokers && hand.length > 3) {
    const others = hand.filter((h) => !play.startCards.includes(h.id));
    const jump = bestJump(top, others);
    if (jump && jumpPenalty(top, jump.card) === 1) {
      return { type: "jump", cardId: jump.id };
    }
  }
  return { type: "play", cardIds: sequence.map((h) => h.id) };
}

// --- Master ---------------------------------------------------------------------------------

/** What one card in hand costs her in tempo: one more card to get rid of before she is out. */
const CARD_COST = 6;
/** Penalty points a card drawn blind is worth on average (a quarter of them are spades). */
const BLIND_CARD_POINTS = 3;

const EVERY_CARD = standardDeck();

/**
 * How much the cards left in her hand would cost if someone went out now, scaled by how
 * likely that is: the fewer cards an opponent holds, the closer the end of the round.
 */
function danger(view: GameView): number {
  const fewest = Math.min(
    ...view.players.flatMap((p, i) => (i === view.me ? [] : [p.hand.length])),
  );
  if (fewest <= 1) return 1.4;
  if (fewest === 2) return 0.8;
  if (fewest === 3) return 0.45;
  return 0.25;
}

/** Pairs of cards that could follow each other in one turn later: same rank or one apart. */
function connections(cards: readonly Card[]): number {
  let count = 0;
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i] as Card;
      const b = cards[j] as Card;
      if (a.rank === b.rank) count++;
      else if (a.suit === b.suit && rankDistance(a.rank, b.rank) <= 2) count++;
    }
  }
  return count;
}

function playMaster({ view, top, hand }: Table, options: TurnOptions): Action {
  const count = view.players.length;
  const nextPlayer = view.players[(view.me + 1) % count];
  const nextHand = nextPlayer?.hand.length ?? 7;
  const risk = danger(view);

  // Cards she hasn't seen: not in her hand and not on the discard pile. The next player's
  // cards are among these; that is all she knows about them.
  const seen = [
    ...hand.map((h) => h.card),
    ...view.discardPile.flatMap((c) => (c.face ? [c.face] : [])),
  ];
  const unseen = EVERY_CARD.filter((c) => !seen.some((s) => sameCard(s, c)));

  // The chance that the next player has nothing for this top card and must jump.
  const stuckCache = new Map<string, number>();
  const nextIsStuck = (card: Card, extra: number): number => {
    const key = `${card.suit}${card.rank}:${extra}`;
    const cached = stuckCache.get(key);
    if (cached !== undefined) return cached;
    const fits = unseen.filter((c) => canOpen(card, c)).length;
    const miss = unseen.length > 0 ? 1 - fits / unseen.length : 0;
    const chance = miss ** (nextHand + extra);
    stuckCache.set(key, chance);
    return chance;
  };

  /** What her hand is worth after this move, ending with `last` on the table. */
  const worth = (rest: readonly Card[], last: Card, redQueens: number) => {
    if (rest.length === 0) return 1_000_000;
    let total = -rest.length * CARD_COST;
    total -= penaltyPoints(rest) * risk;
    total += connections(rest) * 1.5;
    for (const c of rest) {
      // A black queen is a card that fits almost always: worth keeping, the club most.
      if (isJoker(c)) total += c.suit === "clubs" ? 5 : 2;
      // A red queen is best saved for when the next player is close to going out.
      if (isRedQueen(c) && nextHand > 3) total += 2;
    }
    const forced = redQueens * RED_QUEEN_DRAW;
    const nearOut = nextHand <= 2 ? 3 : 1;
    total += forced * CARD_COST * nearOut;
    // If the next player can't follow, she jumps and draws about two cards.
    total +=
      nextIsStuck(last, forced) * 2 * CARD_COST * (nextHand <= 2 ? 2 : 1);
    return total;
  };

  /** A jump with this card: she draws penalty cards blind. */
  const jumpWorth = (h: HandCard) => {
    const rest = hand.filter((o) => o !== h).map((o) => o.card);
    const drawn = jumpPenalty(top, h.card);
    return (
      worth(rest, h.card, isRedQueen(h.card) ? 1 : 0) -
      drawn * (CARD_COST + BLIND_CARD_POINTS * risk)
    );
  };
  const bestOf = (cards: readonly HandCard[]) =>
    cards.reduce((best, h) => (jumpWorth(h) > jumpWorth(best) ? h : best));

  if (options.kind === "jump") {
    return { type: "jump", cardId: bestOf(hand).id };
  }
  const play = options as PlayOptions;

  const sequenceWorth = (sequence: readonly HandCard[]) => {
    const rest = hand.filter((h) => !sequence.includes(h)).map((h) => h.card);
    const last = (sequence.at(-1) as HandCard).card;
    const redQueens = sequence.filter((h) => isRedQueen(h.card)).length;
    return worth(rest, last, redQueens);
  };
  const sequence = bestSequence(top, hand, sequenceWorth);

  if (play.canJump) {
    const others = hand.filter((h) => !play.startCards.includes(h.id));
    if (others.length > 0) {
      const jump = bestOf(others);
      if (jumpWorth(jump) > sequenceWorth(sequence)) {
        return { type: "jump", cardId: jump.id };
      }
    }
  }
  return { type: "play", cardIds: sequence.map((h) => h.id) };
}
