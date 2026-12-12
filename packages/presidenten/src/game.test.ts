import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  placesFor,
  startNextRound,
  timeOut,
  turnOptions,
  viewFor,
} from "./game";
import { power } from "./plays";
import { cards, handOf, idsOf, rigged } from "./test-helpers";
import type { Action, Card, GameState, Place } from "./types";

function act(state: GameState, player: number, action: Action): GameState {
  const result = applyAction(state, player, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

function play(state: GameState, player: number, text: string): GameState {
  return act(state, player, {
    type: "play",
    cardIds: idsOf(state, player, text),
  });
}

const pass = (state: GameState, player: number) =>
  act(state, player, { type: "pass" });

function names(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `P${i}`);
}

function rankCount(state: GameState, player: number, rank: number): number {
  return handOf(state, player).filter((c) => c.rank === rank).length;
}

/** Plays a round to the end with simple moves: lead the lowest card, follow when possible. */
function playRound(state: GameState): GameState {
  let s = state;
  let steps = 0;
  while (s.phase === "playing") {
    const p = s.current;
    const options = turnOptions(s, p);
    const hand = s.players[p]?.hand ?? [];
    let action: Action = { type: "pass" };
    if (options.kind === "lead") {
      action = { type: "play", cardIds: [hand[0] as string] };
    } else if (options.kind === "follow" && options.count === 1) {
      const id = hand.find(
        (h) => power((s.cards[h] as Card).rank) >= options.power,
      );
      if (id) action = { type: "play", cardIds: [id] };
    }
    s = act(s, p, action);
    if (++steps > 1000) throw new Error("round never ends");
  }
  return s;
}

describe("createGame", () => {
  it.each([3, 4, 5])("deals all 52 cards once to %i players", (count) => {
    const state = createGame({ seed: 3, playerNames: names(count) });
    const all = state.players.flatMap((p) => p.hand);
    expect(all).toHaveLength(52);
    expect(new Set(all).size).toBe(52);
    const sizes = state.players.map((p) => p.hand.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  it("refuses fewer than 3 or more than 5 players", () => {
    expect(() => createGame({ seed: 1, playerNames: names(2) })).toThrow();
    expect(() => createGame({ seed: 1, playerNames: names(6) })).toThrow();
  });

  it("deals the same game from the same seed", () => {
    expect(createGame({ seed: 5, playerNames: names(4) })).toEqual(
      createGame({ seed: 5, playerNames: names(4) }),
    );
  });

  it("gives the leftover cards to the players with the fewest 2s", () => {
    for (const count of [3, 5]) {
      for (let seed = 1; seed <= 40; seed++) {
        const state = createGame({ seed, playerNames: names(count) });
        const even = Math.floor(52 / count);
        const extra = state.players.flatMap((p, i) =>
          p.hand.length > even ? [i] : [],
        );
        expect(extra).toHaveLength(52 % count);
        // Count the 2s before the leftovers: those were the last cards dealt to each.
        const twosBefore = state.players.map(
          (p) =>
            p.hand.slice(0, even).filter((id) => state.cards[id]?.rank === 2)
              .length,
        );
        const most = Math.max(...extra.map((i) => twosBefore[i] ?? 0));
        const others = twosBefore.filter((_, i) => !extra.includes(i));
        expect(others.every((t) => t >= most)).toBe(true);
        // Ties go in seat order from the dealer's left (dealer is the last seat).
        for (const i of extra) {
          for (let j = 0; j < i; j++) {
            if (!extra.includes(j)) {
              expect(twosBefore[j]).toBeGreaterThan(twosBefore[i] ?? 0);
            }
          }
        }
      }
    }
  });

  it("lets the last seat deal and the player with the most 3s start round 1", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = createGame({ seed, playerNames: names(4) });
      expect(state.dealer).toBe(3);
      expect(state.round).toBe(1);
      expect(state.places).toBeNull();
      expect(state.exchange).toEqual([]);
      const threes = [0, 1, 2, 3].map((p) => rankCount(state, p, 3));
      const most = Math.max(...threes);
      expect(state.current).toBe(threes.indexOf(most));
      expect(state.leader).toBe(state.current);
    }
  });
});

describe("leading and following", () => {
  it("asks the leader to play anything, and refuses a pass when leading", () => {
    const state = rigged({ hands: ["5c 5d 9h", "6c", "7c"] });
    expect(turnOptions(state, 0)).toEqual({ kind: "lead" });
    expect(turnOptions(state, 1)).toEqual({ kind: "wait" });
    expect(applyAction(state, 0, { type: "pass" })).toEqual({
      ok: false,
      error: "illegal-move",
    });
    expect(
      applyAction(state, 0, {
        type: "play",
        cardIds: idsOf(state, 0, "5c 9h"),
      }),
    ).toEqual({ ok: false, error: "illegal-move" });
    const next = play(state, 0, "5c 5d");
    expect(next.trick).toHaveLength(1);
    expect(next.current).toBe(1);
    expect(turnOptions(next, 1)).toEqual({
      kind: "follow",
      count: 2,
      power: power(5),
    });
  });

  it("allows equal power, and wild 2s, but not fewer or more cards", () => {
    const state = rigged({
      hands: ["Kc", "9c 9d 8h 2s Jh", "Ac", "4c"],
      trick: [{ player: 0, cards: "9h 9s" }],
      current: 1,
    });
    const tryPlay = (text: string) =>
      applyAction(state, 1, {
        type: "play",
        cardIds: idsOf(state, 1, text),
      }).ok;
    expect(tryPlay("9c 9d")).toBe(true);
    expect(tryPlay("Jh 2s")).toBe(true);
    expect(tryPlay("8h 2s")).toBe(false);
    expect(tryPlay("Jh")).toBe(false);
    expect(tryPlay("9c 9d 2s")).toBe(false);
  });

  it("refuses moves out of turn, cards not held and the same card twice", () => {
    const state = rigged({ hands: ["5c 5d", "6c", "7c"] });
    expect(applyAction(state, 1, { type: "pass" })).toEqual({
      ok: false,
      error: "not-your-turn",
    });
    const [own] = idsOf(state, 0, "5c");
    const [other] = idsOf(state, 1, "6c");
    expect(
      applyAction(state, 0, { type: "play", cardIds: [other as string] }).ok,
    ).toBe(false);
    expect(
      applyAction(state, 0, {
        type: "play",
        cardIds: [own as string, own as string],
      }).ok,
    ).toBe(false);
    expect(applyAction(state, 0, { type: "play", cardIds: [] }).ok).toBe(false);
  });

  it("makes a pass final for the rest of the trick", () => {
    let s = rigged({ hands: ["5c Ac 3d", "6c Kd 3h", "7c 3s 3c"] });
    s = play(s, 0, "5c");
    s = pass(s, 1);
    s = play(s, 2, "7c");
    // Player 1 passed, so the turn skips them.
    expect(s.current).toBe(0);
    s = play(s, 0, "Ac");
    expect(s.current).toBe(2);
    expect(s.passed).toEqual([false, true, false]);
  });

  it("clears the trick when everyone else passed, and the last player leads", () => {
    let s = rigged({ hands: ["5c Ac", "6c Kd", "7c 3s"] });
    s = play(s, 0, "5c");
    s = play(s, 1, "6c");
    s = pass(s, 2);
    s = pass(s, 0);
    expect(s.trick).toEqual([]);
    expect(s.cleared).toHaveLength(2);
    expect(s.passed).toEqual([false, false, false]);
    expect(s.current).toBe(1);
    expect(s.leader).toBe(1);
    expect(s.lastMove).toEqual({
      player: 0,
      kind: "pass",
      cards: [],
      cleared: true,
      out: false,
    });
    expect(turnOptions(s, 1)).toEqual({ kind: "lead" });
  });

  it("skips players without cards", () => {
    let s = rigged({
      hands: ["5c Ac", "", "7c 3s", "8c 9c"],
      finished: [1],
    });
    s = play(s, 0, "5c");
    expect(s.current).toBe(2);
  });

  it("gives the lead to the next player when the last player went out", () => {
    let s = rigged({ hands: ["5c Ac", "Kc", "7c 3s", "8c 9c"] });
    s = play(s, 0, "5c");
    s = play(s, 1, "Kc");
    expect(s.finished).toEqual([1]);
    expect(s.lastMove?.out).toBe(true);
    expect(s.lastMove?.cleared).toBe(false);
    s = pass(s, 2);
    s = pass(s, 3);
    s = pass(s, 0);
    expect(s.trick).toEqual([]);
    expect(s.current).toBe(2);
    expect(s.leader).toBe(2);
  });

  it("passes the lead on when the player who went out made the last play", () => {
    let s = rigged({
      hands: ["5c Ac", "Kc", "7c 3s"],
      trick: [{ player: 2, cards: "4c" }],
      passed: [false, false, false],
      current: 0,
    });
    s = pass(s, 0);
    s = play(s, 1, "Kc");
    // Player 0 passed, player 2 must still answer.
    expect(s.current).toBe(2);
    s = pass(s, 2);
    expect(s.trick).toEqual([]);
    expect(s.current).toBe(2);
  });
});

describe("going out and places", () => {
  it.each([3, 4, 5])("gives places and points for %i players", (count) => {
    const titles: Record<number, Place[]> = {
      3: ["president", "burger", "foet"],
      4: ["president", "vicepresident", "vicefoet", "foet"],
      5: ["president", "vicepresident", "burger", "vicefoet", "foet"],
    };
    expect(placesFor(count)).toEqual(titles[count]);
    const state = playRound(
      createGame({ seed: 11, playerNames: names(count) }),
    );
    expect(state.phase).toBe("round-over");
    const order = state.lastRound?.order ?? [];
    expect([...order].sort()).toEqual(
      Array.from({ length: count }, (_, i) => i),
    );
    order.forEach((seat, index) => {
      expect(state.lastRound?.points[seat]).toBe(count - 1 - index);
      expect(state.scores[seat]).toBe(count - 1 - index);
    });
    // The last player still holds cards, the others are out.
    const last = order.at(-1) as number;
    expect(state.players[last]?.hand.length).toBeGreaterThan(0);
    for (const seat of order.slice(0, -1)) {
      expect(state.players[seat]?.hand).toEqual([]);
    }
  });

  it("ends the round when only one player has cards left", () => {
    let s = rigged({ hands: ["5c", "Kc 3d", "7c 3s"], finished: [] });
    s = play(s, 0, "5c");
    expect(s.finished).toEqual([0]);
    s = play(s, 1, "Kc");
    s = pass(s, 2);
    s = play(s, 1, "3d");
    expect(s.phase).toBe("round-over");
    expect(s.lastRound).toEqual({ order: [0, 1, 2], points: [2, 1, 0] });
    expect(s.lastMove).toMatchObject({ player: 1, out: true });
  });

  it("ends the match after a round in which someone reaches the target", () => {
    let s = rigged({
      hands: ["5c", "Kc", "7c 3s"],
      scores: [8, 3, 9],
      scoreTarget: 10,
    });
    s = play(s, 0, "5c");
    s = play(s, 1, "Kc");
    expect(s.phase).toBe("match-over");
    expect(s.scores).toEqual([10, 4, 9]);
    expect(applyAction(s, 2, { type: "pass" })).toEqual({
      ok: false,
      error: "game-over",
    });
    expect(startNextRound(s)).toBe(s);
  });

  it("goes on to the next round below the target", () => {
    let s = rigged({ hands: ["5c", "Kc", "7c 3s"], scores: [0, 0, 0] });
    s = play(s, 0, "5c");
    s = play(s, 1, "Kc");
    expect(s.phase).toBe("round-over");
  });

  it("uses a default score target of 10", () => {
    expect(createGame({ seed: 1, playerNames: names(3) }).scoreTarget).toBe(10);
  });
});

describe("later rounds", () => {
  function secondRound(count: number, seed: number) {
    const first = playRound(createGame({ seed, playerNames: names(count) }));
    const order = first.lastRound?.order ?? [];
    return { first, order, next: startNextRound(first) };
  }

  it("lets the foet deal and start", () => {
    for (const count of [3, 4, 5]) {
      const { order, next } = secondRound(count, 21);
      const foet = order.at(-1);
      expect(next.round).toBe(2);
      expect(next.dealer).toBe(foet);
      expect(next.current).toBe(foet);
      expect(next.leader).toBe(foet);
      expect(next.places?.[foet as number]).toBe("foet");
      expect(next.places?.[order[0] as number]).toBe("president");
      expect(next.players.flatMap((p) => p.hand)).toHaveLength(52);
    }
  });

  it("swaps the foet's 2 best cards for the president's 2 worst", () => {
    for (let seed = 1; seed <= 15; seed++) {
      const { order, next } = secondRound(3, seed);
      const president = order[0] as number;
      const foet = order.at(-1) as number;
      expect(next.exchange).toHaveLength(2);
      const [up, down] = next.exchange;
      expect(up).toMatchObject({ from: foet, to: president });
      expect(down).toMatchObject({ from: president, to: foet });
      const strength = (id: string) => power((next.cards[id] as Card).rank);
      // The cards moved to the receivers.
      for (const id of up?.cardIds ?? []) {
        expect(next.players[president]?.hand).toContain(id);
      }
      for (const id of down?.cardIds ?? []) {
        expect(next.players[foet]?.hand).toContain(id);
      }
      // The foet kept nothing better than what was given; the president nothing worse.
      const foetKept = (next.players[foet]?.hand ?? []).filter(
        (id) => !down?.cardIds.includes(id),
      );
      const givenUp = Math.min(...(up?.cardIds ?? []).map(strength));
      expect(foetKept.every((id) => strength(id) <= givenUp)).toBe(true);
      const presidentKept = (next.players[president]?.hand ?? []).filter(
        (id) => !up?.cardIds.includes(id),
      );
      const givenDown = Math.max(...(down?.cardIds ?? []).map(strength));
      expect(presidentKept.every((id) => strength(id) >= givenDown)).toBe(true);
    }
  });

  it("also swaps one card between vicefoet and vicepresident with 4 or 5 players", () => {
    for (const count of [4, 5]) {
      const { order, next } = secondRound(count, 8);
      const vp = order[1] as number;
      const vf = order.at(-2) as number;
      expect(next.exchange).toHaveLength(4);
      expect(next.exchange[2]).toMatchObject({ from: vf, to: vp });
      expect(next.exchange[3]).toMatchObject({ from: vp, to: vf });
      expect(next.exchange[2]?.cardIds).toHaveLength(1);
      expect(next.exchange[3]?.cardIds).toHaveLength(1);
    }
  });

  it("counts 2s as the best cards in the exchange", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { order, next } = secondRound(3, seed);
      const foet = order.at(-1) as number;
      const up = next.exchange[0]?.cardIds ?? [];
      const foetHand = (next.players[foet]?.hand ?? []).concat(up);
      const twos = foetHand.filter((id) => next.cards[id]?.rank === 2);
      const given = up.filter((id) => next.cards[id]?.rank === 2);
      // Twos among the foet's original hand: those not received from the president.
      const received = next.exchange[1]?.cardIds ?? [];
      const own = twos.filter((id) => !received.includes(id));
      expect(given.length).toBe(Math.min(2, own.length));
    }
  });
});

