import { createGame, viewFor } from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import { jitter, layout } from "./layout";

const view = viewFor(createGame({ seed: 11, playerNames: ["You", "Bot"] }), 0);

describe("layout", () => {
  it("gives every card a pose", () => {
    const poses = layout(view);
    expect(poses.size).toBe(52);
  });

  it.each([
    false,
    true,
  ])("puts no two cards in the same spot (narrow: %s)", (narrow) => {
    const spots = [...layout(view, narrow).values()].map((p) =>
      p.position.map((n) => n.toFixed(4)).join(","),
    );
    expect(new Set(spots).size).toBe(spots.length);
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
