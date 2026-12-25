import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  fullDeck,
  placesFor,
  startNextRound,
  timeOut,
  turnOptions,
  viewFor,
} from "./game";
import { cardPower, legalPlays, power } from "./plays";
import { cards, handOf, idsOf, rigged } from "./test-helpers";
import {
  type Action,
  type Card,
  type GameState,
  isJoker,
  type Place,
} from "./types";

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

const hasRank = (c: Card | undefined, rank: number) =>
  c !== undefined && !isJoker(c) && c.rank === rank;

function rankCount(state: GameState, player: number, rank: number): number {
  return handOf(state, player).filter((c) => hasRank(c, rank)).length;
}

/** The president and the vicepresident give the first cards of their hand. */
function giveAll(state: GameState): GameState {
  let s = state;
  while (s.phase === "exchange") {
    const p = s.current;
    const options = turnOptions(s, p);
    if (options.kind !== "give") throw new Error("nothing to give");
    const cardIds = (s.players[p]?.hand ?? []).slice(0, options.count);
    s = act(s, p, { type: "give", cardIds });
  }
  return s;
}

/** Plays a round to the end with simple moves: the weakest play that is allowed. */
function playRound(state: GameState): GameState {
  let s = giveAll(state);
  let steps = 0;
  while (s.phase === "playing") {
    const p = s.current;
    const options = turnOptions(s, p);
    const hand = (s.players[p]?.hand ?? []).map((id) => ({
      id,
      card: s.cards[id] as Card,
    }));
    const [weakest] = legalPlays(
      hand,
      options.kind === "follow" ? options : null,
    );
    s = act(
      s,
      p,
      weakest ? { type: "play", cardIds: weakest.cardIds } : { type: "pass" },
    );
    if (++steps > 1000) throw new Error("round never ends");
  }
  return s;
}

