import { nextRandom } from "@lutgarden/cards";
import {
  ACE_POWER,
  cardPower,
  type HandCard,
  type LegalPlay,
  legalPlays,
  power,
  WILD,
} from "./plays";
import {
  type Action,
  type GameView,
  isJoker,
  JOKERS,
  type Play,
  type Rank,
} from "./types";

/**
 * How well a computer player plays. None of them cheats: every level sees only its own view
 * (its own hand, the trick, how many cards of each rank were played and how many cards the
 * others hold).
 *
 * - easy: puts down a random legal play, and passes now and then when it could follow.
 * - medium: leads its lowest rank in full, and follows with the lowest rank it can put down
 *   in full, so a pair goes on a single whole; keeps its 2s and jokers until the hand is
 *   nearly empty.
 * - hard: like medium, and counts the cards still out: passes rather than break a set or
 *   spend 2s or aces early, and uses high cards and 2s to take the lead once its hand is down
 *   to a few groups.
 * - master: plans its hand as groups and counts the leads it still needs: it takes the lead
 *   exactly when it can then go out, watches how many cards the others have left, and leads
 *   sizes that players with few cards can't follow.
 *
 * As president or vicepresident, easy and medium give their lowest cards away; hard and master
 * rather get rid of a loose low card than break up a pair.
 */
export const STRENGTHS = ["easy", "medium", "hard", "master"] as const;
export type Strength = (typeof STRENGTHS)[number];

export interface BotOptions {
  /** How well it plays; "hard" when left out. */
  strength?: Strength;
}

/** The cards of one rank in hand (2s and jokers are kept apart). */
interface Group {
  rank: Rank;
  power: number;
  cards: HandCard[];
}

interface Table {
  view: GameView;
  hand: HandCard[];
  toBeat: Play | null;
  plays: LegalPlay[];
}

const PASS: Action = { type: "pass" };

function playAction(play: LegalPlay): Action {
  return { type: "play", cardIds: play.cardIds };
}

/**
 * A computer player. It only sees its own view, so it can't cheat. See `Strength` for how
 * each level plays.
 */
export function chooseAction(
  view: GameView,
  { strength = "hard" }: BotOptions = {},
): Action | null {
  const options = view.options;
  if (options.kind === "wait") return null;
  const hand: HandCard[] = [];
  for (const c of view.players[view.me]?.hand ?? []) {
    if (c.face) hand.push({ id: c.id, card: c.face });
  }
  if (hand.length === 0) return null;
  if (options.kind === "give") {
    const careful = strength === "hard" || strength === "master";
    return {
      type: "give",
      cardIds: giftFrom(hand, options.count, careful).map((h) => h.id),
    };
  }
  const toBeat =
    options.kind === "follow"
      ? { count: options.count, power: options.power }
      : null;
  const plays = legalPlays(hand, toBeat);
  if (plays.length === 0) return toBeat ? PASS : null;
  const table: Table = { view, hand, toBeat, plays };

  if (strength === "easy") return playEasy(table);
  // A play that empties the hand is always the best one.
  const finishing = plays.find((p) => p.count === hand.length);
  if (finishing) return playAction(finishing);
  switch (strength) {
    case "medium":
      return playMedium(table);
    case "hard":
      return playHard(table);
    case "master":
      return playMaster(table);
  }
}

/**
 * A random number that depends only on what it sees, so the same view always gives the same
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

function groupsOf(hand: readonly HandCard[]): {
  groups: Group[];
  wilds: HandCard[];
  jokers: HandCard[];
} {
  const byRank = new Map<Rank, HandCard[]>();
  const wilds: HandCard[] = [];
  const jokers: HandCard[] = [];
  for (const h of hand) {
    if (isJoker(h.card)) {
      jokers.push(h);
      continue;
    }
    if (h.card.rank === WILD) {
      wilds.push(h);
      continue;
    }
    const group = byRank.get(h.card.rank) ?? [];
    group.push(h);
    byRank.set(h.card.rank, group);
  }
  const groups = [...byRank].map(([rank, cards]) => ({
    rank,
    power: power(rank),
    cards,
  }));
  groups.sort((a, b) => a.power - b.power);
  return { groups, wilds, jokers };
}

/**
 * How many plays that may lose the lead it takes to get rid of this hand: one per rank, plus
 * the 2s. A joker doesn't count: it takes the lead whenever you want.
 */
function groupCount(hand: readonly HandCard[]): number {
  const { groups, wilds } = groupsOf(hand);
  return groups.length + (wilds.length > 0 ? 1 : 0);
}

