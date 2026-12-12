import { shuffle } from "@lutgarden/cards";
import { isJoker, isRedQueen, standardDeck } from "./deck";
import { canOpen, isValidSequence } from "./moves";
import { jumpPenalty } from "./ranks";
import { penaltyPoints } from "./score";
import type {
  Action,
  ApplyOptions,
  ApplyResult,
  Card,
  CardId,
  CardView,
  GameState,
  GameView,
  LastMove,
  TurnOptions,
} from "./types";

export { standardDeck } from "./deck";

/** The dealer deals 2, then 3, then 2 cards to every player: 7 each. */
export const DEAL_ROUNDS = [2, 3, 2] as const;
export const HAND_SIZE = DEAL_ROUNDS.reduce((a, b) => a + b, 0);
/** Every red queen makes the next player draw this many cards. */
export const RED_QUEEN_DRAW = 2;
/** The match ends after the round in which a player reaches this many penalty points. */
export const SCORE_LIMIT = 100;

export interface NewGameOptions {
  seed: number;
  playerNames: string[];
  scoreLimit?: number;
}

export function createGame({
  seed,
  playerNames,
  scoreLimit = SCORE_LIMIT,
}: NewGameOptions): GameState {
  const count = playerNames.length;
  if (count < 2) throw new Error("A game needs 2 players or more");
  if (count * HAND_SIZE + 1 > 52) throw new Error("Too many players");

  const empty: GameState = {
    version: 4,
    cards: {},
    players: playerNames.map((name) => ({ name, hand: [] })),
    drawPile: [],
    discardPile: [],
    phase: "opening",
    current: 0,
    dealer: count - 1,
    starter: 0,
    openingPasses: 0,
    round: 0,
    scoreLimit,
    scores: playerNames.map(() => 0),
    lastRound: null,
    lastMove: null,
    turn: 1,
    rng: seed,
    nextId: 0,
  };
  // The last player deals the first round, so the first player opens.
  return deal(empty, count - 1, 1);
}

/** Shuffles a fresh deck and deals a round. Card ids are new, so they say nothing. */
function deal(state: GameState, dealer: number, round: number): GameState {
  const [order, rng] = shuffle(standardDeck(), state.rng);
  const cards: Record<CardId, Card> = {};
  let nextId = state.nextId;
  const deck = order.map((card) => {
    const id = `c${nextId++}`;
    cards[id] = card;
    return id;
  });

  const count = state.players.length;
  const hands: CardId[][] = state.players.map(() => []);
  for (const handful of DEAL_ROUNDS) {
    for (let k = 1; k <= count; k++) {
      const player = (dealer + k) % count;
      for (let i = 0; i < handful; i++)
        hands[player]?.push(deck.pop() as CardId);
    }
  }
  const startCard = deck.pop() as CardId;
  const starter = (dealer + 1) % count;

  return {
    ...state,
    cards,
    players: state.players.map((p, i) => ({ ...p, hand: hands[i] ?? [] })),
    drawPile: deck,
    discardPile: [startCard],
    phase: "opening",
    current: starter,
    dealer,
    starter,
    openingPasses: 0,
    round,
    lastMove: null,
    rng,
    nextId,
  };
}

/** Deals the next round after a round has been scored. The next player deals. */
export function startNextRound(state: GameState): GameState {
  if (state.phase !== "round-over") return state;
  return deal(
    state,
    (state.dealer + 1) % state.players.length,
    state.round + 1,
  );
}

function cardOf(state: GameState, id: CardId): Card {
  const card = state.cards[id];
  if (!card) throw new Error(`Unknown card ${id}`);
  return card;
}

function topCard(state: GameState): Card {
  return cardOf(state, state.discardPile.at(-1) as CardId);
}

function inProgress(state: GameState): boolean {
  return state.phase === "opening" || state.phase === "playing";
}

export function turnOptions(state: GameState, player: number): TurnOptions {
  if (!inProgress(state) || state.current !== player) return { kind: "wait" };
  const top = topCard(state);
  const hand = state.players[player]?.hand ?? [];
  const startCards = hand.filter((id) => canOpen(top, cardOf(state, id)));
  // Who can open must open, even with a queen; who can't open passes.
  if (state.phase === "opening") {
    return startCards.length > 0
      ? { kind: "play", startCards, canJump: false }
      : { kind: "pass" };
  }
  if (startCards.length === 0) return { kind: "jump" };
  // When only black queens fit, a player may jump with another card to keep her for later.
  const onlyJokers = startCards.every((id) => isJoker(cardOf(state, id)));
  const canJump = onlyJokers && hand.some((id) => !startCards.includes(id));
  return { kind: "play", startCards, canJump };
}

