import { describe, expect, it } from "vitest";
import {
  beatenLine,
  divide,
  FILTER_FROM,
  filterChoices,
  filterGames,
  NO_FILTER,
  playersRange,
  resumable,
  type ShelfGame,
  shelfPlan,
  UNDER_BOX,
} from "./shelves";

function game(id: string, more: Partial<ShelfGame> = {}): ShelfGame {
  return {
    id,
    name: id,
    href: `/${id}`,
    line: "",
    about: "",
    seats: [2, 3, 4],
    minutes: 30,
    fromAge: 8,
    colour: "#000",
    cover: { face: { suit: "spades", rank: 1 }, tint: "#fff", ground: "rays" },
    beaten: [],
    resume: null,
    playedAt: 0,
    ...more,
  };
}
const ids = (games: readonly ShelfGame[]) => games.map((g) => g.id);

describe("resumable", () => {
  it("puts the game you played last first, and leaves out the others", () => {
    const games = [
      game("a", { resume: "ronde 1", playedAt: 10 }),
      game("b", { playedAt: 99 }),
      game("c", { resume: "ronde 2", playedAt: 30 }),
      game("d", { resume: "ronde 3", playedAt: 20 }),
    ];
    expect(ids(resumable(games))).toEqual(["c", "d", "a"]);
  });

  it("keeps games saved before there were times, in their own order at the end", () => {
    const games = [
      game("a", { resume: "ronde 1" }),
      game("b", { resume: "ronde 1" }),
      game("c", { resume: "ronde 1", playedAt: 5 }),
    ];
    expect(ids(resumable(games))).toEqual(["c", "a", "b"]);
  });
});

describe("filterGames", () => {
  const games = [
    game("quick", { seats: [2, 3, 4, 5], minutes: 10 }),
    game("four", { seats: [4], minutes: 30 }),
    game("evening", { seats: [3, 4], minutes: 60 }),
  ];

  it("leaves everything there without a choice", () => {
    expect(filterGames(games, NO_FILTER)).toEqual(games);
  });

  it("keeps the games you can play with that many people", () => {
    expect(ids(filterGames(games, { players: 3, length: null }))).toEqual([
      "quick",
      "evening",
    ]);
  });

  it("keeps the games that take that long", () => {
    const by = (length: "short" | "medium" | "long") =>
      ids(filterGames(games, { players: null, length }));
    expect(by("short")).toEqual(["quick"]);
    expect(by("medium")).toEqual(["four"]);
    expect(by("long")).toEqual(["evening"]);
  });

  it("needs both to fit, and can come up empty", () => {
    expect(ids(filterGames(games, { players: 4, length: "long" }))).toEqual([
      "evening",
    ]);
    expect(filterGames(games, { players: 5, length: "long" })).toEqual([]);
  });
});

describe("filterChoices", () => {
  const many = (more: (i: number) => Partial<ShelfGame>) =>
    Array.from({ length: FILTER_FROM }, (_, i) => game(`g${i}`, more(i)));

  it("offers nothing while there are few games", () => {
    const few = many((i) => ({ minutes: i * 20 })).slice(1);
    expect(filterChoices(few)).toEqual({ players: [], lengths: [] });
  });

  it("offers only what some game has", () => {
    const games = many((i) => ({
      seats: i === 0 ? [2] : [4],
      minutes: i === 0 ? 10 : 60,
    }));
    expect(filterChoices(games)).toEqual({
      players: [2, 4],
      lengths: ["short", "long"],
    });
  });

  it("leaves out a choice that would change nothing", () => {
    const same = many(() => ({ seats: [4], minutes: 30 }));
    expect(filterChoices(same)).toEqual({ players: [], lengths: [] });
  });
});

describe("the ticket", () => {
  it("says how many can play", () => {
    expect(playersRange([3, 4, 5])).toBe("3–5");
    expect(playersRange([4])).toBe("4");
  });

  it("names the grandmothers you beat, or the only one left", () => {
    expect(beatenLine([])).toBe("nog niemand verslagen");
    expect(beatenLine(["Annie"])).toBe("Annie verslagen");
    expect(beatenLine(["Annie", "Janine"])).toBe("Janine en Annie");
    expect(beatenLine(["Annie", "Janine", "Lilianne"])).toBe("alleen Lut nog");
    expect(beatenLine(["Annie", "Janine", "Lilianne", "Lut"])).toBe(
      "alle vier verslagen",
    );
  });
});

describe("divide", () => {
  it("fills the shelves evenly", () => {
    expect(divide(7, 4)).toEqual([4, 3]);
    expect(divide(13, 6)).toEqual([5, 4, 4]);
    expect(divide(14, 7)).toEqual([7, 7]);
    expect(divide(0, 4)).toEqual([]);
  });

  it("only leaves a game alone when there are two places on a shelf", () => {
    for (let count = 2; count <= 30; count++) {
      for (let columns = 3; columns <= 8; columns++) {
        const shelves = divide(count, columns);
        expect(shelves.reduce((a, b) => a + b, 0)).toBe(count);
        expect(Math.max(...shelves)).toBeLessThanOrEqual(columns);
        expect(Math.min(...shelves)).toBeGreaterThan(1);
      }
    }
  });
});

describe("shelfPlan", () => {
  it("fits every shelf in the room of a laptop, for 3 up to 14 games", () => {
    const rooms = [
      [1294, 500],
      [1368, 600],
    ] as const;
    for (const [width, height] of rooms) {
      for (let count = 1; count <= 14; count++) {
        const plan = shelfPlan(count, width, height);
        const high = plan.shelves.length * (plan.box.height + UNDER_BOX);
        expect(high).toBeLessThanOrEqual(height);
        expect(plan.columns * plan.slot).toBeLessThanOrEqual(width);
        expect(plan.box.width).toBeLessThanOrEqual(plan.slot);
      }
    }
  });

  it("puts three games in the middle, with room for bottles on both sides", () => {
    const plan = shelfPlan(3, 1368, 600);
    expect(plan.shelves).toEqual([3]);
    expect(plan.side).toBeGreaterThan(100);
  });

  it("puts two boxes next to each other on a phone, and scrolls", () => {
    const plan = shelfPlan(14, 343, 420);
    expect(plan.columns).toBe(2);
    expect(plan.shelves).toHaveLength(7);
    expect(plan.box.width).toBeGreaterThan(140);
  });
});
