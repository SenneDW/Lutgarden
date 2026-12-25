import type {
  Action,
  Card,
  CardId,
  KnownCard,
  MoveProblem,
  PotView,
} from "./types";

/** Builds are worth at most this: only number cards add up, and the ace counts as 1. */
export const MAX_VALUE = 10;

/** What a card is worth when adding up; null for a jack, queen or king, which never add up. */
export function numberOf(card: Card): number | null {
  return card.rank <= MAX_VALUE ? card.rank : null;
}

/** What someone has to know to move: their own hand and what lies in the pot. */
export interface Situation {
  me: number;
  hand: readonly KnownCard[];
  pot: readonly PotView[];
}

const idsOf = (stacks: readonly PotView[]): CardId[] =>
  stacks.flatMap((s) => s.cards.map((c) => c.id));

const holds = (hand: readonly KnownCard[], rank: number) =>
  hand.some((c) => c.face.rank === rank);

const without = (hand: readonly KnownCard[], id: CardId) =>
  hand.filter((c) => c.id !== id);

/** The rank of a loose card; null for a build. */
const looseRank = (stack: PotView): number | null =>
  stack.build ? null : (stack.cards[0]?.face.rank ?? null);

/** A loose number card, which can add up with others. */
const isLooseNumber = (stack: PotView): boolean => {
  const rank = looseRank(stack);
  return rank !== null && rank <= MAX_VALUE;
};

/** Every way to pick loose cards that add up to `target`, as lists of indexes. */
function groupsAddingUpTo(
  numbers: readonly number[],
  target: number,
): number[][] {
  const found: number[][] = [];
  const pick = (from: number, left: number, chosen: number[]) => {
    if (left === 0) {
      if (chosen.length > 0) found.push(chosen);
      return;
    }
    for (let i = from; i < numbers.length; i++) {
      const value = numbers[i] as number;
      if (value <= left) pick(i + 1, left - value, [...chosen, i]);
    }
  };
  pick(0, target, []);
  return found;
}

/**
 * Into how many groups worth `target` each these numbers can be split, using all of them; null
 * when they can't be. No numbers at all make no groups.
 */
export function splitInto(
  numbers: readonly number[],
  target: number,
): number | null {
  const total = numbers.reduce((sum, n) => sum + n, 0);
  if (total % target !== 0) return null;
  const left = [...numbers].sort((a, b) => b - a);
  const fill = (rest: readonly number[]): boolean => {
    const [first, ...others] = rest;
    if (first === undefined) return true;
    if (first > target) return false;
    if (first === target) return fill(others);
    return groupsAddingUpTo(others, target - first).some((group) =>
      fill(others.filter((_, i) => !group.includes(i))),
    );
  };
  return fill(left) ? total / target : null;
}

/** The stacks these cards are; null when a card isn't there, or a build isn't whole. */
export function stacksOf(
  pot: readonly PotView[],
  ids: readonly CardId[],
): PotView[] | null {
  const chosen = new Set(ids);
  if (chosen.size !== ids.length) return null;
  const stacks = pot.filter((s) => s.cards.some((c) => chosen.has(c.id)));
  return idsOf(stacks).length === ids.length &&
    idsOf(stacks).every((id) => chosen.has(id))
    ? stacks
    : null;
}

function takeProblem(
  card: Card,
  stacks: readonly PotView[],
  pot: readonly PotView[],
): MoveProblem | null {
  if (stacks.length === 0) return "no-match";
  const value = numberOf(card);
  if (value === null) {
    if (!stacks.every((s) => looseRank(s) === card.rank)) return "no-match";
    const open = pot.filter((s) => looseRank(s) === card.rank).length;
    return stacks.length === (open === 3 ? 3 : 1) ? null : "face-count";
  }
  if (stacks.some((s) => s.build && s.build.value !== value)) return "no-match";
  const loose = stacks.filter((s) => !s.build);
  if (!loose.every(isLooseNumber)) return "no-match";
  const numbers = loose.map((s) => looseRank(s) as number);
  return splitInto(numbers, value) === null ? "no-match" : null;
}

/** What a build move makes: how many groups of its value, and whether it raised a build. */
export interface Built {
  groups: number;
  raised: boolean;
}

function buildOf(
  card: Card,
  stacks: readonly PotView[],
  value: number,
): Built | MoveProblem {
  const mine = numberOf(card);
  if (mine === null || value > MAX_VALUE) return "faces-dont-build";
  if (stacks.length === 0 || mine > value) return "no-match";
  const loose = stacks.filter((s) => !s.build);
  if (!loose.every(isLooseNumber)) return "faces-dont-build";
  const numbers = loose.map((s) => looseRank(s) as number);
  const others = stacks.filter((s) => s.build && s.build.value !== value);
  const [raised, ...more] = others;
  if (!raised) {
    const groups = splitInto([mine, ...numbers], value);
    return groups === null ? "no-match" : { groups, raised: false };
  }
  if (others.some((s) => s.build?.double)) return "double-is-fixed";
  if (more.length > 0) return "no-match";
  if ((raised.build?.value ?? 0) + mine !== value) return "no-match";
  const groups = splitInto(numbers, value);
  return groups === null ? "no-match" : { groups: groups + 1, raised: true };
}

/** What this build move would make; null when it isn't allowed. */
export function builtBy(
  { hand, pot }: Situation,
  action: Extract<Action, { type: "build" }>,
): Built | null {
  const card = hand.find((c) => c.id === action.cardId);
  const stacks = stacksOf(pot, action.potIds);
  if (!card || !stacks) return null;
  const built = buildOf(card.face, stacks, action.value);
  return typeof built === "string" ? null : built;
}