/**
 * Turns all but the top of the discard pile into a new draw pile. The cards get new ids, so
 * nobody can follow a card they saw on the discard pile into the new draw pile.
 */
function reshuffle(state: GameState): GameState {
  const top = state.discardPile.at(-1);
  const rest = state.discardPile.slice(0, -1);
  const [order, rng] = shuffle(rest, state.rng);

  const cards = { ...state.cards };
  let nextId = state.nextId;
  const drawPile = order.map((oldId) => {
    const id = `c${nextId++}`;
    cards[id] = cards[oldId] as Card;
    delete cards[oldId];
    return id;
  });

  return {
    ...state,
    cards,
    drawPile: [...drawPile, ...state.drawPile],
    discardPile: top === undefined ? [] : [top],
    rng,
    nextId,
  };
}

/** Draws up to `count` cards for a player, reshuffling the discard pile when needed. */
function drawCards(
  state: GameState,
  player: number,
  count: number,
): { state: GameState; drawn: number } {
  let s = state;
  let drawn = 0;
  while (drawn < count) {
    if (s.drawPile.length === 0) {
      if (s.discardPile.length <= 1) break;
      s = reshuffle(s);
    }
    const id = s.drawPile.at(-1) as CardId;
    s = {
      ...s,
      drawPile: s.drawPile.slice(0, -1),
      players: s.players.map((p, i) =>
        i === player ? { ...p, hand: [...p.hand, id] } : p,
      ),
    };
    drawn++;
  }
  return { state: s, drawn };
}

function removeFromHand(
  state: GameState,
  player: number,
  ids: readonly CardId[],
): GameState {
  return {
    ...state,
    players: state.players.map((p, i) =>
      i === player
        ? { ...p, hand: p.hand.filter((id) => !ids.includes(id)) }
        : p,
    ),
    discardPile: [...state.discardPile, ...ids],
  };
}

/** Ends a turn: red queens make the next player draw, then the round ends or play moves on. */
function finishTurn(
  state: GameState,
  player: number,
  move: Omit<LastMove, "player" | "forced">,
): GameState {
  const next = (player + 1) % state.players.length;
  const redQueens = move.cards.filter(isRedQueen).length;

  let s = state;
  let forced: LastMove["forced"] = null;
  if (redQueens > 0) {
    const result = drawCards(s, next, redQueens * RED_QUEEN_DRAW);
    s = result.state;
    forced = { player: next, count: result.drawn };
  }

  const lastMove: LastMove = { ...move, player, forced };
  if (s.players[player]?.hand.length === 0)
    return endRound(s, player, lastMove);
  return { ...s, phase: "playing", current: next, turn: s.turn + 1, lastMove };
}

function endRound(
  state: GameState,
  winner: number,
  lastMove: LastMove,
): GameState {
  const points = state.players.map((p) =>
    penaltyPoints(p.hand.map((id) => cardOf(state, id))),
  );
  const scores = state.scores.map((total, i) => total + (points[i] ?? 0));
  const limitReached = scores.some((total) => total >= state.scoreLimit);
  return {
    ...state,
    phase: limitReached ? "match-over" : "round-over",
    scores,
    lastRound: { winner, points },
    lastMove,
    turn: state.turn + 1,
  };
}

/** Puts one card on the discard pile and draws the penalty for it, as a jump. */
function jumpWith(
  state: GameState,
  player: number,
  cardId: CardId,
  mistake: boolean,
): GameState {
  const card = cardOf(state, cardId);
  const onto = topCard(state);
  const penalty = jumpPenalty(onto, card);
  const placed = removeFromHand(state, player, [cardId]);
  const { state: s, drawn } = drawCards(placed, player, penalty);
  return finishTurn(s, player, {
    kind: "jump",
    cards: [card],
    drew: drawn,
    onto,
    ...(mistake ? { mistake: true } : {}),
  });
}

/** How many of these cards, from the first, fit on the discard pile as one play. */
function fittingCount(
  state: GameState,
  options: TurnOptions,
  ids: readonly CardId[],
): number {
  if (options.kind !== "play") return 0;
  const top = topCard(state);
  const cards = ids.map((id) => cardOf(state, id));
  let count = 0;
  while (
    count < cards.length &&
    isValidSequence(top, cards.slice(0, count + 1))
  ) {
    count++;
  }
  return count;
}

/** Puts these cards down as a play: they fit, in this order. */
function playCards(
  state: GameState,
  player: number,
  ids: readonly CardId[],
): GameState {
  const cards = ids.map((id) => cardOf(state, id));
  const s = removeFromHand(state, player, ids);
  return finishTurn(s, player, { kind: "play", cards, drew: 0 });
}

