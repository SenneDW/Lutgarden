import { shuffle, standardDeck } from "@lutgarden/cards";
import {
  cardPower,
  isValidPlay,
  JOKER_POWER,
  legalPlays,
  playOf,
  WILD,
} from "./plays";
import {
  type Action,
  type ApplyResult,
  type Card,
  type CardId,
  type CardView,
  type Exchange,
  type GameState,
  type GameView,
  isJoker,
  JOKERS,
  type LastMove,
  type Place,
  type Play,
  type Rank,
  type TurnOptions,
} from "./types";

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 5;
/** The match ends after the round in which a player reaches this many points. */
export const SCORE_TARGET = 10;

const PLACES: Record<number, readonly Place[]> = {
  3: ["president", "burger", "stront"],
  4: ["president", "vicepresident", "vicestront", "stront"],
  5: ["president", "vicepresident", "burger", "vicestront", "stront"],
};

/** Who swaps how many cards from the second round on; the highest title chooses first. */
const SWAPS: readonly { high: Place; low: Place; count: number }[] = [
  { high: "president", low: "stront", count: 2 },
  { high: "vicepresident", low: "vicestront", count: 1 },
];

/** The 52 cards and both jokers, unshuffled. */
export function fullDeck(): Card[] {
  return [...standardDeck(), ...JOKERS.map((joker) => ({ joker }))];
}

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
    version: 3,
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

/** The rank of a card; a joker has none. */
const rankOf = (card: Card): Rank | null => (isJoker(card) ? null : card.rank);

function countRank(state: GameState, hand: readonly CardId[], rank: Rank) {
  return hand.filter((id) => rankOf(cardOf(state, id)) === rank).length;
}

/**
 * Shuffles a fresh deck and deals all 54 cards, one at a time from the dealer's left. Card
 * ids are new, so they say nothing. When the cards don't divide evenly, the leftover cards
 * go one each to the players with the fewest 2s (ties: in seat order from the dealer's left).
 * Round 1 is started by the player with the most 3s; later rounds by the dealer (the stront),
 * once the president and the vicepresident have chosen what they give away.
 */
function deal(
  state: GameState,
  dealer: number,
  round: number,
  places: Place[] | null,
): GameState {
  const [order, rng] = shuffle(fullDeck(), state.rng);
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

  const threes = (seat: number) => countRank(dealt, hands[seat] ?? [], 3);
  const starter = places
    ? dealer
    : seats.reduce((best, seat) => (threes(seat) > threes(best) ? seat : best));
  const ready: GameState = {
    ...dealt,
    players: state.players.map((p, i) => ({ ...p, hand: hands[i] ?? [] })),
    trick: [],
    cleared: [],
    passed: state.players.map(() => false),
    finished: [],
    places,
    exchange: [],
    phase: "playing",
    current: starter,
    dealer,
    leader: starter,
    round,
    lastMove: null,
    rng,
    nextId,
  };
  return places ? nextGiver(ready) : ready;
}

/** The player with this title in this round; -1 when a table this size doesn't have it. */
const seatOf = (state: GameState, place: Place) =>
  state.places?.indexOf(place) ?? -1;

/** How many cards this player may choose to give, and to whom; null for everyone else. */
function giftOf(state: GameState, player: number) {
  const swap = SWAPS.find(({ high }) => seatOf(state, high) === player);
  return swap ? { count: swap.count, to: seatOf(state, swap.low) } : null;
}

/** This player's cards from the best to the worst. Equal cards: the one dealt first. */
function bestFirst(state: GameState, player: number): CardId[] {
  const strength = (id: CardId) => cardPower(cardOf(state, id));
  return [...(state.players[player]?.hand ?? [])].sort(
    (a, b) => strength(b) - strength(a),
  );
}

/** The next one to choose what they give; after the last one the cards change hands. */
function nextGiver(state: GameState): GameState {
  const next = SWAPS.map(({ high }) => seatOf(state, high)).find(
    (seat) => seat >= 0 && !state.exchange.some((e) => e.from === seat),
  );
  if (next === undefined) return changeHands(state);
  return { ...state, phase: "exchange", current: next };
}

function give(
  state: GameState,
  from: number,
  to: number,
  ids: readonly CardId[],
): GameState {
  const cards = ids.map((id) => ({ id, card: cardOf(state, id) }));
  return nextGiver({
    ...state,
    exchange: [...state.exchange, { from, to, cards }],
    turn: state.turn + 1,
  });
}

/**
 * Everyone gives at the same time: the stront their 2 best cards for the 2 the president chose,
 * the vicestront their best for the one of the vicepresident. A joker is the best card, then a 2.
 * The ids stay where they are and get the other's cards (see `Exchange`). Then the stront leads.
 */
function changeHands(state: GameState): GameState {
  const cards = { ...state.cards };
  const exchange = state.exchange.flatMap((down): Exchange[] => {
    const up: Exchange = {
      from: down.to,
      to: down.from,
      cards: bestFirst(state, down.to)
        .slice(0, down.cards.length)
        .map((id) => ({ id, card: cardOf(state, id) })),
    };
    down.cards.forEach((given, i) => {
      const got = up.cards[i];
      if (!got) return;
      cards[given.id] = got.card;
      cards[got.id] = given.card;
    });
    return [up, down];
  });
  return {
    ...state,
    cards,
    exchange,
    phase: "playing",
    current: state.leader,
  };
}

