import {
  applyAction,
  chooseAction,
  createGame,
  type GameEvent,
  type GameState,
  viewFor,
} from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { duration } from "../choreography";
import {
  type Actors,
  deal,
  dealOrder,
  flowsOf,
  gather,
  type KoehandelMoves,
  turn,
} from "./choreography";
import { koehandelLayout, koehandelShape, moneyOut, stakesOf } from "./layout";

const NAMES = ["Jij", "Lut", "Annie", "Janine"];
const shape = koehandelShape(false, 3);

interface Step {
  before: GameState;
  after: GameState;
}

/** A whole game played by the computer, one step at a time. */
function steps(seed: number, quick = false): Step[] {
  let state = createGame({ seed, playerNames: NAMES, quick });
  const all: Step[] = [];
  for (let i = 0; i < 4000 && state.phase === "playing"; i++) {
    const action = chooseAction(viewFor(state, state.current), {
      strength: "easy",
    });
    if (!action) throw new Error("The computer had no move");
    const result = applyAction(state, state.current, action);
    if (!result.ok) throw new Error(result.error);
    all.push({ before: state, after: result.state });
    state = result.state;
  }
  return all;
}

const game = [...steps(4), ...steps(6, true)];
const eventOf = (step: Step): GameEvent | undefined =>
  step.after.log.filter((e) => e.seq > (step.before.log.at(-1)?.seq ?? 0)).at(0)
    ?.event;

function find(test: (event: GameEvent, step: Step) => boolean): Step {
  const step = game.find((s) => {
    const event = eventOf(s);
    return event !== undefined && test(event, s);
  });
  if (!step) throw new Error("That never happened in this game");
  return step;
}

const movesOf = (step: Step, me: number, known?: Actors): KoehandelMoves =>
  turn(viewFor(step.before, me), viewFor(step.after, me), shape, known);

const amount = (state: GameState, player: number) =>
  state.players[player]?.money.length ?? 0;

describe("turn", () => {
  it("knows which card is which, for everyone, through a whole game", () => {
    for (let me = 0; me < NAMES.length; me++) {
      // What each card on the table really is, followed through the whole game.
      let known: Actors = new Map();
      for (const step of game) {
        if (step.before.turn === 1) known = new Map();
        const before = viewFor(step.before, me);
        const after = viewFor(step.after, me);
        const moves = turn(before, after, shape, known);
        const ids = moneyOut(after);
        const actors = ids.map((id) => moves.actors.get(id));
        expect(actors).not.toContain(undefined);
        // No two cards on the table are the same card.
        expect(new Set(actors).size).toBe(ids.length);
        // Nothing appears out of thin air: a new card comes out of the bank.
        const old = new Set(moneyOut(before).map((id) => known.get(id) ?? id));
        for (const id of ids) {
          if (!old.has(moves.actors.get(id) ?? "")) {
            expect(moves.initial.has(id), `${id} is new`).toBe(true);
          }
        }
        // Nor does it vanish: money never goes back to the bank.
        const now = new Set(actors);
        for (const actor of old) expect(now.has(actor)).toBe(true);
        known = moves.actors;
      }
    }
  });

  it("lets your own card fly to whoever you pay", () => {
    const step = find((e) => e.type === "sold");
    const event = eventOf(step);
    if (event?.type !== "sold") throw new Error("Not sold");
    const { buyer, seller } = event;
    const moves = movesOf(step, buyer);
    const paid = (step.before.players[buyer]?.money ?? []).filter(
      (id) => !step.after.players[buyer]?.money.includes(id),
    );
    const theirs = viewFor(step.after, buyer).players[seller]?.money ?? [];
    const arrived = theirs
      .map((c) => moves.actors.get(c.id))
      .filter((actor) => paid.includes(actor ?? ""));
    expect(arrived.sort()).toEqual([...paid].sort());
  });

  it("moves the money first and the animal after it", () => {
    const step = find((e) => e.type === "sold");
    const event = eventOf(step);
    if (event?.type !== "sold") throw new Error("Not sold");
    const me = (event.buyer + 1) % NAMES.length;
    const moves = movesOf(step, me);
    const count =
      amount(step.before, event.buyer) - amount(step.after, event.buyer);
    const seller = viewFor(step.after, me).players[event.seller]?.money ?? [];
    const money = seller.filter((c) => moves.delays.has(c.id));
    expect(money).toHaveLength(count);
    for (const id of step.before.auction?.cardIds ?? []) {
      for (const card of money) {
        expect(moves.delays.get(id)).toBeGreaterThan(
          moves.delays.get(card.id) ?? Infinity,
        );
      }
    }
  });

  it("follows cards that are swapped one for one, though no id changes", () => {
    const step = find(
      (e, s) =>
        e.type === "traded" &&
        e.offerCards === e.counterCards &&
        e.offerCards > 0 &&
        s.after.trade === null,
    );
    const event = eventOf(step);
    if (event?.type !== "traded") throw new Error("Not traded");
    const me = NAMES.findIndex((_, i) => i !== event.from && i !== event.to);
    const before = viewFor(step.before, me);
    const after = viewFor(step.after, me);
    const moves = movesOf(step, me);
    const offered = before.trade?.offer.map((c) => c.id) ?? [];
    const received = after.players[event.to]?.money.map((c) =>
      moves.actors.get(c.id),
    );
    for (const id of offered) expect(received).toContain(id);
    // The answer lies in the middle for a moment, before both change hands.
    expect(moves.paths.size).toBe(event.counterCards);
    for (const [path] of moves.paths.values()) {
      expect(path?.pose.position[0]).toBeGreaterThan(shape.middle.x);
      expect(path?.pose.rotation[1]).toBe(Math.PI);
    }
  });

  it("pays out for a donkey from the bank, after it has turned over", () => {
    const step = find((e) => e.type === "auction" && e.payout !== null);
    const event = eventOf(step);
    if (event?.type !== "auction") throw new Error("Not an auction");
    const moves = movesOf(step, 0);
    const donkeys = event.animals.filter((a) => a === "donkey").length;
    expect(moves.initial.size).toBe(NAMES.length * donkeys);
    for (const [id, pose] of moves.initial) {
      expect(pose.position[0]).toBeCloseTo(shape.bank.x);
      expect(moves.delays.get(id)).toBeGreaterThan(500);
    }
    const [turned] = step.after.auction?.cardIds ?? [];
    expect(moves.delays.get(turned ?? "")).toBe(0);
  });

  it("keeps the animals in the middle until a trade is decided", () => {
    const step = find(
      (e, s) =>
        e.type === "traded" && s.after.trade === null && e.counterCards > 0,
    );
    const before = viewFor(step.before, 0);
    if (!before.trade) throw new Error("Not a trade");
    const moves = movesOf(step, 0);
    const money = Math.max(
      ...moneyOut(viewFor(step.after, 0)).map(
        (id) => moves.delays.get(id) ?? 0,
      ),
    );
    for (const card of stakesOf(before, before.trade).flat()) {
      expect(moves.delays.get(card.id)).toBeGreaterThan(money);
    }
  });

  it("doesn't keep anyone waiting when nothing moves", () => {
    const step = find((e) => e.type === "bid");
    expect(duration(movesOf(step, 0))).toBe(0);
    const pass = find((e, s) => e.type === "pass" && s.after.auction !== null);
    expect(duration(movesOf(pass, 0))).toBe(0);
  });

  it("copes with a view that skips a few steps", () => {
    const first = viewFor(game[0]?.before as GameState, 0);
    const later = viewFor(game[60]?.after as GameState, 0);
    const moves = turn(first, later, shape);
    const actors = moneyOut(later).map((id) => moves.actors.get(id));
    expect(new Set(actors).size).toBe(actors.length);
    expect(actors).not.toContain(undefined);
  });
});

