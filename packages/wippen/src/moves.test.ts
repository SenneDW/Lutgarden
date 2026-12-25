import { describe, expect, it } from "vitest";
import {
  builtBy,
  legalMoves,
  problemWith,
  splitInto,
  takesWith,
} from "./moves";
import {
  build,
  card,
  lay,
  type PotCode,
  pot,
  situation,
  take,
} from "./test-helpers";
import type { Action } from "./types";

const problem = (hand: string, lying: Parameters<typeof pot>, action: Action) =>
  problemWith(situation(hand, pot(...lying)), action);

describe("splitting numbers into groups", () => {
  it("finds the groups, whatever the order", () => {
    expect(splitInto([2, 3, 4], 9)).toBe(1);
    expect(splitInto([3, 6, 5, 4], 9)).toBe(2);
    expect(splitInto([5, 5, 5, 3, 2], 10)).toBe(2);
    expect(splitInto([7], 7)).toBe(1);
    expect(splitInto([], 7)).toBe(0);
  });

  it("uses every number, or says no", () => {
    expect(splitInto([2, 3], 9)).toBeNull();
    expect(splitInto([8, 8, 2], 9)).toBeNull();
    // Adds up to 18, but not in groups of nine.
    expect(splitInto([8, 8, 1, 1], 9)).toBe(2);
    expect(splitInto([8, 7, 3], 9)).toBeNull();
  });
});

describe("taking", () => {
  it("takes a card of the same rank, whatever the suit", () => {
    expect(problem("7h", ["7c", "2d"], take("7h", "7c"))).toBeNull();
    expect(problem("7h", ["7c", "2d"], take("7h", "2d"))).toBe("no-match");
  });

  it("takes cards that add up: a nine takes 2, 3 and 4", () => {
    const lying = ["2c", "3d", "4s", "Kh"] as const;
    expect(problem("9h", [...lying], take("9h", "2c", "3d", "4s"))).toBeNull();
    expect(problem("9h", [...lying], take("9h", "2c", "3d"))).toBe("no-match");
  });

  it("takes several groups at once", () => {
    const lying = ["9c", "4d", "5s", "Ah", "8c"];
    expect(
      problem("9h", lying, take("9h", "9c", "4d", "5s", "Ah", "8c")),
    ).toBeNull();
    // Taking less than you could is your own mistake.
    expect(problem("9h", lying, take("9h", "9c"))).toBeNull();
  });

  it("counts an ace as one", () => {
    expect(
      problem("7h", ["2c", "4d", "As"], take("7h", "2c", "4d", "As")),
    ).toBeNull();
    expect(problem("Ah", ["As"], take("Ah", "As"))).toBeNull();
  });

  it("never adds up jacks, queens and kings", () => {
    expect(problem("Kh", ["10c", "3d"], take("Kh", "10c", "3d"))).toBe(
      "no-match",
    );
    expect(takesWith(card("Jh"), pot("10c", "Ad"))).toEqual([]);
  });

  it("takes one jack, queen or king, but three when three lie there", () => {
    expect(problem("Jh", ["Jc", "Jd"], take("Jh", "Jc"))).toBeNull();
    expect(problem("Jh", ["Jc", "Jd"], take("Jh", "Jc", "Jd"))).toBe(
      "face-count",
    );
    const three = ["Jc", "Jd", "Js"];
    expect(problem("Jh", three, take("Jh", "Jc", "Jd", "Js"))).toBeNull();
    expect(problem("Jh", three, take("Jh", "Jc"))).toBe("face-count");
  });

  it("takes a build whole, only with a card of its value", () => {
    const lying: Parameters<typeof pot> = [["5c 2d", { value: 7 }], "2h"];
    expect(problem("7h", lying, take("7h", "5c", "2d"))).toBeNull();
    expect(problem("7h", lying, take("7h", "5c"))).toBe("unknown-card");
    expect(problem("5h", lying, take("5h", "5c", "2d"))).toBe("no-match");
    // A build doesn't add up with other cards.
    expect(problem("9h", lying, take("9h", "5c", "2d", "2h"))).toBe("no-match");
  });

  it("takes a build together with other groups of the same value", () => {
    const lying: Parameters<typeof pot> = [
      ["5c 2d", { value: 7 }],
      "2h",
      "4d",
      "As",
    ];
    expect(
      problem("7h", lying, take("7h", "5c", "2d", "2h", "4d", "As")),
    ).toBeNull();
  });

  it("refuses cards that aren't there, or are named twice", () => {
    expect(problem("7h", ["7c"], take("7h", "7d"))).toBe("unknown-card");
    expect(problem("7h", ["7c"], take("7d", "7c"))).toBe("unknown-card");
    expect(problem("4h", ["2c"], take("4h", "2c", "2c"))).toBe("unknown-card");
    expect(problem("7h", ["7c"], take("7h"))).toBe("no-match");
  });
});

