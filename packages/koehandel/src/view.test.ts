import { describe, expect, it } from "vitest";
import { createGame, viewFor } from "./game";
import { act, moneyIds, randomFrom, randomMove, rigged } from "./test-helpers";
import type { CardId, GameState, GameView, MoneyValue } from "./types";

/** Calls `check` for every state of random games with 3, 4 and 5 players. */
function everyState(
  games: number,
  check: (state: GameState, past: Past) => void,
): void {
  for (let seed = 1; seed <= games; seed++) {
    const random = randomFrom(seed * 31);
    let state = createGame({
      seed,
      playerNames: Array.from({ length: 3 + (seed % 3) }, (_, i) => `P${i}`),
      quick: seed % 4 === 0,
    });
    const past: Past = { traded: false };
    check(state, past);
    for (let i = 0; state.phase === "playing"; i++) {
      if (i > 5000) throw new Error(`No end, seed ${seed}`);
      state = act(state, state.current, randomMove(state, random));
      const event = state.log.at(-1)?.event;
      if (event?.type === "accepted") past.traded = true;
      if (event?.type === "traded") past.traded = true;
      check(state, past);
    }
  }
}

interface Past {
  /** Money changed hands out of sight in this game. */
  traded: boolean;
}

/** The money cards `me` may look at: the own hand, and an own offer on the table. */
function openMoney(state: GameState, me: number): Set<CardId> {
  const offer = state.trade?.from === me ? state.trade.offer : [];
  return new Set([...(state.players[me]?.money ?? []), ...offer]);
}

/** Every `{ id, value }` and `{ id, animal }` anywhere in a view. */
function cardsIn(view: GameView): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];
  const walk = (value: unknown) => {
    if (typeof value !== "object" || value === null) return;
    if ("id" in value) found.push(value as Record<string, unknown>);
    for (const inner of Object.values(value)) walk(inner);
  };
  walk(view);
  return found;
}

/**
 * The same game as far as `me` can know, but with everything hidden from them changed: other
 * hands, the bank, the animals still to come, what others believe, amounts of others' trades.
 */
function withOtherSecrets(state: GameState, me: number): GameState {
  const open = openMoney(state, me);
  const change = (value: MoneyValue): MoneyValue => (value === 500 ? 0 : 500);
  const deck = new Set(state.deck);
  const knows = (from: number, to: number) => from === me || to === me;
  return {
    ...state,
    money: Object.fromEntries(
      Object.entries(state.money).map(([id, value]) => [
        id,
        open.has(id) ? value : change(value),
      ]),
    ),
    animals: Object.fromEntries(
      Object.entries(state.animals).map(([id, animal]) => [
        id,
        deck.has(id) ? "horse" : animal,
      ]),
    ),
    players: state.players.map((p, i) =>
      i === me ? p : { ...p, money: [...p.money].reverse() },
    ),
    bank: [],
    estimates: state.estimates.map((row, watcher) =>
      watcher === me ? row : row.map(() => ({ amount: 12_340, sure: false })),
    ),
    log: state.log.map((entry) => {
      const { event } = entry;
      if (event.type === "offer" && event.from !== me) {
        return { ...entry, event: { ...event, amount: 12_340 } };
      }
      if (event.type === "accepted" && !knows(event.from, event.to)) {
        return { ...entry, event: { ...event, amount: 12_340 } };
      }
      if (event.type === "traded" && !knows(event.from, event.to)) {
        return {
          ...entry,
          event: { ...event, offer: 12_340, counter: 12_350 },
        };
      }
      return entry;
    }),
    rng: state.rng + 1,
  };
}

/** The fields of a view: a new one has to be added here, after a thought about secrets. */
const VIEW_FIELDS =
  "me players deck donkeys quick phase step current turnPlayer auction trade log turn options";

/** Enough to pass through every step of the rules many times, and still quick. */
const GAMES = 12;

