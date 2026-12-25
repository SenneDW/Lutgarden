import { shuffle, standardDeck } from "@lutgarden/cards";
import {
  builtBy,
  legalMoves,
  problemWith,
  type Situation,
  stacksOf,
} from "./moves";
import type {
  Action,
  ApplyResult,
  Card,
  CardId,
  CardView,
  GameState,
  GameView,
  KnownCard,
  LastMove,
  Player,
  PotStack,
  PotView,
  RoundScore,
} from "./types";

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
/** Cards in a hand at every deal, and in the pot at the start of a round. */
export const HAND_SIZE = 4;
/** Cards are dealt two at a time. */
const AT_ONCE = 2;
/** The match ends after the round in which a player reaches this many points. */
export const SCORE_TARGET = 21;

/** What there is to win in a round, besides a point for every wip. */
export const POINTS = {
  mostCards: 2,
  mostSpades: 2,
  tenOfDiamonds: 2,
  twoOfSpades: 1,
  ace: 1,
} as const;

export interface NewGameOptions {
  seed: number;
  playerNames: string[];
  scoreTarget?: number;
}

export function createGame({
  seed,
  playerNames,
  scoreTarget = SCORE_TARGET,
}: NewGameOptions): GameState {
  const count = playerNames.length;
  if (count < MIN_PLAYERS) throw new Error("A game needs 2 players or more");
  if (count > MAX_PLAYERS) throw new Error("A game takes 4 players at most");
  const empty: GameState = {
    version: 1,
    cards: {},
    players: playerNames.map((name) => ({
      name,
      hand: [],
      taken: [],
      wips: [],
    })),
    stock: [],
    pot: [],
    lastTaker: null,
    phase: "playing",
    current: 0,
    dealer: count - 1,
    round: 0,
    scoreTarget,
    scores: playerNames.map(() => 0),
    lastRound: null,
    lastMove: null,
    turn: 1,
    rng: seed,
    nextId: 0,
  };
  // The last player deals the first round.
  return startRound(empty, count - 1);
}

function cardOf(state: GameState, id: CardId): Card {
  const card = state.cards[id];
  if (!card) throw new Error(`Unknown card ${id}`);
  return card;
}

const known = (state: GameState, id: CardId): KnownCard => ({
  id,
  face: cardOf(state, id),
});

/** The pot with the faces of its cards, which everyone can see. */
const openPot = (state: GameState): PotView[] =>
  state.pot.map(({ spot, cardIds, build }) => ({
    spot,
    cards: cardIds.map((id) => known(state, id)),
    build,
  }));

function situationOf(state: GameState, player: number): Situation {
  const hand = state.players[player]?.hand ?? [];
  return {
    me: player,
    hand: hand.map((id) => known(state, id)),
    pot: openPot(state),
  };
}

/** The first cards of a shuffled deck are all in the pot: four of a kind would be stuck there. */
function fourOfAKind(cards: readonly Card[]): boolean {
  return cards.every((c) => c.rank === cards[0]?.rank);
}

/** Shuffles a fresh deck, with new card ids so they say nothing, and deals the first hands. */
function startRound(state: GameState, dealer: number): GameState {
  let rng = state.rng;
  let nextId = state.nextId;
  for (;;) {
    const [order, next] = shuffle(standardDeck(), rng);
    rng = next;
    const cards: Record<CardId, Card> = {};
    const stock = order.map((card) => {
      const id = `c${nextId++}`;
      cards[id] = card;
      return id;
    });
    const round = dealHands(
      {
        ...state,
        cards,
        players: state.players.map((p) => ({
          ...p,
          hand: [],
          taken: [],
          wips: [],
        })),
        stock,
        pot: [],
        lastTaker: null,
        phase: "playing",
        current: (dealer + 1) % state.players.length,
        dealer,
        round: state.round + 1,
        lastMove: null,
        rng,
        nextId,
      },
      true,
    );
    // Four of the same rank in the pot, and nobody could ever take them: shuffle again.
    const open = round.pot.map((s) => cardOf(round, s.cardIds[0] as CardId));
    if (!fourOfAKind(open)) return round;
  }
}

/**
 * Four cards for everyone, two at a time from the dealer's left. At the start of a round four go
 * open in the pot as well, each time just before the dealer's own.
 */
function dealHands(state: GameState, withPot: boolean): GameState {
  const count = state.players.length;
  const stock = [...state.stock];
  const hands: CardId[][] = state.players.map(() => []);
  const pot = [...state.pot];
  for (let round = 0; round < HAND_SIZE / AT_ONCE; round++) {
    for (let k = 1; k <= count; k++) {
      if (withPot && k === count) {
        for (const id of stock.splice(-AT_ONCE).reverse()) {
          pot.push({ spot: pot.length, cardIds: [id], build: null });
        }
      }
      const seat = (state.dealer + k) % count;
      hands[seat]?.push(...stock.splice(-AT_ONCE).reverse());
    }
  }
  return {
    ...state,
    stock,
    pot,
    players: state.players.map((p, i) => ({ ...p, hand: hands[i] ?? [] })),
  };
}

