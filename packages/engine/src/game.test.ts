import { shuffle } from "@lutgarden/cards";
import { describe, expect, it } from "vitest";
import { chooseAction } from "./bot";
import {
  applyAction,
  createGame,
  HAND_SIZE,
  SCORE_LIMIT,
  standardDeck,
  startNextRound,
  timeOut,
  turnOptions,
  viewFor,
} from "./game";
import { penaltyPoints } from "./score";
import { cards, handOf, idsOf, rigged, topOf } from "./test-helpers";
import type { Action, GameState } from "./types";

const names = ["You", "Lutgarde"];

function act(state: GameState, player: number, action: Action): GameState {
  const result = applyAction(state, player, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

function allCardIds(state: GameState): string[] {
  return [
    ...state.players.flatMap((p) => p.hand),
    ...state.drawPile,
    ...state.discardPile,
  ];
}

describe("standardDeck", () => {
  it("has 52 different cards, 13 per suit", () => {
    const deck = standardDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((c) => `${c.suit}-${c.rank}`)).size).toBe(52);
    for (const suit of ["hearts", "diamonds", "clubs", "spades"]) {
      expect(deck.filter((c) => c.suit === suit)).toHaveLength(13);
    }
  });
});

describe("createGame", () => {
  it("deals 7 cards each, every card exactly once, and turns one card up", () => {
    const state = createGame({ seed: 1, playerNames: names });
    const all = allCardIds(state);
    expect(all).toHaveLength(52);
    expect(new Set(all).size).toBe(52);
    expect(state.players.every((p) => p.hand.length === HAND_SIZE)).toBe(true);
    expect(HAND_SIZE).toBe(7);
    expect(state.discardPile).toHaveLength(1);
  });

  it("deals 2, then 3, then 2 cards, starting left of the dealer", () => {
    const state = createGame({ seed: 7, playerNames: names });
    const [order] = shuffle(standardDeck(), 7);
    // Cards come off the end of the shuffled deck, which got ids c0 to c51.
    const id = (i: number) => `c${i}`;
    expect(state.dealer).toBe(1);
    expect(state.players[0]?.hand).toEqual(
      [51, 50, 47, 46, 45, 41, 40].map(id),
    );
    expect(state.players[1]?.hand).toEqual(
      [49, 48, 44, 43, 42, 39, 38].map(id),
    );
    expect(state.discardPile).toEqual([id(37)]);
    expect(state.cards[id(37)]).toEqual(order[37]);
  });

  it("starts in the opening, with the player left of the dealer", () => {
    const state = createGame({ seed: 1, playerNames: names });
    expect(state.phase).toBe("opening");
    expect(state.starter).toBe(0);
    expect(state.current).toBe(0);
    expect(state.round).toBe(1);
    expect(state.scores).toEqual([0, 0]);
  });

  it("deals the same game from the same seed", () => {
    expect(createGame({ seed: 5, playerNames: names })).toEqual(
      createGame({ seed: 5, playerNames: names }),
    );
  });

  it("refuses a game for one player", () => {
    expect(() => createGame({ seed: 1, playerNames: ["Solo"] })).toThrow();
  });
});