describe("timeOut", () => {
  it("passes when following", () => {
    const s = rigged({
      hands: ["5c", "Kc 3d", "7c 3s"],
      trick: [{ player: 0, cards: "4c" }],
      current: 1,
    });
    const result = timeOut(s, 1);
    expect(result.ok && result.state.passed[1]).toBe(true);
    expect(result.ok && result.state.lastMove?.kind).toBe("timeout");
  });

  it("plays the lowest single card when leading", () => {
    const s = rigged({ hands: ["2c 9h 5d 5c", "Kc 3d", "7c 3s"] });
    const result = timeOut(s, 0);
    if (!result.ok) throw new Error(result.error);
    expect(result.state.lastMove).toMatchObject({
      kind: "timeout",
      cards: cards("5d"),
    });
    expect(handOf(result.state, 0)).toEqual(cards("2c 9h 5c"));
  });

  it("refuses a player whose turn it isn't", () => {
    const s = rigged({ hands: ["5c", "Kc", "7c"] });
    expect(timeOut(s, 1)).toEqual({ ok: false, error: "not-your-turn" });
  });
});

describe("viewFor", () => {
  it("hides the other hands and shows the trick", () => {
    let s = rigged({ hands: ["5c 9h", "Kc 3d", "7c 3s"] });
    s = play(s, 0, "5c");
    const view = viewFor(s, 1);
    expect(view.me).toBe(1);
    expect(view.players[1]?.hand.every((c) => c.face !== null)).toBe(true);
    expect(view.players[0]?.hand.every((c) => c.face === null)).toBe(true);
    expect(view.players[2]?.hand.every((c) => c.face === null)).toBe(true);
    expect(view.trick).toEqual([
      { player: 0, cards: [{ id: s.trick[0]?.cardIds[0], face: card5c() }] },
    ]);
    expect(view.options).toEqual({ kind: "follow", count: 1, power: 2 });
    expect(view.played[5]).toBe(1);
  });

  it("shows cleared cards face down", () => {
    let s = rigged({ hands: ["5c 9h", "Kc 3d", "7c 3s"] });
    s = play(s, 0, "5c");
    s = pass(s, 1);
    s = pass(s, 2);
    const view = viewFor(s, 0);
    expect(view.cleared).toHaveLength(1);
    expect(view.cleared[0]?.face).toBeNull();
    expect(view.played[5]).toBe(1);
  });

  it("shows exchanged cards only to the giver and the receiver", () => {
    const first = playRound(createGame({ seed: 4, playerNames: names(4) }));
    const next = startNextRound(first);
    const [up] = next.exchange;
    if (!up) throw new Error("no exchange");
    for (let me = 0; me < 4; me++) {
      const view = viewFor(next, me);
      const shown = view.exchange[0]?.cards.every((c) => c.face !== null);
      expect(shown).toBe(me === up.from || me === up.to);
    }
  });

  it("shows places, passes and finishing order", () => {
    let s = rigged({
      hands: ["5c", "Kc 3d", "7c 3s"],
      places: ["foet", "president", "burger"],
    });
    s = play(s, 0, "5c");
    s = pass(s, 1);
    const view = viewFor(s, 2);
    expect(view.players.map((p) => p.place)).toEqual([
      "foet",
      "president",
      "burger",
    ]);
    expect(view.players.map((p) => p.passed)).toEqual([false, true, false]);
    expect(view.players.map((p) => p.finishedAt)).toEqual([0, null, null]);
  });

  it("shows every hand once the round is over", () => {
    const done = playRound(createGame({ seed: 9, playerNames: names(3) }));
    const view = viewFor(done, 0);
    for (const p of view.players) {
      expect(p.hand.every((c) => c.face !== null)).toBe(true);
    }
    expect(view.options).toEqual({ kind: "wait" });
  });
});

function card5c(): Card {
  return cards("5c")[0] as Card;
}