/** The next round: the next player deals. */
export function startNextRound(state: GameState): GameState {
  if (state.phase !== "round-over") return state;
  return startRound(state, (state.dealer + 1) % state.players.length);
}

/** The first free place in the pot. */
function freeSpot(pot: readonly PotStack[]): number {
  let spot = 0;
  while (pot.some((s) => s.spot === spot)) spot++;
  return spot;
}

const byPlayer = (
  state: GameState,
  player: number,
  change: (p: Player) => Player,
): Player[] => state.players.map((p, i) => (i === player ? change(p) : p));

/** Plays a move that has been checked. */
function perform(
  state: GameState,
  player: number,
  action: Action,
  timeout: boolean,
): GameState {
  const card = cardOf(state, action.cardId);
  const base = {
    player,
    kind: action.type,
    timeout,
    card,
    taken: [],
    build: null,
    wip: false,
    dealt: false,
    leftover: null,
  } satisfies LastMove;
  const players = byPlayer(state, player, (p) => ({
    ...p,
    hand: p.hand.filter((id) => id !== action.cardId),
  }));
  const played: GameState = { ...state, players };

  if (action.type === "lay") {
    const stack: PotStack = {
      spot: freeSpot(state.pot),
      cardIds: [action.cardId],
      build: null,
    };
    return advance({ ...played, pot: [...state.pot, stack] }, base);
  }

  const chosen = new Set(action.potIds);
  const isChosen = (s: PotStack) => s.cardIds.some((id) => chosen.has(id));

  if (action.type === "take") {
    const pot = state.pot.filter((s) => !isChosen(s));
    // On the last deal an empty pot is worth nothing: there are no more cards to come.
    const wip = pot.length === 0 && state.stock.length > 0;
    return advance(
      {
        ...played,
        pot,
        lastTaker: player,
        players: byPlayer(played, player, (p) => ({
          ...p,
          taken: [...p.taken, ...action.potIds, action.cardId],
          wips: wip ? [...p.wips, action.cardId] : p.wips,
        })),
      },
      { ...base, taken: action.potIds.map((id) => cardOf(state, id)), wip },
    );
  }

  const built = builtBy(situationOf(state, player), action);
  if (!built) throw new Error("A build that was checked can't be made");
  // There is one build of each value: building it again adds to the one that is there.
  const same = (s: PotStack) => s.build?.value === action.value;
  const joined = state.pot.filter((s) => same(s) || isChosen(s));
  const kept = state.pot.filter((s) => !joined.includes(s));
  const target = joined.find(same) ?? (joined[0] as PotStack);
  const double =
    built.groups > 1 || joined.some((s) => same(s) && !isChosen(s));
  const stack: PotStack = {
    spot: target.spot,
    // What lay at this spot stays at the bottom, and the card from the hand goes on top.
    cardIds: [
      ...target.cardIds,
      ...joined.filter((s) => s !== target).flatMap((s) => s.cardIds),
      action.cardId,
    ],
    build: { value: action.value, double, owner: player },
  };
  return advance(
    { ...played, pot: [...kept, stack] },
    { ...base, build: { value: action.value, double, raised: built.raised } },
  );
}

/** After a move: the next player, new cards for everyone, or the end of the round. */
function advance(state: GameState, lastMove: LastMove): GameState {
  const s: GameState = {
    ...state,
    current: (lastMove.player + 1) % state.players.length,
    turn: state.turn + 1,
    lastMove,
  };
  if (s.players.some((p) => p.hand.length > 0)) return s;
  if (s.stock.length === 0) return endRound(s, lastMove);
  return { ...dealHands(s, false), lastMove: { ...lastMove, dealt: true } };
}

/** What is left in the pot goes to whoever took last; then the cards are counted. */
function endRound(state: GameState, lastMove: LastMove): GameState {
  const left = state.pot.flatMap((s) => s.cardIds);
  const to = state.lastTaker;
  const swept: GameState =
    to === null || left.length === 0
      ? state
      : {
          ...state,
          pot: [],
          players: byPlayer(state, to, (p) => ({
            ...p,
            taken: [...p.taken, ...left],
          })),
        };
  const lastRound = scoreRound(
    swept.players.map((p) => ({
      cards: p.taken.map((id) => cardOf(state, id)),
      wips: p.wips.length,
    })),
  );
  const scores = state.scores.map((s, i) => s + (lastRound[i]?.points ?? 0));
  return {
    ...swept,
    phase: scores.some((s) => s >= state.scoreTarget)
      ? "match-over"
      : "round-over",
    scores,
    lastRound,
    lastMove: {
      ...lastMove,
      leftover:
        to === null || left.length === 0
          ? null
          : { player: to, count: left.length },
    },
  };
}