describe("playing cards", () => {
  it("puts the cards on the discard pile in order and passes the turn", () => {
    const state = rigged({ hands: ["5c 5d 9s", "2h"], discard: "4c" });
    const next = act(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "5c 5d"),
    });
    expect(handOf(next, 0)).toEqual(cards("9s"));
    expect(topOf(next)).toEqual(cards("5d")[0]);
    expect(next.current).toBe(1);
    expect(next.lastMove).toEqual({
      player: 0,
      kind: "play",
      cards: cards("5c 5d"),
      drew: 0,
      forced: null,
    });
  });

  it("refuses a card that doesn't fit", () => {
    const state = rigged({ hands: ["5c 9s", "2h"], discard: "4c" });
    const result = applyAction(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "9s"),
    });
    expect(result).toEqual({ ok: false, error: "illegal-move" });
  });

  it("refuses cards the player doesn't hold, or the same card twice", () => {
    const state = rigged({ hands: ["5c", "5d"], discard: "4c" });
    const theirs = idsOf(state, 1, "5d");
    const mine = idsOf(state, 0, "5c");
    expect(applyAction(state, 0, { type: "play", cardIds: theirs }).ok).toBe(
      false,
    );
    expect(
      applyAction(state, 0, { type: "play", cardIds: [...mine, ...mine] }).ok,
    ).toBe(false);
  });

  it("refuses a move out of turn", () => {
    const state = rigged({ hands: ["5c", "5d"], discard: "4c" });
    const result = applyAction(state, 1, {
      type: "play",
      cardIds: idsOf(state, 1, "5d"),
    });
    expect(result).toEqual({ ok: false, error: "not-your-turn" });
  });

  it("refuses a jump or a pass while a card fits", () => {
    const state = rigged({ hands: ["5c 9s", "2h"], discard: "4c" });
    expect(turnOptions(state, 0)).toEqual({
      kind: "play",
      startCards: idsOf(state, 0, "5c"),
      canJump: false,
    });
    const [nine] = idsOf(state, 0, "9s");
    expect(
      applyAction(state, 0, { type: "jump", cardId: nine as string }).ok,
    ).toBe(false);
    expect(applyAction(state, 0, { type: "pass" }).ok).toBe(false);
  });
});

describe("jumping to keep a black queen", () => {
  it("is allowed when only a black queen fits", () => {
    const state = rigged({ hands: ["Qc 9c", "2h"], discard: "4c", draw: "8d" });
    expect(turnOptions(state, 0)).toEqual({
      kind: "play",
      startCards: idsOf(state, 0, "Qc"),
      canJump: true,
    });
    const [nine] = idsOf(state, 0, "9c");
    const next = act(state, 0, { type: "jump", cardId: nine as string });
    expect(handOf(next, 0)).toEqual(cards("Qc 8d"));
    expect(topOf(next)).toEqual(cards("9c")[0]);
    expect(next.lastMove).toMatchObject({ player: 0, kind: "jump", drew: 1 });
  });

  it("is not a jump with the queen herself: she fits, so she is played", () => {
    const state = rigged({ hands: ["Qc 9c", "2h"], discard: "4c", draw: "8d" });
    const [queen] = idsOf(state, 0, "Qc");
    const result = applyAction(state, 0, {
      type: "jump",
      cardId: queen as string,
    });
    if (!result.ok) throw new Error(result.error);
    const next = result.state;
    expect(next.lastMove).toMatchObject({ kind: "play", drew: 0 });
    expect(handOf(next, 0)).toEqual(cards("9c"));
  });

  it("is not allowed while another card fits", () => {
    const state = rigged({ hands: ["5c Qc 9s", "2h"], discard: "4c" });
    expect(turnOptions(state, 0)).toMatchObject({ canJump: false });
    const [nine] = idsOf(state, 0, "9s");
    expect(
      applyAction(state, 0, { type: "jump", cardId: nine as string }).ok,
    ).toBe(false);
  });

  it("doesn't count a red queen: she is an ordinary card", () => {
    const state = rigged({ hands: ["Qh 9s", "2h"], discard: "Jh" });
    expect(turnOptions(state, 0)).toMatchObject({ canJump: false });
  });

  it("is not allowed while opening: who can open must, even with a queen", () => {
    const state = rigged({
      hands: ["Qc 9s", "2h"],
      discard: "4c",
      draw: "8d",
      phase: "opening",
    });
    expect(turnOptions(state, 0)).toMatchObject({
      kind: "play",
      canJump: false,
    });
    const [nine] = idsOf(state, 0, "9s");
    expect(
      applyAction(state, 0, { type: "jump", cardId: nine as string }).ok,
    ).toBe(false);
  });

  it("is what a grandmother does when the jump costs one card", () => {
    const state = rigged({
      hands: ["2h", "Qc 9c 2d 7d"],
      discard: "4c",
      draw: "8d",
    });
    const view = viewFor({ ...state, current: 1 }, 1);
    const [nine] = idsOf(state, 1, "9c");
    expect(chooseAction(view)).toEqual({ type: "jump", cardId: nine });
  });

  it("is not what she does when the jump would cost more: she lays the queen", () => {
    const state = rigged({
      hands: ["2h", "Qc 9s 2d 7d"],
      discard: "4c",
      draw: "8d",
    });
    const view = viewFor({ ...state, current: 1 }, 1);
    expect(chooseAction(view)).toEqual({
      type: "play",
      cardIds: idsOf(state, 1, "Qc"),
    });
  });

  it("leaves a grandmother who can't play to jump", () => {
    const state = rigged({ hands: ["2h", "10c"], discard: "4c", draw: "8d" });
    const view = viewFor({ ...state, current: 1 }, 1);
    expect(chooseAction(view)).toMatchObject({ type: "jump" });
  });
});

