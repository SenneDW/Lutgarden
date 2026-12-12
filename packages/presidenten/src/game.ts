import { shuffle, standardDeck } from "@lutgarden/cards";
import { isValidPlay, power, WILD } from "./plays";
import type {
  Action,
  ApplyResult,
  Card,
  CardId,
  CardView,
  Exchange,
  GameState,
  GameView,
  LastMove,
  Place,
  Play,
  TurnOptions,
} from "./types";

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 5;
/** The match ends after the round in which a player reaches this many points. */
export const SCORE_TARGET = 10;

const PLACES: Record<number, readonly Place[]> = {
  3: ["president", "burger", "foet"],
  4: ["president", "vicepresident", "vicefoet", "foet"],
  5: ["president", "vicepresident", "burger", "vicefoet", "foet"],
};

/** The titles by finishing index (0 = first out) for a table of this size. */
export function placesFor(playerCount: number): readonly Place[] {
  const places = PLACES[playerCount];
  if (!places) throw new Error(`No places for ${playerCount} players`);
  return places;
}

/** Points for a round: the first out gets playerCount − 1, the last 0. */
export function roundPoints(playerCount: number, finishingIndex: number) {
  return playerCount - 1 - finishingIndex;
}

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
  if (count < MIN_PLAYERS) throw new Error("A game needs 3 players or more");
  if (count > MAX_PLAYERS) throw new Error("A game takes 5 players at most");

  const empty: GameState = {
    version: 1,
    cards: {},
    players: playerNames.map((name) => ({ name, hand: [] })),
    trick: [],
    cleared: [],
    passed: playerNames.map(() => false),
    finished: [],
    places: null,
    exchange: [],
    phase: "playing",
    current: 0,
    dealer: count - 1,
    leader: 0,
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
  return deal(empty, count - 1, 1, null);
}

function cardOf(state: GameState, id: CardId): Card {
  const card = state.cards[id];
  if (!card) throw new Error(`Unknown card ${id}`);
  return card;
}

/** Seats in order starting left of `seat`, ending with `seat` itself. */
function seatsAfter(seat: number, count: number): number[] {
  return Array.from({ length: count }, (_, k) => (seat + 1 + k) % count);
}

function countRank(state: GameState, hand: readonly CardId[], rank: number) {
  return hand.filter((id) => cardOf(state, id).rank === rank).length;
}

/**
 * Shuffles a fresh deck and deals all 52 cards, one at a time from the dealer's left. Card
 * ids are new, so they say nothing. When the cards don't divide evenly, the leftover cards
 * go one each to the players with the fewest 2s (ties: in seat order from the dealer's left).
 * Round 1 is started by the player with the most 3s; later rounds by the dealer (the foet),
 * after the exchange.
 */
function deal(
  state: GameState,
  dealer: number,
  round: number,
  places: Place[] | null,
): GameState {
  const [order, rng] = shuffle(standardDeck(), state.rng);
  const cards: Record<CardId, Card> = {};
  let nextId = state.nextId;
  const deck = order.map((card) => {
    const id = `c${nextId++}`;
    cards[id] = card;
    return id;
  });

  const count = state.players.length;
  const seats = seatsAfter(dealer, count);
  const hands: CardId[][] = state.players.map(() => []);
  const even = Math.floor(deck.length / count);
  for (let i = 0; i < even; i++) {
    for (const seat of seats) hands[seat]?.push(deck.pop() as CardId);
  }
  const dealt: GameState = { ...state, cards };
  const twos = (seat: number) => countRank(dealt, hands[seat] ?? [], WILD);
  // A stable sort keeps the seat order from the dealer's left for ties.
  const fewestTwos = [...seats].sort((a, b) => twos(a) - twos(b));
  for (const seat of fewestTwos) {
    if (deck.length === 0) break;
    hands[seat]?.push(deck.pop() as CardId);
  }

  let exchange: Exchange[] = [];
  let starter = dealer;
  if (places) {
    exchange = exchangeFor(dealt, hands, places);
    for (const { from, to, cardIds } of exchange) {
      hands[from] = (hands[from] ?? []).filter((id) => !cardIds.includes(id));
      hands[to] = [...(hands[to] ?? []), ...cardIds];
    }
  } else {
    const threes = (seat: number) => countRank(dealt, hands[seat] ?? [], 3);
    starter = seats.reduce((best, seat) =>
      threes(seat) > threes(best) ? seat : best,
    );
  }

  return {
    ...state,
    cards,
    players: state.players.map((p, i) => ({ ...p, hand: hands[i] ?? [] })),
    trick: [],
    cleared: [],
    passed: state.players.map(() => false),
    finished: [],
    places,
    exchange,
    phase: "playing",
    current: starter,
    dealer,
    leader: starter,
    round,
    lastMove: null,
    rng,
    nextId,
  };
}

