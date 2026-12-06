import {
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  viewFor,
} from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import {
  deal,
  dealOrder,
  deckLayout,
  gather,
  stackOrder,
  turn,
} from "./choreography";
import { tableShape } from "./layout";

const shape = tableShape(false);
const game = createGame({ seed: 11, playerNames: ["You", "Bot"] });
const view = viewFor(game, 0);

/** Lets the computer play both sides until a move matches `stop`. */
function playUntil(
  stop: (after: GameState) => boolean,
): [GameState, GameState] {
  let current = game;
  for (let i = 0; i < 2000; i++) {
    const action = chooseAction(viewFor(current, current.current));
    if (!action) throw new Error("The computer had no move");
    const result = applyAction(current, current.current, action);
    if (!result.ok) throw new Error(result.error);
    if (stop(result.state)) return [current, result.state];
    current = result.state;
  }
  throw new Error("The game never got there");
}

describe("dealOrder", () => {
  it("deals 2, 3 and 2 cards per player, starting left of the dealer", () => {
    const owner = (id: string) =>
      view.players.findIndex((p) => p.hand.some((c) => c.id === id));
    const a = (view.dealer + 1) % 2;
    const b = view.dealer;
    expect(dealOrder(view).map((c) => owner(c.id))).toEqual([
      ...[a, a, b, b],
      ...[a, a, a, b, b, b],
      ...[a, a, b, b],
    ]);
  });
});

describe("deckLayout", () => {
  it("stacks all 52 cards face down, with the first card to deal on top", () => {
    const poses = deckLayout(view, shape);
    expect(poses.size).toBe(52);
    expect(stackOrder(view).at(-1)?.id).toBe(dealOrder(view)[0]?.id);
    const heights = [...poses.values()].map((p) => p.position[1]);
    expect(new Set(heights).size).toBe(52);
    for (const pose of poses.values()) expect(pose.rotation[1]).toBe(Math.PI);
  });
});

describe("deal", () => {
  it("deals the hands one by one and the start card last", () => {
    const moves = deal(view, shape);
    const delays = dealOrder(view).map((c) => moves.delays.get(c.id) ?? -1);
    expect(delays).toEqual([...delays].sort((x, y) => x - y));
    expect(new Set(delays).size).toBe(delays.length);
    const start = view.discardPile.at(-1)?.id ?? "";
    expect(moves.delays.get(start)).toBe(moves.lastStart);
    expect(moves.lastStart).toBeGreaterThan(delays.at(-1) ?? 0);
    expect(moves.initial.size).toBe(52);
  });
});

describe("gather", () => {
  it("leaves the draw pile where it is and waits longer for higher cards", () => {
    const moves = gather(view);
    for (const card of view.drawPile) expect(moves.delays.get(card.id)).toBe(0);
    const delays = stackOrder(view).map((c) => moves.delays.get(c.id) ?? -1);
    expect(delays).toEqual([...delays].sort((x, y) => x - y));
  });
});

describe("turn", () => {
  it("puts played cards down one after the other, in the order they were laid", () => {
    const [before, after] = playUntil(
      (s) => s.lastMove?.kind === "play" && s.lastMove.cards.length >= 2,
    );
    const moves = turn(viewFor(before, 0), viewFor(after, 0), shape);
    const laid = after.discardPile.slice(before.discardPile.length);
    const delays = laid.map((id) => moves.delays.get(id) ?? -1);
    expect(delays[0]).toBe(0);
    expect(delays).toEqual([...delays].sort((x, y) => x - y));
    expect(new Set(delays).size).toBe(delays.length);
  });

  it("draws penalty cards after the jump, top of the draw pile first", () => {
    const [before, after] = playUntil(
      (s) =>
        s.lastMove?.kind === "jump" &&
        s.lastMove.drew > 1 &&
        s.discardPile.length > 1,
    );
    const moves = turn(viewFor(before, 0), viewFor(after, 0), shape);
    const jumpCard = after.discardPile.at(-1) ?? "";
    // Drawn from the top: the last id of the old draw pile went first.
    const drawn = before.drawPile
      .filter((id) => !after.drawPile.includes(id))
      .reverse();
    expect(drawn.length).toBeGreaterThan(1);
    const delays = drawn.map((id) => moves.delays.get(id) ?? -1);
    expect(delays[0]).toBeGreaterThan(moves.delays.get(jumpCard) ?? 0);
    expect(delays).toEqual([...delays].sort((x, y) => x - y));
  });
});