// These go through thousands of views, so they compare by hand and collect what is wrong
// instead of calling `expect` for each of them.
describe("viewFor keeps secrets", () => {
  it("looks the same whatever is hidden", () => {
    everyState(GAMES, (state) => {
      if (state.phase !== "playing") return;
      for (let me = 0; me < state.players.length; me++) {
        const view = viewFor(state, me);
        const other = viewFor(withOtherSecrets(state, me), me);
        if (JSON.stringify(view) !== JSON.stringify(other)) {
          expect(other).toEqual(view);
        }
      }
    });
  });

  it("never names a money card or a face-down animal you can't see", () => {
    const leaks: string[] = [];
    everyState(GAMES, (state) => {
      if (state.phase !== "playing") return;
      for (let me = 0; me < state.players.length; me++) {
        const view = viewFor(state, me);
        const open = openMoney(state, me);
        // Money ids are m0, m1, ...; they may not turn up anywhere, not even in the log.
        for (const [quoted] of JSON.stringify(view).matchAll(/"m\d+"/g)) {
          if (!open.has(quoted.slice(1, -1))) leaks.push(`money ${quoted}`);
        }
        for (const card of cardsIn(view)) {
          const id = card.id as CardId;
          if ("value" in card) {
            const value = open.has(id) ? state.money[id] : null;
            if (card.value !== value) leaks.push(`${id} is ${card.value}`);
          } else if (state.deck.includes(id)) {
            leaks.push(`${id} in the deck is ${card.animal}`);
          }
        }
        const fields = Object.keys(view).join(" ");
        if (fields !== VIEW_FIELDS) leaks.push(`fields: ${fields}`);
      }
    });
    expect(leaks.slice(0, 10)).toEqual([]);
  });

  it("gives money that comes back another id", () => {
    const had = new Map<string, Set<CardId>>();
    let back = 0;
    let before: GameState | null = null;
    everyState(GAMES, (state) => {
      if (state.turn === 1 && state.log.length === 0) had.clear();
      state.players.forEach((p, i) => {
        const known = had.get(`${i}`) ?? new Set();
        had.set(`${i}`, known);
        const old = before?.players[i]?.money ?? [];
        for (const id of p.money) {
          if (known.has(id) && !old.includes(id)) back++;
          known.add(id);
        }
      });
      before = state;
    });
    expect(back).toBe(0);
  });

  it("only tells the amounts of a trade to the two who traded", () => {
    const wrong: unknown[] = [];
    let trades = 0;
    everyState(GAMES, (state) => {
      for (let me = 0; me < state.players.length; me++) {
        viewFor(state, me).log.forEach((entry, i) => {
          const truth = state.log[i];
          let expected = truth?.event;
          if (expected?.type === "offer") {
            if (expected.from !== me) expected = { ...expected, amount: null };
          } else if (
            expected?.type === "accepted" ||
            expected?.type === "traded"
          ) {
            trades++;
            if (expected.from !== me && expected.to !== me) {
              expected =
                expected.type === "accepted"
                  ? { ...expected, amount: null }
                  : { ...expected, offer: null, counter: null };
            }
          }
          if (
            JSON.stringify(entry) !==
            JSON.stringify({ ...truth, event: expected })
          ) {
            wrong.push({ me, entry, truth });
          }
        });
      }
    });
    expect(wrong.slice(0, 3)).toEqual([]);
    expect(trades).toBeGreaterThan(100);
  });

  it("only gives the player at turn something to do", () => {
    everyState(6, (state) => {
      state.players.forEach((_, me) => {
        const waits = viewFor(state, me).options.kind === "wait";
        expect(waits).toBe(state.phase !== "playing" || me !== state.current);
      });
    });
  });

  it("shows all the money once the game is over", () => {
    everyState(3, (state) => {
      if (state.phase === "playing") return;
      const view = viewFor(state, 0);
      view.players.forEach((p, i) => {
        expect(p.money.map((c) => c.value)).toEqual(
          state.players[i]?.money.map((id) => state.money[id]),
        );
      });
    });
  });
});

describe("what a view shows", () => {
  it("has your own cards with their values, and backs of the others'", () => {
    const state = rigged({
      players: [
        { animals: "cow pig", money: "10 500" },
        { animals: "cow", money: "0 50" },
        {},
      ],
      deck: "horse",
    });
    const view = viewFor(state, 1);
    expect(view.players[1]?.money.map((c) => c.value)).toEqual([0, 50]);
    expect(view.players[0]?.money).toEqual([
      { id: "p0-0", value: null },
      { id: "p0-1", value: null },
    ]);
    expect(view.players[0]?.animals.map((c) => c.animal)).toEqual([
      "cow",
      "pig",
    ]);
    expect(view.deck).toHaveLength(1);
  });

  it("has an offer face up only for the challenger", () => {
    let state = rigged({
      players: [
        { animals: "cow", money: "0 10 500" },
        { animals: "cow", money: "50" },
        {},
      ],
    });
    const cardIds = moneyIds(state, 0, "0 500");
    state = act(state, 0, { type: "trade", animal: "cow", target: 1, cardIds });
    expect(viewFor(state, 0).trade?.offer).toEqual([
      { id: cardIds[0], value: 0 },
      { id: cardIds[1], value: 500 },
    ]);
    for (const other of [1, 2]) {
      expect(viewFor(state, other).trade?.offer).toEqual([
        { id: "offer-0", value: null },
        { id: "offer-1", value: null },
      ]);
    }
  });

  it("counts only complete quartets in the score", () => {
    const state = rigged({
      players: [
        { animals: "pig pig pig pig dog dog dog dog horse horse horse" },
        { animals: "horse" },
        {},
      ],
    });
    const [first, second] = viewFor(state, 2).players;
    expect(first?.quartets).toEqual(["dog", "pig"]);
    expect(first?.score).toBe((160 + 650) * 2);
    expect(second?.score).toBe(0);
  });
});

describe("estimates over whole games", () => {
  /** All the money of a player, with an offer that is still on the table. */
  function truth(state: GameState, player: number): number {
    const offer = state.trade?.from === player ? state.trade.offer : [];
    return [...(state.players[player]?.money ?? []), ...offer].reduce(
      (sum, id) => sum + (state.money[id] ?? 0),
      0,
    );
  }

  it("are exact whenever they say so, and always before the first trade", () => {
    let unsure = 0;
    let exposed = 0;
    everyState(GAMES, (state, past) => {
      const event = state.log.at(-1)?.event;
      for (let me = 0; me < state.players.length; me++) {
        viewFor(state, me).players.forEach(({ estimate }, player) => {
          if (player === me) return;
          if (estimate.sure) expect(estimate.amount).toBe(truth(state, player));
          else unsure++;
          if (!past.traded) expect(estimate.sure).toBe(true);
          expect(estimate.amount).toBeGreaterThanOrEqual(0);
          if (event?.type === "exposed" && event.player === player) {
            expect(estimate).toEqual({ amount: event.total, sure: true });
            exposed++;
          }
        });
      }
    });
    expect(unsure).toBeGreaterThan(0);
    expect(exposed).toBeGreaterThan(0);
  });
});