describe("opening", () => {
  it("lets a player who can't open pass instead of jumping", () => {
    const state = rigged({
      hands: ["9s Kd", "5c"],
      discard: "4c",
      phase: "opening",
    });
    expect(turnOptions(state, 0)).toEqual({ kind: "pass" });
    const next = act(state, 0, { type: "pass" });
    expect(next.current).toBe(1);
    expect(next.phase).toBe("opening");
    expect(handOf(next, 0)).toEqual(cards("9s Kd"));
  });

  it("deals the round again when nobody at a table of four could open", () => {
    const state = rigged({
      hands: ["9s Kd", "10c Jc", "8h 9h", "Qd 2s"],
      discard: "4c",
      draw: "2c 3c 4c",
      phase: "opening",
      round: 2,
    });
    let next = act(state, 0, { type: "pass" });
    next = act(next, 1, { type: "pass" });
    next = act(next, 2, { type: "pass" });
    next = act(next, 3, { type: "pass" });
    expect(next.phase).toBe("opening");
    expect(next.round).toBe(2);
    expect(next.dealer).toBe(state.dealer);
    expect(next.current).toBe(state.starter);
    expect(next.openingPasses).toBe(0);
    expect(next.players.every((p) => p.hand.length === HAND_SIZE)).toBe(true);
    expect(allCardIds(next)).toHaveLength(52);
    expect(next.lastMove).toMatchObject({ player: 3, kind: "redeal" });
  });

  it("also deals again when nobody at a table of two could open: nobody jumps", () => {
    const state = rigged({
      hands: ["9s Kd", "10c Jc"],
      discard: "4c",
      draw: "2d 3d 6d 7d",
      phase: "opening",
    });
    let next = act(state, 0, { type: "pass" });
    next = act(next, 1, { type: "pass" });
    expect(next.phase).toBe("opening");
    expect(next.dealer).toBe(state.dealer);
    expect(next.current).toBe(state.starter);
    expect(next.openingPasses).toBe(0);
    expect(next.players.every((p) => p.hand.length === HAND_SIZE)).toBe(true);
    expect(next.scores).toEqual(state.scores);
    expect(allCardIds(next)).toHaveLength(52);
    expect(next.lastMove).toMatchObject({ player: 1, kind: "redeal" });
  });

  it("refuses a pass once the opening is over", () => {
    const state = rigged({ hands: ["9s", "5c"], discard: "4c" });
    expect(applyAction(state, 0, { type: "pass" }).ok).toBe(false);
  });
});

