import { type Card, createGame, viewFor } from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import { type HandSort, jitter, layout, seatsOf, tableShape } from "./layout";

const view = viewFor(createGame({ seed: 11, playerNames: ["You", "Bot"] }), 0);

describe("layout", () => {
  it("gives every card a pose", () => {
    const poses = layout(view);
    expect(poses.size).toBe(52);
  });

  it.each([
    [2, false],
    [2, true],
    [3, false],
    [3, true],
    [4, false],
    [4, true],
  ])("puts no two cards in the same spot (%i players, narrow: %s)", (count, narrow) => {
    const names = ["You", "Lutgarde", "Annie", "Janine"].slice(0, count);
    const game = viewFor(createGame({ seed: 11, playerNames: names }), 0);
    const poses = layout(game, narrow);
    expect(poses.size).toBe(52);
    const spots = [...poses.values()].map((p) =>
      p.position.map((n) => n.toFixed(4)).join(","),
    );
    expect(new Set(spots).size).toBe(spots.length);
  });

  it("seats the player after you on your left, then round the table", () => {
    const names = ["You", "Lutgarde", "Annie", "Janine"];
    const game = viewFor(createGame({ seed: 11, playerNames: names }), 0);
    const seats = seatsOf(game, tableShape(false));
    expect(seats.map(([player]) => player)).toEqual([1, 2, 3]);
    const [left, across, right] = seats.map(([, seat]) => seat);
    expect(left?.x).toBeLessThan(0);
    expect(across?.x).toBe(0);
    expect(right?.x).toBeGreaterThan(0);
  });

  it("shows your own hand face up and the opponent's face down", () => {
    const poses = layout(view);
    for (const card of view.players[0]?.hand ?? []) {
      expect(poses.get(card.id)?.face).not.toBeNull();
      expect(poses.get(card.id)?.rotation[1]).toBe(0);
    }
    for (const card of view.players[1]?.hand ?? []) {
      expect(poses.get(card.id)?.face).toBeNull();
      expect(poses.get(card.id)?.rotation[1]).toBe(Math.PI);
    }
  });
});

describe("your hand", () => {
  const suits = ["hearts", "clubs", "diamonds", "spades"];
  /** Your cards from left to right, with their poses. */
  const fromLeft = (sort?: HandSort) => {
    const poses = layout(view, false, sort);
    return (view.players[0]?.hand ?? [])
      .map((card) => ({ face: card.face as Card, pose: poses.get(card.id) }))
      .sort((a, b) => (a.pose?.position[0] ?? 0) - (b.pose?.position[0] ?? 0));
  };

  it("lies by suit, then rank, unless you sort it otherwise", () => {
    const keys = fromLeft().map(
      ({ face }) => suits.indexOf(face.suit) * 100 + face.rank,
    );
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });

  it("lies by rank, then suit, when you sort on rank", () => {
    const keys = fromLeft("rank").map(
      ({ face }) => face.rank * 10 + suits.indexOf(face.suit),
    );
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });

  it("puts every card on top of the one on its left, as in a real hand", () => {
    const cards = fromLeft();
    for (let i = 1; i < cards.length; i++) {
      const [, y0, z0] = cards[i - 1]?.pose?.position ?? [0, 0, 0];
      const [, y1, z1] = cards[i]?.pose?.position ?? [0, 0, 0];
      expect(y1).toBeGreaterThan(y0);
      expect(z1).toBeGreaterThan(z0);
    }
  });
});

describe("jitter", () => {
  it("is stable and stays within -1 and 1", () => {
    expect(jitter("c7")).toBe(jitter("c7"));
    for (let i = 0; i < 100; i++) {
      const value = jitter(`c${i}`, 3);
      expect(value).toBeGreaterThanOrEqual(-1);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});
