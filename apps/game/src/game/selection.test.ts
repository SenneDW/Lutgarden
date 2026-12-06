import type { Card, GameView } from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import { isJump, selectableCards, toggleSelection } from "./selection";

const c = (suit: Card["suit"], rank: Card["rank"]): Card => ({ suit, rank });

/** A view where it's your turn, with 4♦ on top of the discard pile. */
function viewWith(kind: "play" | "jump" | "queen"): GameView {
  return {
    me: 0,
    players: [
      {
        name: "Jij",
        score: 0,
        hand: [
          { id: "a", face: c("clubs", 5) },
          { id: "b", face: c("diamonds", 5) },
          { id: "c", face: c("diamonds", 6) },
          { id: "d", face: c("spades", 9) },
        ],
      },
      { name: "Lutgarde", score: 0, hand: [{ id: "x", face: null }] },
    ],
    drawPile: [],
    discardPile: [{ id: "t", face: c("diamonds", 4) }],
    phase: "playing",
    current: 0,
    dealer: 1,
    round: 1,
    scoreLimit: 100,
    lastRound: null,
    lastMove: null,
    turn: 1,
    options:
      kind === "play"
        ? { kind: "play", startCards: ["a", "b", "c"], canJump: false }
        : kind === "queen"
          ? // Pretend only "b" fits and is a black queen.
            { kind: "play", startCards: ["b"], canJump: true }
          : { kind: "jump" },
  };
}

describe("selection", () => {
  it("offers only the cards that can come next", () => {
    const view = viewWith("play");
    expect([...selectableCards(view, [])]).toEqual(["a", "b", "c"]);
    expect([...selectableCards(view, ["b"])]).toEqual(["a", "c"]);
  });

  it("adds cards in order and ignores cards that don't fit", () => {
    const view = viewWith("play");
    expect(toggleSelection(view, [], "b")).toEqual(["b"]);
    expect(toggleSelection(view, ["b"], "c")).toEqual(["b", "c"]);
    expect(toggleSelection(view, ["b"], "d")).toEqual(["b"]);
  });

  it("takes back a card together with the cards chosen after it", () => {
    const view = viewWith("play");
    expect(toggleSelection(view, ["b", "a"], "b")).toEqual([]);
  });

  it("keeps one card at a time while jumping", () => {
    const view = viewWith("jump");
    expect(selectableCards(view, []).size).toBe(4);
    expect(toggleSelection(view, ["a"], "d")).toEqual(["d"]);
    expect(isJump(view, ["d"])).toBe(true);
  });

  it("lets you jump with another card when only a black queen fits", () => {
    const view = viewWith("queen");
    expect(selectableCards(view, []).size).toBe(4);
    expect(toggleSelection(view, [], "d")).toEqual(["d"]);
    expect(isJump(view, ["d"])).toBe(true);
    // Another card replaces the one to jump with; the queen starts a play instead.
    expect(toggleSelection(view, ["d"], "a")).toEqual(["a"]);
    expect(toggleSelection(view, ["d"], "b")).toEqual(["b"]);
    expect(isJump(view, ["b"])).toBe(false);
  });
});

describe("hard mode", () => {
  it("lets you choose every card, whether it fits or not", () => {
    const view = viewWith("play");
    expect([...selectableCards(view, [], true)].sort()).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
    expect([...selectableCards(view, ["d"], true)].sort()).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("offers nothing while someone else is thinking", () => {
    const view = { ...viewWith("play"), options: { kind: "wait" as const } };
    expect(selectableCards(view, [], true).size).toBe(0);
  });

  it("adds cards in the order you click them and takes back later ones", () => {
    const view = viewWith("jump");
    let chosen = toggleSelection(view, [], "d", true);
    chosen = toggleSelection(view, chosen, "a", true);
    chosen = toggleSelection(view, chosen, "c", true);
    expect(chosen).toEqual(["d", "a", "c"]);
    expect(toggleSelection(view, chosen, "a", true)).toEqual(["d"]);
  });
});
