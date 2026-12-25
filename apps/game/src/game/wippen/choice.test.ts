import {
  type Card,
  type GameView,
  type PotView,
  problemWith,
} from "@lutgarden/wippen";
import { describe, expect, it } from "vitest";
import { fittingCards, movesFor, NOTHING, toggled } from "./choice";
import { stillThere } from "./store";

const SUITS = { h: "hearts", d: "diamonds", c: "clubs", s: "spades" } as const;
const known = (id: string) => ({
  id,
  face: {
    rank: Number(id.slice(0, -1)) as Card["rank"],
    suit: SUITS[id.at(-1) as keyof typeof SUITS],
  },
});

/** Your turn, with this hand; a build in the pot is written as [value, cards]. */
function view(hand: string[], pot: (string | [number, string[]])[]): GameView {
  const player = { taken: [], wips: [], score: 0 };
  return {
    me: 0,
    current: 0,
    dealer: 1,
    phase: "playing",
    players: [
      { ...player, name: "Jij", hand: hand.map(known) },
      { ...player, name: "Annie", hand: [] },
    ],
    pot: pot.map(
      (s, spot): PotView =>
        typeof s === "string"
          ? { spot, cards: [known(s)], build: null }
          : {
              spot,
              cards: s[1].map(known),
              build: { value: s[0], double: false, owner: 1 },
            },
    ),
    stock: [],
    seen: [],
    lastTaker: null,
    round: 1,
    scoreTarget: 21,
    lastRound: null,
    lastMove: null,
    turn: 1,
  };
}

describe("choosing cards", () => {
  const table = view(["3s", "7c"], ["4d", [7, ["2h", "5h"]]]);

  it("has one card from your hand: another takes its place", () => {
    const first = toggled(table, NOTHING, "3s");
    expect(toggled(table, first, "7c").card).toBe("7c");
    expect(toggled(table, first, "3s").card).toBeNull();
  });

  it("takes a build in and out whole", () => {
    const chosen = toggled(table, NOTHING, "5h");
    expect(chosen.pot).toEqual(["2h", "5h"]);
    expect(toggled(table, chosen, "2h").pot).toEqual([]);
  });

  it("ignores cards that aren't yours or in the pot", () => {
    expect(toggled(table, NOTHING, "9d")).toBe(NOTHING);
  });

  it("drops what is gone while the others play", () => {
    const choice = { card: "3s", pot: ["4d", "9d"] };
    expect(stillThere(table, choice)).toEqual({ card: "3s", pot: ["4d"] });
    // The 2 has become part of a build since.
    expect(stillThere(table, { card: "1s", pot: ["2h"] })).toEqual(NOTHING);
  });
});

describe("movesFor", () => {
  it("lays down a card without anything from the pot", () => {
    const moves = movesFor(view(["3s"], ["4d"]), { card: "3s", pot: [] });
    expect(moves.map((m) => m.type)).toEqual(["lay"]);
  });

  it("offers a build for the card you hold", () => {
    const moves = movesFor(view(["3s", "7c"], ["4d"]), {
      card: "3s",
      pot: ["4d"],
    });
    expect(moves).toMatchObject([{ type: "build", value: 7 }]);
  });

  it("offers both when the same cards can be taken or built with", () => {
    const table = view(["4s", "8c"], ["4d"]);
    const moves = movesFor(table, { card: "4s", pot: ["4d"] });
    expect(moves.map((m) => m.type)).toEqual(["take", "build"]);
  });

  it("still offers to take what doesn't fit, so you can hear why not", () => {
    const table = view(["3s", "9c"], ["4d"]);
    const [move, ...more] = movesFor(table, { card: "3s", pot: ["4d"] });
    expect(more).toEqual([]);
    expect(move?.type).toBe("take");
    const now = { me: 0, hand: ["3s", "9c"].map(known), pot: table.pot };
    expect(move && problemWith(now, move)).toBe("no-match");
  });
});

describe("fittingCards (Makkelijk)", () => {
  const sorted = (table: GameView, card: string | null, pot: string[] = []) =>
    [...fittingCards(table, { card, pot })].sort();

  it("lifts the hand cards that can do something", () => {
    expect(sorted(view(["9s", "12c"], ["4d", "5h", "2c"]), null)).toEqual([
      "9s",
    ]);
  });

  it("lifts what your card can take or build with", () => {
    const table = view(["9s", "12c"], ["4d", "5h", "11c"]);
    expect(sorted(table, "9s")).toEqual(["4d", "5h", "9s"]);
    expect(sorted(table, "9s", ["4d"])).toEqual(["4d", "5h", "9s"]);
  });

  it("doesn't lift a card only because it may be laid down", () => {
    expect(sorted(view(["9s", "12c"], ["9d"]), null)).toEqual(["9s"]);
    expect(sorted(view(["9s", "12c"], ["9d"]), "12c")).toEqual(["9s"]);
  });

  it("lifts your whole hand when nothing can be taken or built", () => {
    expect(sorted(view(["9s", "12c"], ["11d"]), null)).toEqual(["12c", "9s"]);
  });
});