describe("flowsOf", () => {
  it("gives everyone a card for every donkey, starting left of the auctioneer", () => {
    const flows = flowsOf(
      { type: "auction", player: 2, animals: ["donkey", "cow"], payout: 50 },
      4,
    );
    expect(flows.map((f) => f.to)).toEqual([3, 0, 1, 2]);
    expect(flows.every((f) => f.from === "bank" && f.count === 1)).toBe(true);
  });
});

describe("deal", () => {
  it("deals the money card by card round the table, from the bank", () => {
    const view = viewFor(createGame({ seed: 1, playerNames: NAMES }), 0);
    const moves = deal(view, shape, false);
    const order = dealOrder(view);
    expect(order).toHaveLength(4 * 7);
    const owner = (id: string) =>
      view.players.findIndex((p) => p.money.some((c) => c.id === id));
    const firstRound = order.slice(0, 4).map(owner);
    expect(firstRound).toEqual(
      [0, 1, 2, 3].map((k) => (view.turnPlayer + k) % 4),
    );
    const delays = order.map((id) => moves.delays.get(id) ?? -1);
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    for (const id of order) {
      expect(moves.initial.get(id)?.position[0]).toBe(shape.bank.x);
    }
  });

  it("doesn't take longer when a game that is far along is picked up", () => {
    const late = viewFor(game.at(-1)?.after as GameState, 0);
    const moves = deal(late, shape, false);
    expect(dealOrder(late).length).toBeGreaterThan(60);
    expect(duration(moves)).toBeLessThan(4000);
    for (const id of koehandelLayout(late, shape).keys()) {
      expect(moves.initial.has(id)).toBe(true);
    }
  });
});

describe("gather", () => {
  it("brings everything back, whatever card on the table plays it", () => {
    const step = game.at(-20) as Step;
    const known = movesOf(step, 0).actors;
    const view = viewFor(step.after, 0);
    const moves = gather(view, known);
    expect(moves.actors).toBe(known);
    for (const id of moneyOut(view)) expect(moves.delays.has(id)).toBe(true);
  });
});