describe("laying a card down", () => {
  it("is always allowed, also when you could take something", () => {
    expect(problem("7h Kd", ["8c", "9d"], lay("7h"))).toBeNull();
    expect(problem("7h Kd", [], lay("Kd"))).toBeNull();
    expect(problem("7h Kd", ["Kc"], lay("7h"))).toBeNull();
    expect(problem("7h Kd", ["3c", "4c"], lay("7h"))).toBeNull();
    expect(problem("7h Kd", [["5c 2d", { value: 7 }]], lay("7h"))).toBeNull();
  });

  it("isn't with the last card for a build of yours", () => {
    const mine: PotCode = ["5c 2d", { value: 7, owner: 0 }];
    expect(problem("7h Kd", [mine], lay("7h"))).toBe("keep-for-build");
    expect(problem("7h Kd", [mine], lay("Kd"))).toBeNull();
    expect(problem("7h 7s", [mine], lay("7h"))).toBeNull();
  });
});

describe("building", () => {
  it("builds for a card you hold: a five on a two for seven", () => {
    expect(problem("5h 7h", ["2c"], build(7, "5h", "2c"))).toBeNull();
    expect(problem("5h 8h", ["2c"], build(7, "5h", "2c"))).toBe(
      "no-card-for-build",
    );
    expect(problem("5h 8h", ["2c"], build(8, "5h", "2c"))).toBe("no-match");
  });

  it("needs another card of that value than the one it plays", () => {
    expect(problem("7h Kd", ["7c"], build(7, "7h", "7c"))).toBe(
      "no-card-for-build",
    );
    expect(problem("7h 7d", ["7c"], build(7, "7h", "7c"))).toBeNull();
  });

  it("needs a card from the pot", () => {
    expect(problem("7h 7d", ["2c"], build(7, "7h"))).toBe("no-match");
  });

  it("may be done instead of taking", () => {
    expect(problem("5h 7h", ["2c", "5c"], build(7, "5h", "2c"))).toBeNull();
  });

  it("never builds with or for jacks, queens and kings", () => {
    expect(problem("Kh Kd", ["Kc"], build(13, "Kh", "Kc"))).toBe(
      "faces-dont-build",
    );
    expect(problem("3h Kd", ["10c"], build(13, "3h", "10c"))).toBe(
      "faces-dont-build",
    );
    expect(problem("3h 7d", ["Kc"], build(7, "3h", "Kc"))).toBe(
      "faces-dont-build",
    );
  });

  it("raises a build with a card from the hand", () => {
    const lying: Parameters<typeof pot> = [["5c 3d", { value: 8 }], "Ah"];
    expect(problem("2h 10h", lying, build(10, "2h", "5c", "3d"))).toBeNull();
    expect(
      builtBy(situation("2h 10h", pot(...lying)), {
        type: "build",
        cardId: "2h",
        potIds: ["5c", "3d"],
        value: 10,
      }),
    ).toEqual({ groups: 1, raised: true });
    // Only the card from the hand raises it, not one from the pot.
    expect(problem("Ad 10h", lying, build(10, "Ad", "5c", "3d", "Ah"))).toBe(
      "no-match",
    );
  });

  it("doubles in one go: 4 and 5, 3 and 6, for nine", () => {
    const move = build(9, "4h", "5c", "3d", "6s");
    expect(problem("4h 9h", ["3d", "5c", "6s"], move)).toBeNull();
  });

  it("doubles an existing build", () => {
    const lying: Parameters<typeof pot> = [["6c 2d", { value: 8 }], "3h"];
    expect(
      problem("5h 8h", lying, build(8, "5h", "6c", "2d", "3h")),
    ).toBeNull();
  });

  it("can't raise a double build", () => {
    const double: Parameters<typeof pot> = [
      ["4c 4d", { value: 4, double: true }],
    ];
    expect(problem("2h 6h", double, build(6, "2h", "4c", "4d"))).toBe(
      "double-is-fixed",
    );
  });
});

describe("keeping a card for your build", () => {
  const mine: Parameters<typeof pot> = [
    ["5c 2d", { value: 7, owner: 0 }],
    "7c",
  ];

  it("won't let you spend the last one on something else", () => {
    expect(problem("7h 3d", mine, take("7h", "7c"))).toBe("keep-for-build");
    expect(problem("7h 3d", mine, take("7h", "7c", "5c", "2d"))).toBeNull();
    expect(problem("7h 7d", mine, take("7h", "7c"))).toBeNull();
  });

  it("doesn't ask that of someone else's build", () => {
    const theirs: Parameters<typeof pot> = [
      ["5c 2d", { value: 7, owner: 1 }],
      "7c",
    ];
    expect(problem("7h 3d", theirs, take("7h", "7c"))).toBeNull();
  });
});

describe("listing the moves", () => {
  it("finds every way to take", () => {
    const ways = takesWith(card("9h"), pot("9c", "4d", "5s"));
    expect(ways.map((w) => w.length).sort()).toEqual([1, 2, 3]);
  });

  it("finds builds, raises and doubles, and all of them are allowed", () => {
    const now = situation(
      "4h 9h 2d Kd",
      pot("3d", "5c", "6s", ["6c Ad", { value: 7 }]),
    );
    const moves = legalMoves(now);
    for (const move of moves) expect(problemWith(now, move)).toBeNull();
    const builds = moves.filter((m) => m.type === "build");
    const has = (...ids: string[]) =>
      builds.some((m) => [...m.potIds].sort().join() === ids.sort().join());
    expect(has("5c")).toBe(true);
    expect(has("5c", "3d", "6s")).toBe(true);
    expect(has("6c", "Ad")).toBe(true);
    // The nine takes 3 + 6, but any card may be laid down instead.
    expect(moves.filter((m) => m.type === "lay")).toHaveLength(4);
  });
});