describe("jumping", () => {
  const jump = (top: string, hand: string) => {
    const state = rigged({
      hands: [hand, "2c"],
      discard: top,
      draw: "3c 4c 5c 6c",
    });
    const [id] = idsOf(state, 0, hand.split(" ")[0] as string);
    return act(state, 0, { type: "jump", cardId: id as string });
  };

  it("costs 1 card with the same suit", () => {
    const next = jump("4h", "10h Ks");
    expect(next.lastMove?.drew).toBe(1);
    expect(handOf(next, 0)).toHaveLength(2);
    expect(topOf(next)).toEqual(cards("10h")[0]);
  });

  it("costs 2 cards for a jump of up to 5 ranks", () => {
    // Q to 2 is 3 ranks the short way round.
    expect(jump("Qd", "2s 9s").lastMove?.drew).toBe(2);
    expect(jump("4h", "9s Ks").lastMove?.drew).toBe(2);
  });

  it("costs 3 cards for a jump of more than 5 ranks", () => {
    expect(jump("4h", "10s Ks").lastMove?.drew).toBe(3);
  });

  it("is only allowed when nothing fits", () => {
    const state = rigged({ hands: ["5c 9s", "2h"], discard: "4c" });
    const [id] = idsOf(state, 0, "9s");
    expect(
      applyAction(state, 0, { type: "jump", cardId: id as string }).ok,
    ).toBe(false);
  });

  it("reshuffles the discard pile when the draw pile runs out", () => {
    const state = rigged({
      hands: ["10s Ks", "2c"],
      discard: "7d 8d 9d 4h",
      draw: "",
    });
    const [id] = idsOf(state, 0, "10s");
    const next = act(state, 0, { type: "jump", cardId: id as string });
    expect(next.lastMove?.drew).toBe(3);
    expect(handOf(next, 0)).toHaveLength(4);
    expect(topOf(next)).toEqual(cards("10s")[0]);
    expect(next.discardPile).toHaveLength(1);
    expect(next.drawPile).toHaveLength(1);
    expect(allCardIds(next)).toHaveLength(7);
    // The reshuffled cards got new ids.
    for (const old of state.discardPile) {
      expect(next.drawPile.includes(old)).toBe(false);
    }
  });
});