/** Counts the cards of a round. With a tie for the most, nobody gets those points. */
export function scoreRound(
  won: readonly { cards: readonly Card[]; wips: number }[],
): RoundScore[] {
  const spadesOf = (cards: readonly Card[]) =>
    cards.filter((c) => c.suit === "spades").length;
  const alone = (counts: readonly number[], mine: number) =>
    mine > 0 &&
    mine === Math.max(...counts) &&
    counts.filter((n) => n === mine).length === 1;
  const cardCounts = won.map((w) => w.cards.length);
  const spadeCounts = won.map((w) => spadesOf(w.cards));
  return won.map(({ cards, wips }) => {
    const spades = spadesOf(cards);
    const mostCards = alone(cardCounts, cards.length);
    const mostSpades = alone(spadeCounts, spades);
    const has = (suit: Card["suit"], rank: number) =>
      cards.some((c) => c.suit === suit && c.rank === rank);
    const tenOfDiamonds = has("diamonds", 10);
    const twoOfSpades = has("spades", 2);
    const aces = cards.filter((c) => c.rank === 1).length;
    return {
      cards: cards.length,
      spades,
      mostCards,
      mostSpades,
      tenOfDiamonds,
      twoOfSpades,
      aces,
      wips,
      points:
        (mostCards ? POINTS.mostCards : 0) +
        (mostSpades ? POINTS.mostSpades : 0) +
        (tenOfDiamonds ? POINTS.tenOfDiamonds : 0) +
        (twoOfSpades ? POINTS.twoOfSpades : 0) +
        aces * POINTS.ace +
        wips,
    };
  });
}

export function applyAction(
  state: GameState,
  player: number,
  action: Action,
): ApplyResult {
  if (state.phase !== "playing") return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  if (problemWith(situationOf(state, player), action)) {
    return { ok: false, error: "illegal-move" };
  }
  return { ok: true, state: perform(state, player, action, false) };
}

/**
 * The hourglass ran out, at a table with other people: the most ordinary move. The player takes
 * what they can, their own build first and otherwise the most cards; with nothing to take they
 * lay their lowest card down. It never builds. Only the table server calls this.
 */
export function timeOut(state: GameState, player: number): ApplyResult {
  if (state.phase !== "playing") return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  const situation = situationOf(state, player);
  const moves = legalMoves(situation);
  const worth = (move: Action): number => {
    if (move.type !== "take") return 0;
    const own = stacksOf(situation.pot, move.potIds)?.some(
      (s) => s.build?.owner === player,
    );
    return move.potIds.length + (own ? 100 : 0);
  };
  const rank = (move: Action) => cardOf(state, move.cardId).rank;
  const [move] = moves
    .filter((m) => m.type !== "build")
    .sort((a, b) => worth(b) - worth(a) || rank(a) - rank(b));
  if (!move) return { ok: false, error: "illegal-move" };
  return { ok: true, state: perform(state, player, move, true) };
}

export function viewFor(state: GameState, me: number): GameView {
  const faceUp = (id: CardId): CardView => ({
    id,
    face: state.cards[id] ?? null,
  });
  const faceDown = (id: CardId): CardView => ({ id, face: null });
  // Once a round is scored, everyone counts their cards on the table.
  const showAll = state.phase !== "playing";
  return {
    me,
    players: state.players.map((p, i) => ({
      name: p.name,
      hand: p.hand.map(i === me || showAll ? faceUp : faceDown),
      taken: p.taken.map(showAll ? faceUp : faceDown),
      wips: p.wips,
      score: state.scores[i] ?? 0,
    })),
    stock: state.stock.map(faceDown),
    pot: openPot(state),
    seen: state.players.flatMap((p) => p.taken.map((id) => cardOf(state, id))),
    lastTaker: state.lastTaker,
    phase: state.phase,
    current: state.current,
    dealer: state.dealer,
    round: state.round,
    scoreTarget: state.scoreTarget,
    lastRound: state.lastRound,
    lastMove: state.lastMove,
    turn: state.turn,
  };
}

/** What the player who looks at this view knows to move with; null when it isn't their turn. */
export function mySituation(view: GameView): Situation | null {
  if (view.phase !== "playing" || view.current !== view.me) return null;
  const hand = (view.players[view.me]?.hand ?? []).flatMap((c) =>
    c.face ? [{ id: c.id, face: c.face }] : [],
  );
  return { me: view.me, hand, pot: view.pot };
}
