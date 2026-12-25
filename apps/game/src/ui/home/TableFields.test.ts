import type { NewTable } from "@lutgarden/table";
import { describe, expect, it } from "vitest";
import { withGame } from "./TableFields";

const TABLE: NewTable = {
  game: "koehandel",
  seats: 4,
  level: "hard",
  strength: "medium",
  quick: true,
};

describe("withGame", () => {
  it("keeps the chairs and the other settings when the game allows them", () => {
    expect(withGame(TABLE, "lutgarde")).toEqual({ ...TABLE, game: "lutgarde" });
  });

  it("takes the nearest number of chairs the game allows", () => {
    expect(withGame({ ...TABLE, seats: 5 }, "lutgarde").seats).toBe(4);
    const two: NewTable = { ...TABLE, game: "lutgarde", seats: 2 };
    expect(withGame(two, "presidenten").seats).toBe(3);
  });

  it("keeps a chair for everyone who already sits there", () => {
    const table: NewTable = { ...TABLE, seats: 3 };
    expect(withGame(table, "presidenten", 4).seats).toBe(4);
    // More people than Lutgarde has chairs: that game can't be chosen, so any answer will do.
    expect(withGame(table, "lutgarde", 5).seats).toBe(4);
  });
});