function groupSize(hand: readonly HandCard[], rank: Rank): number {
  return hand.filter((h) => !isJoker(h.card) && h.card.rank === rank).length;
}

/** A play of a whole rank group, without 2s: following with it breaks nothing up. */
function isClean(hand: readonly HandCard[], play: LegalPlay): boolean {
  return (
    play.wilds === 0 &&
    play.natural !== null &&
    groupSize(hand, play.natural) === play.count
  );
}

function leadGroup(group: Group): Action {
  return { type: "play", cardIds: group.cards.map((h) => h.id) };
}

/** What goes down when there are no ranks left to lead: a joker first, then the 2s together. */
function leadLast(hand: readonly HandCard[]): Action {
  const { wilds, jokers } = groupsOf(hand);
  const cards = jokers.length > 0 ? jokers.slice(0, 1) : wilds;
  return { type: "play", cardIds: cards.map((h) => h.id) };
}

/**
 * The cards to give away: the lowest ones or, when careful, those that leave the best hand. A
 * rank less to play is worth about four steps in rank.
 */
function giftFrom(
  hand: readonly HandCard[],
  count: number,
  careful: boolean,
): HandCard[] {
  const lowest = [...hand].sort(
    (a, b) => cardPower(a.card) - cardPower(b.card),
  );
  if (!careful) return lowest.slice(0, count);
  const choices =
    count === 1
      ? lowest.map((h) => [h])
      : lowest.flatMap((a, i) => lowest.slice(i + 1).map((b) => [a, b]));
  const cost = (gift: readonly HandCard[]) =>
    gift.reduce((sum, h) => sum + cardPower(h.card), 0) +
    4 * groupCount(hand.filter((h) => !gift.includes(h)));
  return choices.reduce((best, gift) =>
    cost(gift) < cost(best) ? gift : best,
  );
}

function rest(hand: readonly HandCard[], play: LegalPlay): HandCard[] {
  return hand.filter((h) => !play.cardIds.includes(h.id));
}

// --- Easy -----------------------------------------------------------------------------------

function playEasy({ view, toBeat, plays }: Table): Action {
  const random = seededRandom(view);
  if (toBeat && random() < 0.15) return PASS;
  return playAction(plays[Math.floor(random() * plays.length)] as LegalPlay);
}

// --- Medium ---------------------------------------------------------------------------------

function playMedium({ hand, toBeat, plays }: Table): Action {
  if (!toBeat) {
    const lowest = groupsOf(hand).groups[0];
    return lowest ? leadGroup(lowest) : leadLast(hand);
  }
  const clean = plays.find((p) => isClean(hand, p));
  if (clean) return playAction(clean);
  const special = plays.filter((p) => p.wilds > 0 || p.natural === null).at(-1);
  return special && groupCount(hand) <= 2 ? playAction(special) : PASS;
}

// --- Card counting --------------------------------------------------------------------------

/** What the bot knows about the cards it hasn't seen: neither in its hand nor played. */
class Counter {
  private readonly unseen: number[];
  readonly opponents: { cards: number; passed: boolean }[];

  constructor(view: GameView, hand: readonly HandCard[]) {
    this.unseen = Array.from(
      { length: 14 },
      (_, rank) => (rank === 0 ? JOKERS.length : 4) - (view.played[rank] ?? 0),
    );
    for (const { card } of hand) {
      const rank = isJoker(card) ? 0 : card.rank;
      this.unseen[rank] = (this.unseen[rank] ?? 0) - 1;
    }
    this.opponents = view.players.flatMap((p, i) =>
      i === view.me || p.hand.length === 0
        ? []
        : [{ cards: p.hand.length, passed: p.passed }],
    );
  }

  /**
   * Whether some unseen cards could beat this play: enough cards of a higher rank, with the
   * unseen 2s helping out. An unseen joker always could, but players keep theirs for later, so
   * that risk is taken.
   */
  beatable({ count, power: p }: Play): boolean {
    const wilds = this.unseen[WILD] ?? 0;
    for (let rank = 1; rank <= 13; rank++) {
      if (rank === WILD || power(rank as Rank) <= p) continue;
      const naturals = this.unseen[rank] ?? 0;
      if (naturals > 0 && naturals + wilds >= count) return true;
    }
    return false;
  }

  /**
   * Whether this play would win the trick: nobody who can still play on it has enough cards,
   * or the unseen cards can't beat it.
   */
  wins(play: Play, inTrick: boolean): boolean {
    const able = this.opponents.filter(
      (o) => o.cards >= play.count && !(inTrick && o.passed),
    );
    return able.length === 0 || !this.beatable(play);
  }