describe("createGame", () => {
  it("plays with the 52 cards and two jokers", () => {
    expect(fullDeck()).toHaveLength(54);
    expect(fullDeck().filter(isJoker)).toHaveLength(2);
  });

  it.each([3, 4, 5])("deals all 54 cards once to %i players", (count) => {
    const state = createGame({ seed: 3, playerNames: names(count) });
    const all = state.players.flatMap((p) => p.hand);
    expect(all).toHaveLength(54);
    expect(new Set(all).size).toBe(54);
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
    for (const count of [4, 5]) {
      for (let seed = 1; seed <= 40; seed++) {
        const state = createGame({ seed, playerNames: names(count) });
        const even = Math.floor(54 / count);
        const extra = state.players.flatMap((p, i) =>
          p.hand.length > even ? [i] : [],
        );
        expect(extra).toHaveLength(54 % count);
        // Count the 2s before the leftovers: those were the last cards dealt to each.
        const twosBefore = state.players.map(
          (p) =>
            p.hand.slice(0, even).filter((id) => hasRank(state.cards[id], 2))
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

  it("needs a higher play of the same size, also with a wild 2", () => {
    const state = rigged({
      hands: ["Kc", "9c 9d 8h 2s 2h Jh *r", "Ac", "4c"],
      trick: [{ player: 0, cards: "9h 9s" }],
      current: 1,
    });
    const tryPlay = (text: string) =>
      applyAction(state, 1, {
        type: "play",
        cardIds: idsOf(state, 1, text),
      }).ok;
    expect(tryPlay("Jh 2s")).toBe(true);
    expect(tryPlay("*r")).toBe(true);
    expect(tryPlay("9c 9d")).toBe(false);
    expect(tryPlay("8h 2s")).toBe(false);
    expect(tryPlay("2h 2s")).toBe(false);
    expect(tryPlay("Jh")).toBe(false);
    expect(tryPlay("9c 9d 2s")).toBe(false);
  });

  it("clears the trick at once after a joker, and its player leads", () => {
    let s = rigged({
      hands: ["Ac Ad 4c", "*b 3d", "7c 3s", "8c 9c"],
      current: 0,
    });
    s = play(s, 0, "Ac Ad");
    s = play(s, 1, "*b");
    expect(s.trick).toEqual([]);
    expect(s.cleared).toHaveLength(3);
    expect(s.current).toBe(1);
    expect(s.leader).toBe(1);
    expect(s.lastMove).toEqual({
      player: 1,
      kind: "play",
      cards: cards("*b"),
      cleared: true,
      out: false,
    });
    expect(viewFor(s, 0).played[0]).toBe(1);
  });

  it("gives the lead to the next player when a joker was the last card", () => {
    let s = rigged({ hands: ["5c Ac", "*r", "7c 3s"] });
    s = play(s, 0, "5c");
    s = play(s, 1, "*r");
    expect(s.finished).toEqual([1]);
    expect(s.trick).toEqual([]);
    expect(s.current).toBe(2);
  });

  it("lets someone with only 2s left play them as aces", () => {
    let s = rigged({ hands: ["Kc 3h", "2c 2d", "Ad 3s"] });
    s = play(s, 0, "Kc");
    s = play(s, 1, "2c");
    expect(turnOptions(s, 2)).toEqual({
      kind: "follow",
      count: 1,
      power: power(1),
    });
    s = pass(s, 2);
    s = pass(s, 0);
    s = play(s, 1, "2d");
    expect(s.finished).toEqual([1]);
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
      3: ["president", "burger", "stront"],
      4: ["president", "vicepresident", "vicestront", "stront"],
      5: ["president", "vicepresident", "burger", "vicestront", "stront"],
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
  /** The second round as dealt, and once everyone gave their cards. */
  function secondRound(count: number, seed: number) {
    const first = playRound(createGame({ seed, playerNames: names(count) }));
    const order = first.lastRound?.order ?? [];
    const dealt = startNextRound(first);
    return { order, dealt, next: giveAll(dealt) };
  }

  it("lets the stront deal, and start after the exchange", () => {
    for (const count of [3, 4, 5]) {
      const { order, dealt, next } = secondRound(count, 21);
      const stront = order.at(-1);
      expect(dealt.round).toBe(2);
      expect(dealt.dealer).toBe(stront);
      expect(dealt.phase).toBe("exchange");
      expect(dealt.current).toBe(order[0]);
      expect(dealt.places?.[stront as number]).toBe("stront");
      expect(dealt.places?.[order[0] as number]).toBe("president");
      expect(next.phase).toBe("playing");
      expect(next.current).toBe(stront);
      expect(next.leader).toBe(stront);
      expect(next.players.flatMap((p) => p.hand)).toHaveLength(54);
      expect(new Set(Object.values(next.cards)).size).toBe(54);
    }
  });

  it("swaps the stront's 2 best cards for 2 the president chooses", () => {
    for (let seed = 1; seed <= 15; seed++) {
      const { order, dealt } = secondRound(3, seed);
      const president = order[0] as number;
      const stront = order.at(-1) as number;
      expect(turnOptions(dealt, president)).toEqual({
        kind: "give",
        count: 2,
        to: stront,
      });
      const cardIds = (dealt.players[president]?.hand ?? []).slice(3, 5);
      const chosen = cardIds.map((id) => dealt.cards[id] as Card);
      const best = handOf(dealt, stront)
        .map(cardPower)
        .sort((a, b) => b - a);

      const next = act(dealt, president, { type: "give", cardIds });
      const [up, down] = next.exchange;
      expect(next.exchange).toHaveLength(2);
      expect(up).toMatchObject({ from: stront, to: president });
      expect(down).toMatchObject({ from: president, to: stront });
      expect(down?.cards.map((c) => c.card)).toEqual(chosen);
      expect(up?.cards.map((c) => cardPower(c.card))).toEqual(best.slice(0, 2));
      for (const c of chosen) expect(handOf(next, stront)).toContain(c);
      for (const { card } of up?.cards ?? []) {
        expect(handOf(next, president)).toContain(card);
      }
      // Everyone holds as many cards as before.
      expect(next.players.map((p) => p.hand.length)).toEqual(
        dealt.players.map((p) => p.hand.length),
      );
    }
  });

  it("lets the vicepresident choose too with 4 or 5 players, before anything moves", () => {
    for (const count of [4, 5]) {
      const { order, dealt } = secondRound(count, 8);
      const [president, vp] = order as [number, number];
      const vf = order.at(-2) as number;
      const two = (dealt.players[president]?.hand ?? []).slice(0, 2);
      const half = act(dealt, president, { type: "give", cardIds: two });
      expect(half.phase).toBe("exchange");
      expect(half.cards).toEqual(dealt.cards);
      expect(half.current).toBe(vp);
      expect(turnOptions(half, vp)).toEqual({ kind: "give", count: 1, to: vf });

      const one = (half.players[vp]?.hand ?? []).slice(0, 1);
      const next = act(half, vp, { type: "give", cardIds: one });
      expect(next.phase).toBe("playing");
      expect(next.exchange).toHaveLength(4);
      expect(next.exchange[2]).toMatchObject({ from: vf, to: vp });
      expect(next.exchange[3]).toMatchObject({ from: vp, to: vf });
      expect(next.exchange[2]?.cards).toHaveLength(1);
      expect(next.exchange[3]?.cards).toHaveLength(1);
    }
  });

  it("refuses anything but the right number of own cards", () => {
    const { order, dealt } = secondRound(4, 8);
    const [president, vp] = order as [number, number];
    const own = dealt.players[president]?.hand ?? [];
    const others = dealt.players[vp]?.hand ?? [];
    const tried = (action: Action, player = president) => {
      const result = applyAction(dealt, player, action);
      return result.ok ? null : result.error;
    };
    const giving = (...cardIds: (string | undefined)[]): Action => ({
      type: "give",
      cardIds: cardIds as string[],
    });
    expect(tried(giving(own[0]))).toBe("illegal-move");
    expect(tried(giving(own[0], own[0]))).toBe("illegal-move");
    expect(tried(giving(own[0], own[1], own[2]))).toBe("illegal-move");
    expect(tried(giving(own[0], others[0]))).toBe("illegal-move");
    expect(tried({ type: "pass" })).toBe("illegal-move");
    expect(tried({ type: "play", cardIds: [own[0] as string] })).toBe(
      "illegal-move",
    );
    expect(tried(giving(others[0]), vp)).toBe("not-your-turn");
    // And nobody gives cards away in the middle of a round.
    const lead = rigged({ hands: ["5c 5d", "6c", "7c"] });
    expect(
      applyAction(lead, 0, { type: "give", cardIds: idsOf(lead, 0, "5c 5d") })
        .ok,
    ).toBe(false);
  });
});

describe("timeOut", () => {
  it("gives the worst cards for who has to choose", () => {
    const s: GameState = {
      ...rigged({
        hands: ["*r 4c 2d 3h Ks", "9c 9d", "Ac 5d 2h 5s"],
        places: ["president", "burger", "stront"],
        round: 2,
      }),
      phase: "exchange",
      leader: 2,
    };
    const result = timeOut(s, 0);
    if (!result.ok) throw new Error(result.error);
    expect(result.state.phase).toBe("playing");
    expect(result.state.current).toBe(2);
    expect(handOf(result.state, 0)).toEqual(cards("*r 2h 2d Ac Ks"));
    expect(handOf(result.state, 2)).toEqual(cards("3h 5d 4c 5s"));
  });

  it("leads a joker rather than a 2, which can't go alone", () => {
    const s = rigged({ hands: ["2c *b", "Kc 3d", "7c 3s"] });
    const result = timeOut(s, 0);
    expect(result.ok && result.state.lastMove?.cards).toEqual(cards("*b"));
  });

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
    const next = giveAll(startNextRound(first));
    const [up] = next.exchange;
    if (!up) throw new Error("no exchange");
    for (let me = 0; me < 4; me++) {
      const view = viewFor(next, me);
      const shown = view.exchange[0]?.cards.every((c) => c.face !== null);
      expect(shown).toBe(me === up.from || me === up.to);
    }
  });

  it("doesn't let the others recognise exchanged cards by their id", () => {
    const first = playRound(createGame({ seed: 4, playerNames: names(4) }));
    const dealt = startNextRound(first);
    const next = giveAll(dealt);
    const real = new Set(
      next.exchange.flatMap((e) => e.cards.map((c) => c.id)),
    );
    for (let me = 0; me < 4; me++) {
      for (const swap of viewFor(next, me).exchange) {
        for (const card of swap.cards) {
          expect(real.has(card.id)).toBe(me === swap.from);
        }
      }
    }
    // Every hand still has the ids it was dealt.
    expect(next.players.map((p) => p.hand)).toEqual(
      dealt.players.map((p) => p.hand),
    );
  });

  it("keeps what is given a secret until everyone has chosen", () => {
    const first = playRound(createGame({ seed: 4, playerNames: names(4) }));
    const dealt = startNextRound(first);
    const president = dealt.current;
    const cardIds = (dealt.players[president]?.hand ?? []).slice(0, 2);
    const half = act(dealt, president, { type: "give", cardIds });
    for (let me = 0; me < 4; me++) {
      const { exchange } = viewFor(half, me);
      if (me !== president) expect(exchange).toEqual([]);
      else expect(exchange[0]?.cards.map((c) => c.id)).toEqual(cardIds);
    }
  });

  it("shows places, passes and finishing order", () => {
    let s = rigged({
      hands: ["5c", "Kc 3d", "7c 3s"],
      places: ["stront", "president", "burger"],
    });
    s = play(s, 0, "5c");
    s = pass(s, 1);
    const view = viewFor(s, 2);
    expect(view.players.map((p) => p.place)).toEqual([
      "stront",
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