describe("unchecked moves, as at a real table", () => {
  const unchecked = { unchecked: true };
  const tryMove = (state: GameState, action: Action) =>
    applyAction(state, 0, action, unchecked);
  const done = (state: GameState, action: Action) => {
    const result = tryMove(state, action);
    if (!result.ok) throw new Error(result.error);
    return result.state;
  };

  it("turns cards that don't fit into a jump with the first of them", () => {
    const state = rigged({
      hands: ["9s 5c 3d", "2h"],
      discard: "4c",
      draw: "6d 7d 8d",
    });
    const next = done(state, {
      type: "play",
      cardIds: idsOf(state, 0, "9s 3d"),
    });
    expect(topOf(next)).toEqual(cards("9s")[0]);
    // 4 to 9 is five ranks: two penalty cards. The 3 stays in hand.
    expect(handOf(next, 0)).toEqual(cards("5c 3d 8d 7d"));
    expect(next.lastMove).toMatchObject({
      kind: "jump",
      cards: cards("9s"),
      drew: 2,
      mistake: true,
    });
    expect(next.current).toBe(1);
  });

  it("plays the cards that fit and gives back the rest when a later card doesn't follow", () => {
    const state = rigged({
      hands: ["5c 3d", "2h"],
      discard: "4c",
      draw: "6d 7d",
    });
    const next = done(state, {
      type: "play",
      cardIds: idsOf(state, 0, "5c 3d"),
    });
    expect(topOf(next)).toEqual(cards("5c")[0]);
    expect(next.lastMove).toMatchObject({ kind: "play", drew: 0 });
    expect(handOf(next, 0)).toEqual(cards("3d"));
  });

  it("plays a card that fits when you call it a jump: no penalty for a good move", () => {
    const state = rigged({
      hands: ["5c 9s", "2h"],
      discard: "4c",
      draw: "6d 7d",
    });
    const [five] = idsOf(state, 0, "5c");
    const next = done(state, { type: "jump", cardId: five as string });
    expect(topOf(next)).toEqual(cards("5c")[0]);
    expect(next.lastMove).toMatchObject({ kind: "play", drew: 0 });
    expect(handOf(next, 0)).toEqual(cards("9s"));
  });

  it("plays cards that fit as usual", () => {
    const state = rigged({ hands: ["5c 6c", "2h"], discard: "4c" });
    const next = done(state, {
      type: "play",
      cardIds: idsOf(state, 0, "5c 6c"),
    });
    expect(next.lastMove).toEqual({
      player: 0,
      kind: "play",
      cards: cards("5c 6c"),
      drew: 0,
      forced: null,
    });
  });

  it("still refuses cards that don't fit without it", () => {
    const state = rigged({ hands: ["9s 5c", "2h"], discard: "4c" });
    const play: Action = { type: "play", cardIds: idsOf(state, 0, "9s") };
    expect(applyAction(state, 0, play)).toEqual({
      ok: false,
      error: "illegal-move",
    });
  });

  it("allows a jump while a card fits, and it is no mistake", () => {
    const state = rigged({
      hands: ["5c 9s", "2h"],
      discard: "4c",
      draw: "6d 7d",
    });
    const [nine] = idsOf(state, 0, "9s");
    const next = done(state, { type: "jump", cardId: nine as string });
    expect(next.lastMove).toMatchObject({ kind: "jump", drew: 2 });
    expect(next.lastMove?.mistake).toBeUndefined();
  });

  it("allows a pass while opening, even for who could open", () => {
    const state = rigged({
      hands: ["5c 9s", "2h"],
      discard: "4c",
      phase: "opening",
    });
    const next = done(state, { type: "pass" });
    expect(next.current).toBe(1);
    expect(next.phase).toBe("opening");
    expect(handOf(next, 0)).toEqual(cards("5c 9s"));
  });

  it("refuses cards that don't fit while opening: no jump and no penalty cards", () => {
    const state = rigged({
      hands: ["5c 9s", "2h"],
      discard: "4c",
      draw: "6d 7d",
      phase: "opening",
    });
    const result = tryMove(state, {
      type: "play",
      cardIds: idsOf(state, 0, "9s"),
    });
    expect(result).toEqual({ ok: false, error: "illegal-move" });
    // A card that fits still opens.
    const next = done(state, { type: "play", cardIds: idsOf(state, 0, "5c") });
    expect(next.phase).toBe("playing");
    expect(handOf(next, 0)).toEqual(cards("9s"));
  });

  it("lets a black queen open on a start card of her own suit, and only there", () => {
    const spades = rigged({
      hands: ["Qs 9h", "2h"],
      discard: "5s",
      phase: "opening",
    });
    const opened = done(spades, {
      type: "play",
      cardIds: idsOf(spades, 0, "Qs"),
    });
    expect(topOf(opened)).toEqual(cards("Qs")[0]);
    expect(opened.lastMove).toMatchObject({ kind: "play" });

    const clubs = rigged({
      hands: ["Qc 9h", "2h"],
      discard: "5s",
      phase: "opening",
    });
    expect(
      tryMove(clubs, { type: "play", cardIds: idsOf(clubs, 0, "Qc") }).ok,
    ).toBe(false);
  });

  it("still refuses a jump while opening and a pass after it", () => {
    const opening = rigged({
      hands: ["5c 9s", "2h"],
      discard: "4c",
      phase: "opening",
    });
    const [nine] = idsOf(opening, 0, "9s");
    expect(tryMove(opening, { type: "jump", cardId: nine as string }).ok).toBe(
      false,
    );
    const playing = rigged({ hands: ["5c 9s", "2h"], discard: "4c" });
    expect(tryMove(playing, { type: "pass" }).ok).toBe(false);
  });

  it("still refuses cards you don't hold", () => {
    const state = rigged({ hands: ["5c", "5d"], discard: "4c" });
    expect(
      tryMove(state, { type: "play", cardIds: idsOf(state, 1, "5d") }).ok,
    ).toBe(false);
    expect(tryMove(state, { type: "play", cardIds: [] }).ok).toBe(false);
  });
});

