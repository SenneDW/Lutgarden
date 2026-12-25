import {
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  viewFor,
} from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { tradeUnderWay } from "./useSettledView";

describe("tradeUnderWay", () => {
  it("holds back exactly the moves that end a trade", () => {
    let state: GameState = createGame({
      seed: 3,
      playerNames: ["Jij", "Annie", "Lut"],
      quick: true,
    });
    let ended = 0;
    while (state.phase === "playing") {
      const before = viewFor(state, 0);
      const action = chooseAction(viewFor(state, state.current), {
        strength: "easy",
      });
      const result = action && applyAction(state, state.current, action);
      if (!result?.ok) throw new Error("the bot got stuck");
      state = result.state;
      const closes = action?.type === "accept" || action?.type === "counter";
      if (closes) ended++;
      expect(tradeUnderWay(before, viewFor(state, 0))).toBe(closes);
    }
    expect(ended).toBeGreaterThan(0);
  });
});
