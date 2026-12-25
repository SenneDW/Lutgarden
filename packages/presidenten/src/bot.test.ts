import { describe, expect, it } from "vitest";
import { chooseAction, STRENGTHS, type Strength } from "./bot";
import { applyAction, createGame, startNextRound, viewFor } from "./game";
import { idsOf, rigged } from "./test-helpers";
import type { GameState } from "./types";

/** Plays until the round (or match) is over, checking every move. */
function playOut(start: GameState, strengths: readonly Strength[]): GameState {
  let state = start;
  let steps = 0;
  while (state.phase === "playing" || state.phase === "exchange") {
    const player = state.current;
    const action = chooseAction(viewFor(state, player), {
      strength: strengths[player],
    });
    if (!action) throw new Error("no move");
    const result = applyAction(state, player, action);
    if (!result.ok) throw new Error(`${strengths[player]}: ${result.error}`);
    state = result.state;
    if (++steps > 2000) throw new Error("round never ends");
  }
  return state;
}

/** Average finishing index per strength over single rounds, every strength in every seat. */
function averagePlaces(games: number): Record<Strength, number> {
  const total = { easy: 0, medium: 0, hard: 0, master: 0 };
  for (let seed = 1; seed <= games; seed++) {
    const strengths = STRENGTHS.map(
      (_, i) => STRENGTHS[(i + seed) % STRENGTHS.length] as Strength,
    );
    const done = playOut(
      createGame({ seed, playerNames: strengths.map(String) }),
      strengths,
    );
    done.lastRound?.order.forEach((seat, index) => {
      total[strengths[seat] as Strength] += index;
    });
  }
  for (const s of STRENGTHS) total[s] /= games;
  return total;
}

describe("chooseAction", () => {
  it.each([
    3, 4, 5,
  ])("plays only legal moves until the match ends, with %i players", (count) => {
    for (let seed = 1; seed <= 8; seed++) {
      const strengths = Array.from(
        { length: count },
        (_, i) => STRENGTHS[(seed + i) % STRENGTHS.length] as Strength,
      );
      let state = createGame({
        seed,
        playerNames: strengths.map(String),
      });
      let rounds = 0;
      while (state.phase !== "match-over") {
        state = playOut(startNextRound(state), strengths);
        if (++rounds > 50) throw new Error("match never ends");
      }
      expect(state.scores.some((s) => s >= state.scoreTarget)).toBe(true);
    }
  });

  it("waits when it isn't its turn", () => {
    const state = createGame({ seed: 2, playerNames: ["A", "B", "C"] });
    const other = (state.current + 1) % 3;
    expect(chooseAction(viewFor(state, other))).toBeNull();
  });

  it("makes the same move for the same view", () => {
    const state = createGame({ seed: 9, playerNames: ["A", "B", "C", "D"] });
    const view = viewFor(state, state.current);
    for (const strength of STRENGTHS) {
      expect(chooseAction(view, { strength })).toEqual(
        chooseAction(view, { strength }),
      );
    }
  });

  it("goes out when one play empties the hand", () => {
    const state = rigged({
      hands: ["5c", "9c 9d", "Kc Ks Ac"],
      trick: [{ player: 0, cards: "8h 8s" }],
      current: 1,
    });
    for (const strength of ["medium", "hard", "master"] as const) {
      expect(chooseAction(viewFor(state, 1), { strength })).toEqual({
        type: "play",
        cardIds: idsOf(state, 1, "9c 9d"),
      });
    }
  });

  it("puts a pair down whole on a single, rather than break it up", () => {
    const state = rigged({
      hands: ["5c", "9c 9d 4h 3s", "Kc Ks Ac"],
      trick: [{ player: 0, cards: "8h" }],
      current: 1,
    });
    for (const strength of ["medium", "hard", "master"] as const) {
      expect(chooseAction(viewFor(state, 1), { strength })).toEqual({
        type: "play",
        cardIds: idsOf(state, 1, "9c 9d"),
      });
    }
  });

  it("at medium, leads its lowest rank in full", () => {
    const state = rigged({
      hands: ["5c 5d 9h 2c", "Kc", "Ac"],
    });
    expect(chooseAction(viewFor(state, 0), { strength: "medium" })).toEqual({
      type: "play",
      cardIds: idsOf(state, 0, "5c 5d"),
    });
  });

  it("keeps its joker for later, and leads it before its last cards", () => {
    const follow = rigged({
      hands: ["5c 5d 5h 6c", "*r 9d 10h Jh 4s 3s", "Kc Ks Ac"],
      trick: [{ player: 0, cards: "8h 8s" }],
      current: 1,
    });
    const last = rigged({ hands: ["*r 9d 9h", "5c 6c 7c", "Kc Ks Ac"] });
    for (const strength of ["medium", "hard", "master"] as const) {
      expect(chooseAction(viewFor(follow, 1), { strength })).toEqual({
        type: "pass",
      });
    }
    for (const strength of ["hard", "master"] as const) {
      expect(chooseAction(viewFor(last, 0), { strength })).toEqual({
        type: "play",
        cardIds: idsOf(last, 0, "*r"),
      });
    }
  });

  it("gives its lowest cards as president, or loose ones when it plays well", () => {
    const state: GameState = {
      ...rigged({
        hands: ["3c 3d 4h 5s 9c 9d Kh", "6c 7c 8c", "Kc Ks Ac"],
        places: ["president", "burger", "stront"],
        round: 2,
      }),
      phase: "exchange",
    };
    const gift = (strength: Strength) =>
      chooseAction(viewFor(state, 0), { strength });
    expect(gift("medium")).toEqual({
      type: "give",
      cardIds: idsOf(state, 0, "3c 3d"),
    });
    expect(gift("master")).toEqual({
      type: "give",
      cardIds: idsOf(state, 0, "4h 5s"),
    });
  });

  it("at master, takes the lead when it can then go out", () => {
    // Every 2 and the other aces are gone, so an ace wins the trick, and after it the other
    // ace wins the next one: lead 7, it can go out.
    const state = rigged({
      hands: ["5c 6c", "Ac Ad 7h", "Qc Qd 4s 4c"],
      trick: [{ player: 0, cards: "Kh" }],
      cleared: "2c 2d 2h 2s Ah As",
      current: 1,
    });
    expect(chooseAction(viewFor(state, 1), { strength: "master" })).toEqual({
      type: "play",
      cardIds: idsOf(state, 1, "Ac"),
    });
    // Medium doesn't look ahead: its aces go down together.
    expect(chooseAction(viewFor(state, 1), { strength: "medium" })).toEqual({
      type: "play",
      cardIds: idsOf(state, 1, "Ac Ad"),
    });
  });

  it("at master, leads a size that a player close to going out can't follow", () => {
    const state = rigged({
      hands: ["4c 9c 9d Jh Qs", "7h", "Kc Kd Ks 8c 8d"],
    });
    expect(chooseAction(viewFor(state, 0), { strength: "master" })).toEqual({
      type: "play",
      cardIds: idsOf(state, 0, "9c 9d"),
    });
  });
});

describe("the strengths", () => {
  it("place master and hard clearly ahead of easy on average", () => {
    const places = averagePlaces(400);
    expect(places.master).toBeLessThan(places.easy - 0.5);
    expect(places.hard).toBeLessThan(places.easy - 0.3);
    expect(places.master).toBeLessThan(places.hard);
    expect(places.hard).toBeLessThan(places.medium);
    expect(places.medium).toBeLessThan(places.easy);
  });
});