describe("red queens", () => {
  it("make the next player draw 2 cards", () => {
    const state = rigged({
      hands: ["Qh 3c", "2c"],
      discard: "Jh",
      draw: "4c 5c 6c",
    });
    const next = act(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "Qh"),
    });
    expect(handOf(next, 1)).toHaveLength(3);
    expect(next.lastMove?.forced).toEqual({ player: 1, count: 2 });
  });

  it("make the next player draw 2 cards each", () => {
    const state = rigged({
      hands: ["Qh Qd 3c", "2c"],
      discard: "Jh",
      draw: "4c 5c 6c 7c 8c",
    });
    const next = act(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "Qh Qd"),
    });
    expect(next.lastMove?.forced).toEqual({ player: 1, count: 4 });
  });

  it("count as a jump card too", () => {
    const state = rigged({
      hands: ["Qd 9s", "2c"],
      discard: "4c",
      draw: "3c 4c 5c 6c 7c",
    });
    const [id] = idsOf(state, 0, "Qd");
    const next = act(state, 0, { type: "jump", cardId: id as string });
    expect(next.lastMove?.forced).toEqual({ player: 1, count: 2 });
  });
});

describe("end of a round", () => {
  it("scores the cards left in hand when a player goes out", () => {
    const state = rigged({
      hands: ["5c 5d", "7h 3s 2s As"],
      discard: "4c",
    });
    const next = act(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "5c 5d"),
    });
    expect(next.phase).toBe("round-over");
    expect(next.lastRound).toEqual({ winner: 0, points: [0, 28] });
    expect(next.scores).toEqual([0, 28]);
    expect(applyAction(next, 1, { type: "pass" })).toEqual({
      ok: false,
      error: "game-over",
    });
  });

  it("makes the next player draw for a red queen before scoring", () => {
    const state = rigged({
      hands: ["Qh", "2c"],
      discard: "Jh",
      draw: "4c 5c",
    });
    const next = act(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "Qh"),
    });
    expect(next.lastRound?.points).toEqual([
      0,
      penaltyPoints(cards("2c 5c 4c")),
    ]);
  });

  it("deals the next round with the next dealer and keeps the totals", () => {
    const state = createGame({ seed: 3, playerNames: names });
    const over: GameState = {
      ...state,
      phase: "round-over",
      scores: [4, 9],
    };
    const next = startNextRound(over);
    expect(next.round).toBe(2);
    expect(next.dealer).toBe(0);
    expect(next.starter).toBe(1);
    expect(next.current).toBe(1);
    expect(next.phase).toBe("opening");
    expect(next.scores).toEqual([4, 9]);
    expect(next.players.every((p) => p.hand.length === HAND_SIZE)).toBe(true);
    expect(allCardIds(next)).toHaveLength(52);
  });

  it("doesn't deal a new round while one is being played", () => {
    const state = createGame({ seed: 3, playerNames: names });
    expect(startNextRound(state)).toBe(state);
  });

  it("plays on while every player stays under 100 points", () => {
    const state = rigged({
      hands: ["5c", "7h 3s 2s As"],
      discard: "4c",
      round: 6,
      scores: [40, 71],
    });
    const next = act(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "5c"),
    });
    expect(next.scores).toEqual([40, 99]);
    expect(next.phase).toBe("round-over");
  });

  it("ends the match once a player reaches 100 points", () => {
    const state = rigged({
      hands: ["5c", "7h 3s 2s As"],
      discard: "4c",
      round: 6,
      scores: [40, 72],
    });
    const next = act(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "5c"),
    });
    expect(next.scores).toEqual([40, 100]);
    expect(next.phase).toBe("match-over");
    expect(startNextRound(next)).toBe(next);
  });
});

