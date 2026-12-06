import type { Card, GameView } from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import { selectableCards, toggleSelection } from "./selection";

const c = (suit: Card["suit"], rank: Card["rank"]): Card => ({ suit, rank });

/** A view where it's your turn, with 4♥ on top of the discard pile. */
function viewWith(kind: "play" | "jump"): GameView {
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
    discardPile: [{ id: "t", face: c("hearts", 4) }],
    phase: "playing",
    current: 0,
    dealer: 1,
    round: 1,
    roundsToPlay: 5,
    lastRound: null,
    lastMove: null,
    turn: 1,
    options:
      kind === "play" ? { kind: "play", startCards: ["a", "b"] } : { kind },
  };
}

describe("selection", () => {
  it("offers only the cards that can come next", () => {
    const view = viewWith("play");
    expect([...selectableCards(view, [])]).toEqual(["a", "b"]);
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
    expect(toggleSelection(view, ["a", "b", "c"], "b")).toEqual(["a"]);
  });

  it("keeps one card at a time while jumping", () => {
    const view = viewWith("jump");
    expect(selectableCards(view, []).size).toBe(4);
    expect(toggleSelection(view, ["a"], "d")).toEqual(["d"]);
  });
});
