import {
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  jumpPenalty,
  viewFor,
} from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import {
  deal,
  dealOrder,
  deckLayout,
  FLIGHT_MS,
  gather,
  stackOrder,
  turn,
} from "./choreography";
import {
  layout,
  type TableCard,
  type TablePicture,
  tableShape,
} from "./layout";

const shape = tableShape("wide");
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

describe("your hand while it is dealt", () => {
  it.each([
    "suit",
    "rank",
    "power",
    "dealt",
  ] as const)("fills from left to right, without gaps (%s)", (sort) => {
    const mine = view.players[view.me]?.hand.map((c) => c.id) ?? [];
    const poses = layout(view, "wide", sort);
    const across = dealOrder(view, sort)
      .filter((c) => mine.includes(c.id))
      .map((c) => poses.get(c.id)?.position[0] ?? 0);
    expect(across).toHaveLength(7);
    expect(across).toEqual([...across].sort((x, y) => x - y));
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

/**
 * A jump with an expensive penalty while one card is left on the draw pile, so the discard
 * pile has to be reshuffled halfway through the drawing.
 */
function reshuffleTurn(): [GameState, GameState] {
  const [, state] = playUntil((s) => {
    const action = chooseAction(viewFor(s, s.current));
    const top = s.cards[s.discardPile.at(-1) ?? ""];
    const card = action?.type === "jump" ? s.cards[action.cardId] : undefined;
    return !!top && !!card && jumpPenalty(top, card) >= 2;
  });
  const before: GameState = {
    ...state,
    drawPile: state.drawPile.slice(0, 1),
    discardPile: [...state.drawPile.slice(1), ...state.discardPile],
  };
  const action = chooseAction(viewFor(before, before.current));
  if (!action) throw new Error("No jump");
  const result = applyAction(before, before.current, action);
  if (!result.ok) throw new Error(result.error);
  return [before, result.state];
}

describe("turn with a reshuffle", () => {
  const [before, after] = reshuffleTurn();
  const moves = turn(viewFor(before, 0), viewFor(after, 0), shape);
  const lastOld = before.drawPile[0] ?? "";
  const fresh = after.drawPile;
  const drawnNew = after.players
    .flatMap((p) => p.hand)
    .filter((id) => !(id in before.cards));

  it("draws the last card of the old draw pile before the reshuffle", () => {
    const first = Math.min(
      ...fresh.map((id) => moves.paths.get(id)?.[0]?.at ?? -1),
    );
    expect(moves.delays.get(lastOld)).toBeLessThan(first);
  });

  it("starts the new cards face up where the old discard pile lay", () => {
    for (const id of fresh) {
      const start = moves.initial.get(id);
      expect(start?.face).not.toBeNull();
      expect(start?.position[0]).toBeCloseTo(shape.discardX, 0);
    }
  });

  it("picks the pile up, cuts it, then riffles it onto the draw pile", () => {
    expect(moves.shuffleAt).toBeDefined();
    for (const id of fresh) {
      const [pickUp, cut] = moves.paths.get(id) ?? [];
      expect(pickUp?.pose.position[0]).toBe(shape.drawX);
      expect(pickUp?.pose.face).toBeNull();
      expect(cut?.at).toBeGreaterThan(pickUp?.at ?? Infinity);
      expect(cut?.pose.position[0]).not.toBe(shape.drawX);
      expect(moves.delays.get(id)).toBeGreaterThanOrEqual(
        moves.shuffleAt ?? Infinity,
      );
    }
    // Riffled from the bottom up.
    const landed = fresh.map((id) => moves.delays.get(id) ?? -1);
    expect(landed).toEqual([...landed].sort((x, y) => x - y));
  });

  it("draws the reshuffled cards only once the riffle is done", () => {
    expect(drawnNew.length).toBeGreaterThan(0);
    const riffled = Math.max(...fresh.map((id) => moves.delays.get(id) ?? 0));
    for (const id of drawnNew) {
      expect(moves.paths.get(id)).toHaveLength(3);
      expect(moves.delays.get(id)).toBeGreaterThan(riffled);
    }
  });
});

describe("a joker that ends its own trick", () => {
  const card = (id: string, face: TableCard["face"] = null) => ({ id, face });
  const joker = { joker: "red" } as const;
  const before: TablePicture = {
    me: 0,
    dealer: 0,
    players: [{ hand: [card("a")] }, { hand: [card("j"), card("b")] }],
    drawPile: [card("old")],
    discardPile: [card("t")],
  };
  const after: TablePicture = {
    ...before,
    players: [{ hand: [card("a")] }, { hand: [card("b")] }],
    drawPile: [card("old"), card("t"), card("j", joker)],
    discardPile: [],
    shown: ["j"],
  };

  it("lies face up on the pile first, and then everything goes together", () => {
    const moves = turn(before, after, tableShape("wide"));
    const [stop] = moves.paths.get("j") ?? [];
    expect(stop?.at).toBe(0);
    expect(stop?.pose.face).toEqual(joker);
    expect(stop?.pose.position[0]).toBeGreaterThan(0);
    const wait = moves.delays.get("j") ?? 0;
    expect(wait).toBeGreaterThan(FLIGHT_MS);
    expect(moves.delays.get("t")).toBe(wait);
    expect(moves.delays.has("old")).toBe(false);
    expect(moves.lastStart).toBe(wait);
  });

  it("isn't shown again in the next turn", () => {
    expect(turn(after, after, tableShape("wide")).paths.size).toBe(0);
  });
});
