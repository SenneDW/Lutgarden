import type { Action, Card, GameView, PotView } from "@lutgarden/wippen";
import { describe, expect, it } from "vitest";
import { moveLabel, refusalText, stackName } from "./sentences";

const SUITS = { h: "hearts", d: "diamonds", c: "clubs", s: "spades" } as const;
const face = (id: string): Card => ({
  rank: Number(id.slice(0, -1)) as Card["rank"],
  suit: SUITS[id.at(-1) as keyof typeof SUITS],
});
const known = (id: string) => ({ id, face: face(id) });
const loose = (id: string): PotView => ({
  spot: 0,
  cards: [known(id)],
  build: null,
});
const build = (
  ids: string[],
  value: number,
  double = false,
  owner = 0,
): PotView => ({
  spot: 0,
  cards: ids.map(known),
  build: { value, double, owner },
});

function view(hand: string[], pot: PotView[]): GameView {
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
    pot: pot.map((s, spot) => ({ ...s, spot })),
    stock: [],
    seen: [],
    lastTaker: null,
    round: 1,
    scoreTarget: 21,
    lastRound: null,
    lastMove: null,
    turn: 3,
  };
}

describe("moveLabel", () => {
  const label = (hand: string[], pot: PotView[], action: Action) =>
    moveLabel(view(hand, pot), action);

  it("says how many cards you take", () => {
    const pot = [loose("3h"), loose("4d")];
    expect(
      label(["7s"], pot, { type: "take", cardId: "7s", potIds: ["3h", "4d"] }),
    ).toBe("Neem 2 kaarten");
    expect(
      label(["3s"], pot, { type: "take", cardId: "3s", potIds: ["3h"] }),
    ).toBe("Neem 1 kaart");
  });

  it("tells a build, a raised one and a double one apart", () => {
    const hand = ["3s", "7s", "9c"];
    const make = (pot: PotView[], cardId: string, value: number) =>
      label(hand, pot, {
        type: "build",
        cardId,
        potIds: pot.flatMap((s) => s.cards.map((c) => c.id)),
        value,
      });
    expect(make([loose("4d")], "3s", 7)).toBe("Bouw voor 7");
    expect(make([build(["2h", "4d"], 6)], "3s", 9)).toBe("Bouw boven tot 9");
    expect(make([build(["2h", "5d"], 7), loose("4d")], "3s", 7)).toBe(
      "Bouw dubbel voor 7",
    );
    expect(make([loose("4d"), loose("7d")], "3s", 7)).toBe(
      "Bouw dubbel voor 7",
    );
  });
});

describe("refusalText", () => {
  it("says which card you miss for a build", () => {
    const table = view(["3s", "9c"], [loose("4d")]);
    const take: Action = { type: "take", cardId: "3s", potIds: ["4d"] };
    expect(refusalText(table, take, "no-match")).toContain("een 7 in je hand");
  });

  it("doesn't speak of building when the sum is too high or a face card is in it", () => {
    const table = view(["9s", "12c"], [loose("4d")]);
    for (const cardId of ["9s", "12c"]) {
      const take: Action = { type: "take", cardId, potIds: ["4d"] };
      expect(refusalText(table, take, "no-match")).not.toContain("bouwen");
    }
  });

  it("names the build you still have to take", () => {
    const table = view(["7s", "2c"], [build(["3h", "4d"], 7)]);
    const lay: Action = { type: "lay", cardId: "7s" };
    expect(refusalText(table, lay, "keep-for-build")).toContain("bouw voor 7");
  });

  it("doesn't give away what you could take", () => {
    const table = view(["7s", "2c"], [loose("7d")]);
    const lay: Action = { type: "lay", cardId: "2c" };
    expect(refusalText(table, lay, "must-take")).not.toMatch(/\d/);
  });
});

describe("stackName", () => {
  it("names a loose card and a build", () => {
    expect(stackName(loose("4d"))).toBe("ruiten 4");
    expect(stackName(build(["3h", "4d"], 7, true))).toBe(
      "dubbele bouw voor 7 (harten 3, ruiten 4)",
    );
  });
});
