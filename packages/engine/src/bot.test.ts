import { describe, expect, it } from "vitest";
import { chooseAction, STRENGTHS, type Strength } from "./bot";
import { applyAction, createGame, startNextRound, viewFor } from "./game";
import { idsOf, rigged } from "./test-helpers";
import type { GameState } from "./types";

/** A whole match between computer players; returns the final scores. */
function playMatch(seed: number, strengths: readonly Strength[]): number[] {
  let state: GameState = createGame({
    seed,
    playerNames: strengths.map((s, i) => `${s}${i}`),
  });
  let steps = 0;
  while (state.phase !== "match-over") {
    if (state.phase === "round-over") {
      state = startNextRound(state);
      continue;
    }
    const player = state.current;
    const action = chooseAction(viewFor(state, player), {
      strength: strengths[player],
    });
    if (!action) throw new Error("no move");
    // Checked: a move the rules don't allow throws.
    const result = applyAction(state, player, action);
    if (!result.ok) throw new Error(`${strengths[player]}: ${result.error}`);
    state = result.state;
    if (++steps > 20_000) throw new Error("match never ends");
  }
  return state.scores;
}

/** How often `strong` ends a 1-to-1 match with fewer penalty points, taking turns to open. */
function winRate(strong: Strength, weak: Strength, matches: number): number {
  let wins = 0;
  for (let seed = 1; seed <= matches; seed++) {
    const swap = seed % 2 === 0;
    const [a = 0, b = 0] = playMatch(
      seed,
      swap ? [weak, strong] : [strong, weak],
    );
    if (swap ? b < a : a < b) wins++;
  }
  return wins / matches;
}

describe("chooseAction at every strength", () => {
  it.each([
    2, 3, 4,
  ])("plays only legal moves until the match ends, with %i players", (count) => {
    for (let seed = 1; seed <= 6; seed++) {
      const strengths = Array.from(
        { length: count },
        (_, i) => STRENGTHS[(seed + i) % STRENGTHS.length] as Strength,
      );
      const scores = playMatch(seed, strengths);
      expect(scores.some((s) => s >= 100)).toBe(true);
    }
  });

  it("makes the same move for the same view, so a game can be replayed", () => {
    const state = createGame({ seed: 9, playerNames: ["A", "B"] });
    const view = viewFor(state, state.current);
    for (const strength of STRENGTHS) {
      expect(chooseAction(view, { strength })).toEqual(
        chooseAction(view, { strength }),
      );
    }
  });

  it("plays as hard when no strength is given, as before", () => {
    const state = createGame({ seed: 4, playerNames: ["A", "B"] });
    const view = viewFor(state, state.current);
    expect(chooseAction(view)).toEqual(
      chooseAction(view, { strength: "hard" }),
    );
  });
});

describe("the strengths, from easy to master", () => {
  it("each beat the one below more often than not", () => {
    for (let i = 1; i < STRENGTHS.length; i++) {
      const strong = STRENGTHS[i] as Strength;
      const weak = STRENGTHS[i - 1] as Strength;
      expect(winRate(strong, weak, 80), `${strong} vs ${weak}`).toBeGreaterThan(
        0.6,
      );
    }
  });

  it("let master beat easy almost always, though luck still counts", () => {
    const rate = winRate("master", "easy", 80);
    expect(rate).toBeGreaterThan(0.85);
  });
});

describe("master", () => {
  it("makes a next player with one card left draw, with a red queen", () => {
    const state = rigged({
      hands: ["5c", "Qh 10h 3c 7d"],
      discard: "Jh",
      draw: "2d 3d 4d 6d",
      current: 1,
    });
    const view = viewFor(state, 1);
    expect(chooseAction(view, { strength: "master" })).toEqual({
      type: "play",
      cardIds: idsOf(state, 1, "Qh"),
    });
  });

  it("goes out when she can, whatever else she might keep", () => {
    const state = rigged({
      hands: ["5c 6c 7c", "9h 10h"],
      discard: "Jh",
      draw: "2d 3d",
      current: 1,
    });
    const view = viewFor(state, 1);
    const action = chooseAction(view, { strength: "master" });
    expect(action?.type).toBe("play");
    if (action?.type === "play") expect(action.cardIds).toHaveLength(2);
  });
});