  /** The fewest cards any opponent still in the round holds. */
  fewestCards(): number {
    return Math.min(...this.opponents.map((o) => o.cards));
  }
}

/** A group played in full as a lead, as a play. */
function groupPlay(group: Group): Play {
  return { count: group.cards.length, power: group.power };
}

/**
 * The groups of a hand as leads, with the 2s added to the strongest group (where they turn
 * it into a winner most often) or, when there is no other card, as a group of aces. Jokers are
 * left out: they never lose the lead.
 */
function plannedLeads(hand: readonly HandCard[]): Play[] {
  const { groups, wilds } = groupsOf(hand);
  const plays = groups.map(groupPlay);
  const top = plays.at(-1);
  if (wilds.length > 0) {
    if (top) top.count += wilds.length;
    else plays.push({ count: wilds.length, power: ACE_POWER });
  }
  return plays;
}

/**
 * How many leads this hand still needs that won't win their trick. With one or none, it can
 * go out on its own: lead the winners first (each wins the lead back), the last group last.
 */
function losingLeads(counter: Counter, hand: readonly HandCard[]): number {
  return plannedLeads(hand).filter((p) => !counter.wins(p, false)).length;
}

// --- Hard -----------------------------------------------------------------------------------

function playHard({ view, hand, toBeat, plays }: Table): Action {
  const counter = new Counter(view, hand);
  const groups = groupCount(hand);
  const few = groups <= 3;

  if (!toBeat) {
    const { groups: byRank, jokers } = groupsOf(hand);
    // A joker keeps the lead, and then the last rank goes down.
    if (byRank.length <= 1 && jokers.length > 0) return leadLast(hand);
    if (few) {
      const winner = byRank.find((g) => counter.wins(groupPlay(g), false));
      if (winner && byRank.length > 1) return leadGroup(winner);
    }
    const lowest = byRank[0];
    return lowest ? leadGroup(lowest) : leadLast(hand);
  }

  const clean = plays.find(
    (p) => isClean(hand, p) && (p.power < ACE_POWER || groups <= 5),
  );
  if (clean) return playAction(clean);
  if (few) {
    // Down to a few groups: spend high cards and 2s to take the lead.
    const winner = plays.find((p) => counter.wins(p, true));
    if (winner) return playAction(winner);
  }
  return PASS;
}

// --- Master ---------------------------------------------------------------------------------

function playMaster({ view, hand, toBeat, plays }: Table): Action {
  const counter = new Counter(view, hand);
  const groups = groupCount(hand);
  const fewest = counter.fewestCards();

  if (!toBeat) return leadMaster(counter, hand, fewest);

  // Take the lead exactly when the rest of the hand can then go out.
  const goingOut = plays.find(
    (p) => counter.wins(p, true) && losingLeads(counter, rest(hand, p)) <= 1,
  );
  if (goingOut) return playAction(goingOut);

  const danger = fewest <= 2;
  const clean = plays.find(
    (p) => isClean(hand, p) && (p.power < ACE_POWER || groups <= 5 || danger),
  );
  if (clean) return playAction(clean);

  // Someone is about to go out: stop them taking the lead, even at the cost of a set or a 2,
  // as long as it doesn't leave this hand needing more leads than before.
  if (danger) {
    const before = groupCount(hand);
    const stopper = plays.find(
      (p) => counter.wins(p, true) && groupCount(rest(hand, p)) <= before,
    );
    if (stopper) return playAction(stopper);
  }
  return PASS;
}

function leadMaster(
  counter: Counter,
  hand: readonly HandCard[],
  fewest: number,
): Action {
  const { groups, jokers } = groupsOf(hand);
  if (groups.length === 0) return leadLast(hand);
  // It can go out from here: lead a joker or another winner first, so it keeps the lead.
  if (losingLeads(counter, hand) <= 1 && jokers.length > 0) {
    return leadLast(hand);
  }
  if (losingLeads(counter, hand) <= 1 && groups.length > 1) {
    const winner = [...groups]
      .reverse()
      .find((g) => counter.wins(groupPlay(g), false));
    if (winner) return leadGroup(winner);
  }
  // Prefer a low lead that the players close to going out can't follow (too few cards).
  const cheap = groups.filter((g) => !counter.wins(groupPlay(g), false));
  const pool = cheap.length > 0 ? cheap : groups;
  const unfollowable = pool.find(
    (g) => g.cards.length > fewest && g.power < ACE_POWER - 2,
  );
  return leadGroup(unfollowable ?? (pool[0] as Group));
}
