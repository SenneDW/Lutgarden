import { describe, expect, it } from "vitest";
import { GAMES } from "./games";
import { moduleOf } from "./modules";
import { PEOPLE, sent, startedFor } from "./test-helpers";

const wippen = moduleOf("wippen");

describe("a move of Wippen on its way to the table", () => {
  it("arrives whole, and isn't mistaken for a move of another game", () => {
    const moves = [
      { type: "take", cardId: "c1", potIds: ["c2", "c3"] },
      { type: "build", cardId: "c1", potIds: ["c2"], value: 7 },
      { type: "lay", cardId: "c1" },
    ] as const;
    for (const move of moves) {
      const action =
        "potIds" in move ? { ...move, potIds: [...move.potIds] } : move;
      expect(sent(action)).toEqual(action);
      for (const game of GAMES) {
        const read = moduleOf(game).parseAction(action);
        expect(read).toEqual(game === "wippen" ? action : null);
      }
    }
  });

  it("is refused when a field is wrong", () => {
    const wrong: unknown[] = [
      { type: "take", cardId: "c1" },
      { type: "take", cardId: "c1", potIds: [] },
      { type: "take", cardId: 1, potIds: ["c2"] },
      { type: "build", cardId: "c1", potIds: ["c2"] },
      { type: "build", cardId: "c1", potIds: ["c2"], value: 11 },
      { type: "build", cardId: "c1", potIds: ["c2"], value: 2.5 },
      { type: "build", cardId: "c1", potIds: ["c2"], value: "7" },
      { type: "lay" },
      { type: "swap", cardId: "c1" },
    ];
    for (const value of wrong) expect(wippen.parseAction(value)).toBeNull();
  });
});

describe("the time a turn of Wippen takes", () => {
  it("waits for the new cards when everyone gets a hand", () => {
    const { game } = startedFor("wippen", PEOPLE.slice(0, 2), false, {
      seats: 2,
    });
    if (!game) throw new Error("not started");
    const card = { suit: "hearts", rank: 5 } as const;
    const lastMove = {
      player: 0,
      kind: "lay",
      timeout: false,
      card,
      taken: [],
      build: null,
      wip: false,
      dealt: false,
      leftover: null,
    } as const;
    const settle = (change: object) =>
      wippen.settleMs({
        ...game,
        lastMove: { ...lastMove, taken: [], ...change },
      });
    expect(settle({ dealt: true })).toBeGreaterThan(settle({}) + 1000);
    expect(settle({ wip: true })).toBeGreaterThan(settle({}));
  });
});
