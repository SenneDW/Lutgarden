import { nextRandom } from "@lutgarden/cards";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  mySituation,
  scoreRound,
  startNextRound,
  timeOut,
  viewFor,
} from "./game";
import { legalMoves } from "./moves";
import { build, card, lay, setup, take } from "./test-helpers";
import type { Action, GameState } from "./types";

function play(state: GameState, player: number, action: Action): GameState {
  const result = applyAction(state, player, action);
  if (!result.ok) throw new Error(`${result.error}: ${JSON.stringify(action)}`);
  return result.state;
}

const names = (count: number) =>
  Array.from({ length: count }, (_, i) => `P${i}`);

const cardsOf = (won: string) => won.split(" ").map(card);

/** How many cards there are, wherever they lie. */
const total = (s: GameState) =>
  s.stock.length +
  s.pot.flatMap((p) => p.cardIds).length +
  s.players.reduce((n, p) => n + p.hand.length + p.taken.length, 0);

describe("the deal", () => {
  it("gives everyone four cards and puts four in the pot", () => {
    for (const count of [2, 3, 4]) {
      const s = createGame({ seed: 5, playerNames: names(count) });
      expect(s.players.map((p) => p.hand.length)).toEqual(
        names(count).map(() => 4),
      );
      expect(s.pot).toHaveLength(4);
      expect(s.stock).toHaveLength(52 - 4 - 4 * count);
      // The last player deals, so the first one starts.
      expect(s.dealer).toBe(count - 1);
      expect(s.current).toBe(0);
    }
  });

  it("takes two to four players", () => {
    expect(() => createGame({ seed: 1, playerNames: names(1) })).toThrow();
    expect(() => createGame({ seed: 1, playerNames: names(5) })).toThrow();
  });

  it("is the same for the same seed", () => {
    const options = { seed: 42, playerNames: names(3) };
    expect(createGame(options)).toEqual(createGame(options));
  });

  it("deals four more to everyone when the hands are empty, and none to the pot", () => {
    let s = setup({
      hands: ["2h", "3h"],
      stock: "Kh Kd Ks Kc Qh Qd Qs Qc Jh",
      pot: ["9c"],
    });
    s = play(s, 0, lay("2h"));
    expect(s.lastMove?.dealt).toBe(false);
    s = play(s, 1, lay("3h"));
    expect(s.lastMove?.dealt).toBe(true);
    expect(s.players.map((p) => p.hand.length)).toEqual([4, 4]);
    expect(s.pot).toHaveLength(3);
    expect(s.stock).toHaveLength(1);
    expect(s.current).toBe(0);
  });
});

describe("a turn", () => {
  it("puts what you take on your own pile, with the card you played", () => {
    const s = play(
      setup({ hands: ["9h Kd", "3h"], pot: ["4c", "5c", "2s"], stock: "Ah" }),
      0,
      take("9h", "4c", "5c"),
    );
    expect(s.players[0]?.taken).toEqual(["4c", "5c", "9h"]);
    expect(s.pot.map((p) => p.cardIds)).toEqual([["2s"]]);
    expect(s.lastTaker).toBe(0);
    expect(s.current).toBe(1);
    expect(s.lastMove).toMatchObject({ kind: "take", wip: false });
  });

  it("lays a card on the first free spot, and the others stay where they are", () => {
    let s = setup({ hands: ["9h Kd", "Qh"], pot: ["9c", "5c"], stock: "Ah" });
    s = play(s, 0, take("9h", "9c"));
    s = play(s, 1, lay("Qh"));
    expect(s.pot.map((p) => [p.cardIds[0], p.spot])).toEqual([
      ["5c", 1],
      ["Qh", 0],
    ]);
  });

  it("only takes the moves of whose turn it is, and only good ones", () => {
    const s = setup({ hands: ["9h", "3h"], pot: ["9c"], stock: "Ah" });
    expect(applyAction(s, 1, lay("3h"))).toEqual({
      ok: false,
      error: "not-your-turn",
    });
    expect(applyAction(s, 0, take("9h", "3h"))).toEqual({
      ok: false,
      error: "illegal-move",
    });
  });

  it("builds, and the build is yours to take next time", () => {
    let s = setup({
      hands: ["5h 7h", "Kh Qd"],
      pot: ["2c", "Jc"],
      stock: "Ah",
    });
    s = play(s, 0, build(7, "5h", "2c"));
    expect(s.pot).toContainEqual({
      spot: 0,
      cardIds: ["2c", "5h"],
      build: { value: 7, double: false, owner: 0 },
    });
    s = play(s, 1, lay("Kh"));
    s = play(s, 0, take("7h", "2c", "5h"));
    expect(s.players[0]?.taken).toHaveLength(3);
  });

  it("lets someone else take or raise your build", () => {
    const start = setup({
      hands: ["5h 7h", "7d 2d 9d"],
      pot: ["2c", "Jc"],
      stock: "Ah",
    });
    const built = play(start, 0, build(7, "5h", "2c"));
    expect(play(built, 1, take("7d", "2c", "5h")).lastTaker).toBe(1);
    const raised = play(built, 1, build(9, "2d", "2c", "5h"));
    expect(raised.lastMove?.build).toEqual({
      value: 9,
      double: false,
      raised: true,
    });
    expect(raised.pot.find((p) => p.build)?.build?.owner).toBe(1);
  });

  it("adds a second build of the same value to the first", () => {
    let s = setup({
      hands: ["5h 8h", "2h 8d Kd"],
      pot: ["3c", "6c", "Jc"],
      stock: "Ah",
    });
    s = play(s, 0, build(8, "5h", "3c"));
    // Not naming the build that lies there makes no difference.
    s = play(s, 1, build(8, "2h", "6c"));
    const builds = s.pot.filter((p) => p.build);
    expect(builds).toHaveLength(1);
    expect(builds[0]?.build).toEqual({ value: 8, double: true, owner: 1 });
    expect(builds[0]?.cardIds).toHaveLength(4);
  });
});