/** Deals the next round after a round has been scored: the stront deals and, after the exchange, starts. */
export function startNextRound(state: GameState): GameState {
  if (state.phase !== "round-over" || !state.lastRound) return state;
  const titles = placesFor(state.players.length);
  const places: Place[] = state.players.map(() => "burger");
  state.lastRound.order.forEach((seat, index) => {
    places[seat] = titles[index] as Place;
  });
  const stront = state.lastRound.order.at(-1) as number;
  return deal(state, stront, state.round + 1, places);
}

/** The play to beat on the current trick, or null when the trick is empty. */
export function playToBeat(state: GameState): Play | null {
  const last = state.trick.at(-1);
  if (!last) return null;
  return playOf(last.cardIds.map((id) => cardOf(state, id)));
}

export function turnOptions(state: GameState, player: number): TurnOptions {
  if (state.current !== player) return { kind: "wait" };
  if (state.phase === "exchange") {
    const gift = giftOf(state, player);
    return gift ? { kind: "give", ...gift } : { kind: "wait" };
  }
  if (state.phase !== "playing") return { kind: "wait" };
  const toBeat = playToBeat(state);
  return toBeat ? { kind: "follow", ...toBeat } : { kind: "lead" };
}

/**
 * After a play or a pass: the round ends when one player is left with cards; otherwise the
 * turn goes to the next player in seat order who still has cards and hasn't passed. When that
 * would be the player who made the last play (everyone else passed or is out), the trick is
 * cleared and that player leads; when they went out, the next player with cards leads. Nobody
 * can beat a joker, so that clears the trick at once.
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
  const unbeatable = playToBeat(state)?.power === JOKER_POWER;
  for (let k = 1; k < count && !unbeatable; k++) {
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

const isOver = ({ phase }: GameState) =>
  phase === "round-over" || phase === "match-over";

export function applyAction(
  state: GameState,
  player: number,
  action: Action,
): ApplyResult {
  if (isOver(state)) return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  const options = turnOptions(state, player);
  const hand = state.players[player]?.hand ?? [];
  const illegal: ApplyResult = { ok: false, error: "illegal-move" };

  if (action.type !== "pass") {
    const ids = action.cardIds;
    if (new Set(ids).size !== ids.length) return illegal;
    if (!ids.every((id) => hand.includes(id))) return illegal;
  }

  switch (action.type) {
    case "give": {
      const ids = action.cardIds;
      if (options.kind !== "give") return illegal;
      if (ids.length !== options.count) return illegal;
      return { ok: true, state: give(state, player, options.to, ids) };
    }
    case "play": {
      if (options.kind !== "lead" && options.kind !== "follow") return illegal;
      const ids = action.cardIds;
      const toBeat = options.kind === "follow" ? options : null;
      const facesOf = (of: readonly CardId[]) =>
        of.map((id) => cardOf(state, id));
      if (!isValidPlay(facesOf(ids), toBeat, facesOf(hand))) return illegal;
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
 * (where passing isn't allowed), plays their lowest single card. Someone who had to choose
 * cards to give gives their worst. Only the table server calls this; it is not an action a
 * player can send.
 */
export function timeOut(state: GameState, player: number): ApplyResult {
  if (isOver(state)) return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  const options = turnOptions(state, player);
  if (options.kind === "give") {
    const worst = bestFirst(state, player).slice(-options.count);
    return { ok: true, state: give(state, player, options.to, worst) };
  }
  if (options.kind === "follow") {
    return { ok: true, state: passTurn(state, player, "timeout") };
  }
  const hand = (state.players[player]?.hand ?? []).map((id) => ({
    id,
    card: cardOf(state, id),
  }));
  // The weakest comes first, and there is always a single card to lead with.
  const lowest = legalPlays(hand, null).find((p) => p.count === 1);
  if (!lowest) return { ok: false, error: "illegal-move" };
  return {
    ok: true,
    state: playCards(state, player, lowest.cardIds, "timeout"),
  };
}

export function viewFor(state: GameState, me: number): GameView {
  const faceUp = (id: CardId): CardView => ({
    id,
    face: state.cards[id] ?? null,
  });
  const faceDown = (id: CardId): CardView => ({ id, face: null });
  // Once a round is scored, every hand is shown.
  const showAll = isOver(state);

  const played = Array.from({ length: 14 }, () => 0);
  for (const id of [
    ...state.cleared,
    ...state.trick.flatMap((t) => t.cardIds),
  ]) {
    const rank = rankOf(cardOf(state, id)) ?? 0;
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
    exchange: state.exchange
      .filter((e) => state.phase !== "exchange" || e.from === me)
      .map(({ from, to, cards }) => ({
        from,
        to,
        // Only the giver may know which places in the hand these were.
        cards: cards.map(({ id, card }, i) => ({
          id: from === me ? id : `x${from}-${i}`,
          face: showAll || me === from || me === to ? card : null,
        })),
      })),
    turn: state.turn,
    options: turnOptions(state, me),
  };
}