/** Whether a card can take anything from the pot. */
export function canTake(card: Card, pot: readonly PotView[]): boolean {
  const value = numberOf(card);
  if (value === null) return pot.some((s) => looseRank(s) === card.rank);
  if (pot.some((s) => s.build?.value === value)) return true;
  const numbers = pot.filter(isLooseNumber).map((s) => looseRank(s) as number);
  return groupsAddingUpTo(numbers, value).length > 0;
}

/** What is wrong with a move, or null when it is allowed. */
export function problemWith(
  situation: Situation,
  action: Action,
): MoveProblem | null {
  const { me, hand, pot } = situation;
  const card = hand.find((c) => c.id === action.cardId);
  if (!card) return "unknown-card";
  if (action.type === "lay") {
    return hand.some((c) => canTake(c.face, pot)) ? "must-take" : null;
  }
  const stacks = stacksOf(pot, action.potIds);
  if (!stacks) return "unknown-card";
  const rest = without(hand, card.id);

  if (action.type === "take") {
    const problem = takeProblem(card.face, stacks, pot);
    if (problem) return problem;
  } else {
    const built = buildOf(card.face, stacks, action.value);
    if (typeof built === "string") return built;
    if (!holds(rest, action.value)) return "no-card-for-build";
  }
  // Every build of yours that stays needs its card in your hand.
  const stranded = pot.some(
    (s) =>
      s.build?.owner === me &&
      !stacks.includes(s) &&
      !holds(rest, s.build.value),
  );
  return stranded ? "keep-for-build" : null;
}

/** Enough to choose from; a pot with this many ways to take is very rare. */
const MOST_WAYS = 400;

/** Every way to put groups that don't overlap together, from none to as many as fit. */
function combine(groups: readonly number[][]): number[][] {
  const ways = new Map<string, number[]>([["", []]]);
  const add = (from: number, chosen: number[]) => {
    for (let g = from; g < groups.length && ways.size < MOST_WAYS; g++) {
      const group = groups[g] as number[];
      if (group.some((i) => chosen.includes(i))) continue;
      const next = [...chosen, ...group].sort((a, b) => a - b);
      const key = next.join();
      if (ways.has(key)) continue;
      ways.set(key, next);
      add(g + 1, next);
    }
  };
  add(0, []);
  return [...ways.values()];
}

/** Every set of stacks this card can take, without looking at the rest of the hand. */
export function takesWith(card: Card, pot: readonly PotView[]): PotView[][] {
  const value = numberOf(card);
  if (value === null) {
    const same = pot.filter((s) => looseRank(s) === card.rank);
    return same.length === 3 ? [same] : same.map((s) => [s]);
  }
  const loose = pot.filter(isLooseNumber);
  const numbers = loose.map((s) => looseRank(s) as number);
  const builds = pot.filter((s) => s.build?.value === value);
  const ways = combine(groupsAddingUpTo(numbers, value)).map((way) =>
    way.map((i) => loose[i] as PotView),
  );
  const all =
    builds.length > 0
      ? [...ways, ...ways.map((way) => [...builds, ...way])]
      : ways;
  return all.filter((way) => way.length > 0);
}

/** Every move this player may make now. */
export function legalMoves(situation: Situation): Action[] {
  const { hand, pot } = situation;
  const moves: Action[] = [];
  for (const card of hand) {
    for (const stacks of takesWith(card.face, pot)) {
      moves.push({ type: "take", cardId: card.id, potIds: idsOf(stacks) });
    }
    moves.push(...buildsWith(card, situation));
    moves.push({ type: "lay", cardId: card.id });
  }
  return moves.filter((move) => problemWith(situation, move) === null);
}

/** Every build this card could make for another card in the hand. */
function buildsWith(card: KnownCard, { hand, pot }: Situation): Action[] {
  const mine = numberOf(card.face);
  if (mine === null) return [];
  const loose = pot.filter(isLooseNumber);
  const numbers = loose.map((s) => looseRank(s) as number);
  const values = new Set(
    without(hand, card.id)
      .map((c) => numberOf(c.face))
      .filter((v): v is number => v !== null && v >= mine),
  );
  const moves: Action[] = [];
  for (const value of values) {
    const same = pot.filter((s) => s.build?.value === value);
    const extra = combine(groupsAddingUpTo(numbers, value));
    /** The cards this one is put with, to be worth `value` together. */
    const bases: { stacks: PotView[]; used: number[] }[] =
      mine === value
        ? [{ stacks: [], used: [] }]
        : [
            ...groupsAddingUpTo(numbers, value - mine).map((used) => ({
              stacks: used.map((i) => loose[i] as PotView),
              used,
            })),
            ...pot
              .filter(
                (s) =>
                  s.build && !s.build.double && s.build.value === value - mine,
              )
              .map((s) => ({ stacks: [s], used: [] })),
          ];
    const seen = new Set<string>();
    for (const { stacks, used } of bases) {
      for (const way of extra) {
        if (way.some((i) => used.includes(i))) continue;
        const potIds = idsOf([
          ...same,
          ...stacks,
          ...way.map((i) => loose[i] as PotView),
        ]);
        const key = [...potIds].sort().join();
        if (potIds.length === 0 || seen.has(key)) continue;
        seen.add(key);
        moves.push({ type: "build", cardId: card.id, potIds, value });
      }
    }
  }
  return moves;
}