describe("a wip", () => {
  it("is taking the last card from the pot", () => {
    const s = play(
      setup({ hands: ["9h Kd", "3h"], pot: ["4c", "5c"], stock: "Ah" }),
      0,
      take("9h", "4c", "5c"),
    );
    expect(s.lastMove?.wip).toBe(true);
    expect(s.players[0]?.wips).toEqual(["9h"]);
  });

  it("doesn't count on the last deal", () => {
    const s = play(
      setup({ hands: ["9h Kd", "3h"], pot: ["4c", "5c"] }),
      0,
      take("9h", "4c", "5c"),
    );
    expect(s.pot).toHaveLength(0);
    expect(s.lastMove?.wip).toBe(false);
    expect(s.players[0]?.wips).toEqual([]);
  });
});

describe("the end of a round", () => {
  it("gives what is left to whoever took last, without a wip", () => {
    let s = setup({ hands: ["9h", "3h"], pot: ["9c", "5c", "Kc"] });
    s = play(s, 0, take("9h", "9c"));
    s = play(s, 1, lay("3h"));
    expect(s.phase).toBe("round-over");
    expect(s.lastMove?.leftover).toEqual({ player: 0, count: 3 });
    expect(s.players[0]?.taken).toHaveLength(5);
    expect(s.players[0]?.wips).toEqual([]);
  });

  it("counts eleven points, and one for each wip", () => {
    const [a, b] = scoreRound([
      { cards: cardsOf("As 2s 3s Ah 10d"), wips: 2 },
      { cards: cardsOf("Ac Ad 4s 5h"), wips: 0 },
    ]);
    expect(a).toEqual({
      cards: 5,
      spades: 3,
      mostCards: true,
      mostSpades: true,
      tenOfDiamonds: true,
      twoOfSpades: true,
      aces: 2,
      wips: 2,
      points: 2 + 2 + 2 + 1 + 2 + 2,
    });
    expect(b?.points).toBe(2);
  });

  it("gives nobody the points for a tie", () => {
    const scores = scoreRound([
      { cards: cardsOf("3s 4h"), wips: 0 },
      { cards: cardsOf("4s 5h"), wips: 0 },
      { cards: [], wips: 0 },
    ]);
    expect(scores.map((s) => s.points)).toEqual([0, 0, 0]);
    // With no cards at all there is no most either.
    expect(scoreRound([{ cards: [], wips: 0 }])[0]?.points).toBe(0);
  });

  it("goes on with the next dealer until someone reaches the target", () => {
    const hands = { hands: ["Ah", "3h"], pot: ["Ac"] };
    const over = (scores: number[]) =>
      play(
        play(setup({ ...hands, scores }), 0, take("Ah", "Ac")),
        1,
        lay("3h"),
      );
    const s = over([0, 0]);
    expect(s.phase).toBe("round-over");
    expect(s.scores).toEqual([4, 0]);
    const next = startNextRound(s);
    expect(next.dealer).toBe((s.dealer + 1) % 2);
    expect(next.current).toBe((next.dealer + 1) % 2);
    expect(next.round).toBe(2);
    expect(next.scores).toEqual([4, 0]);
    expect(next.players.every((p) => p.taken.length === 0)).toBe(true);

    expect(over([17, 3]).phase).toBe("match-over");
    expect(applyAction(over([17, 3]), 0, lay("3h"))).toEqual({
      ok: false,
      error: "game-over",
    });
  });
});