describe("viewFor", () => {
  it("hides the other hands and the draw pile", () => {
    const state = createGame({ seed: 2, playerNames: names });
    const view = viewFor(state, 0);
    expect(view.players[0]?.hand.every((c) => c.face !== null)).toBe(true);
    expect(view.players[1]?.hand.every((c) => c.face === null)).toBe(true);
    expect(view.drawPile.every((c) => c.face === null)).toBe(true);
    expect(view.discardPile.every((c) => c.face !== null)).toBe(true);
  });

  it("shows every hand once the round is scored", () => {
    const state = rigged({ hands: ["5c", "2c 3c"], discard: "4c" });
    const next = act(state, 0, {
      type: "play",
      cardIds: idsOf(state, 0, "5c"),
    });
    const view = viewFor(next, 0);
    expect(view.players[1]?.hand.every((c) => c.face !== null)).toBe(true);
  });

  it("tells only the current player what they can do", () => {
    const state = createGame({ seed: 2, playerNames: names });
    expect(viewFor(state, 1).options).toEqual({ kind: "wait" });
    expect(viewFor(state, 0).options.kind).not.toBe("wait");
  });
});

describe("full matches between computer players", () => {
  it.each([
    2, 3, 4,
  ])("always ends with %i players, with only legal moves and all 52 cards kept", (count) => {
    const playerNames = ["You", "Lutgarde", "Annie", "Lilianne"].slice(
      0,
      count,
    );
    for (let seed = 1; seed <= 20; seed++) {
      let state = createGame({ seed, playerNames });
      let steps = 0;
      while (state.phase !== "match-over") {
        if (state.phase === "round-over") {
          state = startNextRound(state);
          continue;
        }
        const player = state.current;
        const action = chooseAction(viewFor(state, player));
        expect(action).not.toBeNull();
        state = act(state, player, action as Action);
        const all = allCardIds(state);
        expect(all).toHaveLength(52);
        expect(new Set(all).size).toBe(52);
        steps++;
        expect(steps).toBeLessThan(20_000);
      }
      expect(state.scores.some((s) => s >= SCORE_LIMIT)).toBe(true);
    }
  });
});

describe("timeOut, when the hourglass runs out at a table with other people", () => {
  it("makes the player take one card, and passes the turn", () => {
    const state = rigged({
      hands: ["9s 5c", "2h 3h"],
      discard: "4c",
      draw: "6d 7d",
    });
    const result = timeOut(state, 0);
    if (!result.ok) throw new Error(result.error);
    const next = result.state;
    expect(handOf(next, 0)).toEqual(cards("9s 5c 7d"));
    expect(next.current).toBe(1);
    expect(next.lastMove).toMatchObject({
      player: 0,
      kind: "timeout",
      drew: 1,
    });
    expect(topOf(next)).toEqual(cards("4c")[0]);
  });

  it("counts as passing while opening, and deals again when nobody opened", () => {
    const state = rigged({
      hands: ["9s", "2h", "8h", "Kd"],
      discard: "4c",
      draw: "6d 7d 8d 9d 10d",
      phase: "opening",
    });
    const first = timeOut(state, 0);
    if (!first.ok) throw new Error(first.error);
    expect(first.state.phase).toBe("opening");
    expect(first.state.current).toBe(1);
    expect(first.state.openingPasses).toBe(1);
    expect(first.state.lastMove?.kind).toBe("timeout");

    let next = act(first.state, 1, { type: "pass" });
    next = act(next, 2, { type: "pass" });
    next = act(next, 3, { type: "pass" });
    expect(next.lastMove?.kind).toBe("redeal");
  });

  it("only times out the player whose turn it is, while the round is on", () => {
    const state = rigged({ hands: ["9s", "2h"], discard: "4c", draw: "6d" });
    expect(timeOut(state, 1)).toEqual({ ok: false, error: "not-your-turn" });
    const over = { ...state, phase: "round-over" as const };
    expect(timeOut(over, 0)).toEqual({ ok: false, error: "game-over" });
  });
});