export function applyAction(
  state: GameState,
  player: number,
  action: Action,
  { unchecked = false }: ApplyOptions = {},
): ApplyResult {
  if (!inProgress(state)) return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  const options = turnOptions(state, player);
  const hand = state.players[player]?.hand ?? [];
  const illegal: ApplyResult = { ok: false, error: "illegal-move" };

  switch (action.type) {
    case "play": {
      const ids = action.cardIds;
      const first = ids[0];
      if (first === undefined) return illegal;
      if (new Set(ids).size !== ids.length) return illegal;
      if (!ids.every((id) => hand.includes(id))) return illegal;
      const fitting = fittingCount(state, options, ids);
      if (fitting === ids.length) {
        return { ok: true, state: playCards(state, player, ids) };
      }
      // While opening only cards that fit go down: who can't open, passes. No jump, no penalty.
      if (!unchecked || state.phase === "opening") return illegal;
      // As at a real table, the cards go down one by one: those that fit are a play, and the
      // first one that doesn't goes back in your hand with the rest. Only when the very first
      // card doesn't fit is it a jump, with the penalty cards that go with it.
      if (fitting > 0) {
        return {
          ok: true,
          state: playCards(state, player, ids.slice(0, fitting)),
        };
      }
      return { ok: true, state: jumpWith(state, player, first, true) };
    }

    case "jump": {
      if (!hand.includes(action.cardId)) return illegal;
      // A card that fits is a play, whatever you call it: no penalty cards for a good move.
      if (fittingCount(state, options, [action.cardId]) === 1) {
        return { ok: true, state: playCards(state, player, [action.cardId]) };
      }
      const keepsQueen =
        options.kind === "play" &&
        options.canJump &&
        !options.startCards.includes(action.cardId);
      // Nobody stops you from jumping while a card fits, but nobody jumps while opening.
      const allowed = unchecked
        ? state.phase === "playing"
        : options.kind === "jump" || keepsQueen;
      if (!allowed) return illegal;
      return { ok: true, state: jumpWith(state, player, action.cardId, false) };
    }

    case "pass": {
      const passing = unchecked
        ? state.phase === "opening"
        : options.kind === "pass";
      if (!passing) return illegal;
      return {
        ok: true,
        state: passOpening(state, player, {
          player,
          kind: "pass",
          cards: [],
          drew: 0,
          forced: null,
        }),
      };
    }
  }
}

/**
 * A pass while opening. Everyone gets one chance to open. When nobody could, the same dealer
 * deals the round again, at any table: nobody takes penalty cards for a deal nobody could open.
 */
function passOpening(
  state: GameState,
  player: number,
  lastMove: LastMove,
): GameState {
  const count = state.players.length;
  const passes = state.openingPasses + 1;
  if (passes >= count) {
    const redealt = deal(state, state.dealer, state.round);
    return {
      ...redealt,
      turn: state.turn + 1,
      lastMove: { ...lastMove, kind: "redeal" },
    };
  }
  return {
    ...state,
    openingPasses: passes,
    current: (player + 1) % count,
    turn: state.turn + 1,
    lastMove,
  };
}

/**
 * The hourglass ran out, at a table with other people: the player takes one card from the draw
 * pile and the turn passes. While opening, that counts as passing. Only the table server calls
 * this; it is not an action a player can send.
 */
export function timeOut(state: GameState, player: number): ApplyResult {
  if (!inProgress(state)) return { ok: false, error: "game-over" };
  if (state.current !== player) return { ok: false, error: "not-your-turn" };
  const { state: drawn, drawn: count } = drawCards(state, player, 1);
  const move = { kind: "timeout" as const, cards: [], drew: count };
  if (state.phase === "opening") {
    return {
      ok: true,
      state: passOpening(drawn, player, { ...move, player, forced: null }),
    };
  }
  return { ok: true, state: finishTurn(drawn, player, move) };
}

export function viewFor(state: GameState, me: number): GameView {
  const faceUp = (id: CardId): CardView => ({
    id,
    face: state.cards[id] ?? null,
  });
  const faceDown = (id: CardId): CardView => ({ id, face: null });
  // Once a round is scored, every hand is shown.
  const showAll = !inProgress(state);

  return {
    me,
    players: state.players.map((p, i) => ({
      name: p.name,
      hand: p.hand.map(i === me || showAll ? faceUp : faceDown),
      score: state.scores[i] ?? 0,
    })),
    drawPile: state.drawPile.map(faceDown),
    discardPile: state.discardPile.map(faceUp),
    phase: state.phase,
    current: state.current,
    dealer: state.dealer,
    round: state.round,
    scoreLimit: state.scoreLimit,
    lastRound: state.lastRound,
    lastMove: state.lastMove,
    turn: state.turn,
    options: turnOptions(state, me),
  };
}