describe("the hourglass", () => {
  const late = (s: GameState) => {
    const result = timeOut(s, 0);
    if (!result.ok) throw new Error(result.error);
    return result.state.lastMove;
  };

  it("takes the most cards it can", () => {
    const s = setup({ hands: ["3h 9h", "Kh"], pot: ["3c", "4c", "5c", "Kc"] });
    expect(late(s)).toMatchObject({ kind: "take", timeout: true });
    expect(late(s)?.taken).toHaveLength(2);
  });

  it("takes your own build first", () => {
    const s = setup({
      hands: ["7h 9h", "Kh"],
      pot: [["5c 2c", { value: 7, owner: 0 }], "3c", "4c", "As", "Ac"],
    });
    expect(late(s)?.card).toEqual(card("7h"));
  });

  it("lays the lowest card when there is nothing to take", () => {
    const s = setup({ hands: ["9h 3h Kd", "Kh"], pot: ["Jc"] });
    expect(late(s)).toMatchObject({ kind: "lay", card: card("3h") });
  });
});

describe("what a player sees", () => {
  const s = createGame({ seed: 3, playerNames: names(3) });
  const view = viewFor(s, 1);

  it("hides the other hands and the cards to come", () => {
    expect(view.players[1]?.hand.every((c) => c.face)).toBe(true);
    expect(view.players[0]?.hand.every((c) => c.face === null)).toBe(true);
    expect(view.stock.every((c) => c.face === null)).toBe(true);
    expect(view.pot.every((p) => p.cards[0]?.face)).toBe(true);
    const text = JSON.stringify(view);
    expect(text).not.toContain("rng");
    // Four in the pot and four in the hand: no other face gets out.
    expect(text.match(/"suit"/g)).toHaveLength(8);
  });

  it("only gives a situation to whoever has to move", () => {
    expect(mySituation(view)).toBeNull();
    expect(mySituation(viewFor(s, 0))?.hand).toHaveLength(4);
  });
});

/** Plays a whole match with random moves, and checks the table after each one. */
function randomMatch(seed: number, count: number) {
  let s = createGame({ seed, playerNames: names(count) });
  let rng = seed * 31;
  let mostStacks = 0;
  let turns = 0;
  while (s.phase !== "match-over") {
    if (s.phase === "round-over") {
      const { lastRound } = s;
      const wips = lastRound?.reduce((n, p) => n + p.wips, 0) ?? 0;
      const points = lastRound?.reduce((n, p) => n + p.points, 0) ?? 0;
      const tied =
        (lastRound?.some((p) => p.mostCards) ? 0 : 2) +
        (lastRound?.some((p) => p.mostSpades) ? 0 : 2);
      expect(points).toBe(11 + wips - tied);
      expect(s.players.reduce((n, p) => n + p.taken.length, 0)).toBe(52);
      s = startNextRound(s);
      continue;
    }
    const now = mySituation(viewFor(s, s.current));
    if (!now) throw new Error("Nobody to move");
    const moves = legalMoves(now);
    expect(moves.length).toBeGreaterThan(0);
    const [value, next] = nextRandom(rng);
    rng = next;
    // Mostly builds, which is where the trouble would be.
    const builds = moves.filter((m) => m.type === "build");
    const from = builds.length > 0 && value < 0.6 ? builds : moves;
    s = play(
      s,
      s.current,
      from[Math.floor(value * 997) % from.length] as Action,
    );
    turns++;
    expect(total(s)).toBe(52);
    expect(new Set(s.pot.map((p) => p.spot)).size).toBe(s.pot.length);
    const values = s.pot.flatMap((p) => (p.build ? [p.build.value] : []));
    expect(new Set(values).size).toBe(values.length);
    // Nobody has a build left without a card for it, so none is there at a new deal.
    if (s.lastMove?.dealt) expect(values).toEqual([]);
    mostStacks = Math.max(mostStacks, s.pot.length);
  }
  return { mostStacks, turns };
}

describe("whole matches with random moves", () => {
  for (const count of [2, 3, 4]) {
    it(`stay sound with ${count} players`, () => {
      for (let seed = 1; seed <= 40; seed++) {
        const { mostStacks } = randomMatch(seed, count);
        expect(mostStacks).toBeLessThanOrEqual(20);
      }
    });
  }
});