/**
 * The exchange at the start of a round, from the hands as dealt (everyone gives at the same
 * time): the foet gives their 2 best cards to the president and gets the president's 2 worst;
 * with 4 or more players the vicefoet gives their best card to the vicepresident and gets
 * their worst. 2s count as the best cards. Equal cards: the one dealt first.
 */
function exchangeFor(
  state: GameState,
  hands: readonly CardId[][],
  places: readonly Place[],
): Exchange[] {
  const seatOf = (place: Place) => places.indexOf(place);
  const strength = (id: CardId) => power(cardOf(state, id).rank);
  const best = (seat: number, n: number) =>
    [...(hands[seat] ?? [])]
      .sort((a, b) => strength(b) - strength(a))
      .slice(0, n);
  const worst = (seat: number, n: number) =>
    [...(hands[seat] ?? [])]
      .sort((a, b) => strength(a) - strength(b))
      .slice(0, n);

  const swap = (high: Place, low: Place, n: number): Exchange[] => {
    const top = seatOf(high);
    const bottom = seatOf(low);
    if (top < 0 || bottom < 0) return [];
    return [
      { from: bottom, to: top, cardIds: best(bottom, n) },
      { from: top, to: bottom, cardIds: worst(top, n) },
    ];
  };
  return [
    ...swap("president", "foet", 2),
    ...swap("vicepresident", "vicefoet", 1),
  ];
}

/** Deals the next round after a round has been scored: the foet deals, swaps and starts. */
export function startNextRound(state: GameState): GameState {
  if (state.phase !== "round-over" || !state.lastRound) return state;
  const titles = placesFor(state.players.length);
  const places: Place[] = state.players.map(() => "burger");
  state.lastRound.order.forEach((seat, index) => {
    places[seat] = titles[index] as Place;
  });
  const foet = state.lastRound.order.at(-1) as number;
  return deal(state, foet, state.round + 1, places);
}

/** The play to beat on the current trick, or null when the trick is empty. */
export function playToBeat(state: GameState): Play | null {
  const last = state.trick.at(-1);
  if (!last) return null;
  const play = last.cardIds.map((id) => cardOf(state, id));
  const naturals = play.filter((c) => c.rank !== WILD);
  return {
    count: play.length,
    power: power(naturals[0]?.rank ?? 1),
  };
}

export function turnOptions(state: GameState, player: number): TurnOptions {
  if (state.phase !== "playing" || state.current !== player) {
    return { kind: "wait" };
  }
  const toBeat = playToBeat(state);
  return toBeat ? { kind: "follow", ...toBeat } : { kind: "lead" };
}

/**
 * After a play or a pass: the round ends when one player is left with cards; otherwise the
 * turn goes to the next player in seat order who still has cards and hasn't passed. When that
 * would be the player who made the last play (everyone else passed or is out), the trick is
 * cleared and that player leads; when they went out, the next player with cards leads.
 */
function advance(
  state: GameState,
  mover: number,
  move: Omit<LastMove, "player" | "cleared">,
): GameState {
  const count = state.players.length;
  const hasCards = (seat: number) =>
    (state.players[seat]?.hand.length ?? 0) > 0;
  const lastMove: LastMove = { ...move, player: mover, cleared: false };

  const left = state.players.flatMap((_, i) => (hasCards(i) ? [i] : []));
  if (left.length <= 1) return endRound(state, left, lastMove);

  const lastPlayer = state.trick.at(-1)?.player ?? mover;
  for (let k = 1; k < count; k++) {
    const seat = (mover + k) % count;
    if (seat === lastPlayer) break;
    if (hasCards(seat) && !state.passed[seat]) {
      return { ...state, current: seat, turn: state.turn + 1, lastMove };
    }
  }

  const leader = hasCards(lastPlayer)
    ? lastPlayer
    : (seatsAfter(lastPlayer, count).find(hasCards) as number);
  return {
    ...state,
    trick: [],
    cleared: [...state.cleared, ...state.trick.flatMap((t) => t.cardIds)],
    passed: state.players.map(() => false),
    current: leader,
    leader,
    turn: state.turn + 1,
    lastMove: { ...lastMove, cleared: true },
  };
}

function endRound(
  state: GameState,
  left: readonly number[],
  lastMove: LastMove,
): GameState {
  const count = state.players.length;
  const order = [...state.finished, ...left];
  const points = state.players.map(() => 0);
  order.forEach((seat, index) => {
    points[seat] = roundPoints(count, index);
  });
  const scores = state.scores.map((total, i) => total + (points[i] ?? 0));
  const reached = scores.some((total) => total >= state.scoreTarget);
  return {
    ...state,
    finished: order,
    phase: reached ? "match-over" : "round-over",
    scores,
    lastRound: { order, points },
    lastMove,
    turn: state.turn + 1,
  };
}

function playCards(
  state: GameState,
  player: number,
  ids: readonly CardId[],
  kind: LastMove["kind"],
): GameState {
  let out = false;
  const players = state.players.map((p, i) => {
    if (i !== player) return p;
    const hand = p.hand.filter((id) => !ids.includes(id));
    out = hand.length === 0;
    return { ...p, hand };
  });
  const s: GameState = {
    ...state,
    players,
    trick: [...state.trick, { player, cardIds: [...ids] }],
    finished: out ? [...state.finished, player] : state.finished,
  };
  const cards = ids.map((id) => cardOf(state, id));
  return advance(s, player, { kind, cards, out });
}

function passTurn(
  state: GameState,
  player: number,
  kind: LastMove["kind"],
): GameState {
  const s: GameState = {
    ...state,
    passed: state.passed.map((p, i) => p || i === player),
  };
  return advance(s, player, { kind, cards: [], out: false });
}

export function applyAction(
  state: GameState,
  player: number,
  action: Action,
): ApplyResult {
  if (state.phase !== "playing") return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  const options = turnOptions(state, player);
  const hand = state.players[player]?.hand ?? [];
  const illegal: ApplyResult = { ok: false, error: "illegal-move" };

  switch (action.type) {
    case "play": {
      const ids = action.cardIds;
      if (new Set(ids).size !== ids.length) return illegal;
      if (!ids.every((id) => hand.includes(id))) return illegal;
      const toBeat = options.kind === "follow" ? options : null;
      const cards = ids.map((id) => cardOf(state, id));
      if (!isValidPlay(cards, toBeat)) return illegal;
      return { ok: true, state: playCards(state, player, ids, "play") };
    }
    case "pass": {
      if (options.kind !== "follow") return illegal;
      return { ok: true, state: passTurn(state, player, "pass") };
    }
  }
}

/**
 * The hourglass ran out, at a table with other people: the player passes, or, when leading
 * (where passing isn't allowed), plays their lowest single card. Only the table server calls
 * this; it is not an action a player can send.
 */
export function timeOut(state: GameState, player: number): ApplyResult {
  if (state.phase !== "playing") return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  if (state.trick.length > 0) {
    return { ok: true, state: passTurn(state, player, "timeout") };
  }
  const hand = state.players[player]?.hand ?? [];
  const strength = (id: CardId) => power(cardOf(state, id).rank);
  const lowest = hand.reduce((low, id) =>
    strength(id) < strength(low) ? id : low,
  );
  return { ok: true, state: playCards(state, player, [lowest], "timeout") };
}

export function viewFor(state: GameState, me: number): GameView {
  const faceUp = (id: CardId): CardView => ({
    id,
    face: state.cards[id] ?? null,
  });
  const faceDown = (id: CardId): CardView => ({ id, face: null });
  // Once a round is scored, every hand is shown.
  const showAll = state.phase !== "playing";

  const played = Array.from({ length: 14 }, () => 0);
  for (const id of [
    ...state.cleared,
    ...state.trick.flatMap((t) => t.cardIds),
  ]) {
    const rank = cardOf(state, id).rank;
    played[rank] = (played[rank] ?? 0) + 1;
  }

  return {
    me,
    players: state.players.map((p, i) => {
      const finishedAt = state.finished.indexOf(i);
      return {
        name: p.name,
        hand: p.hand.map(i === me || showAll ? faceUp : faceDown),
        score: state.scores[i] ?? 0,
        place: state.places?.[i] ?? null,
        passed: state.passed[i] ?? false,
        finishedAt: finishedAt < 0 ? null : finishedAt,
      };
    }),
    trick: state.trick.map((t) => ({
      player: t.player,
      cards: t.cardIds.map(faceUp),
    })),
    cleared: state.cleared.map(faceDown),
    played,
    phase: state.phase,
    current: state.current,
    dealer: state.dealer,
    leader: state.leader,
    round: state.round,
    scoreTarget: state.scoreTarget,
    lastRound: state.lastRound,
    lastMove: state.lastMove,
    exchange: state.exchange.map((e) => ({
      from: e.from,
      to: e.to,
      cards: e.cardIds.map(
        showAll || me === e.from || me === e.to ? faceUp : faceDown,
      ),
    })),
    turn: state.turn,
    options: turnOptions(state, me),
  };
}
