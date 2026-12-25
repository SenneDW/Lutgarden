import type { Action, GameState, GameView, Step } from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { koehandel } from "./modules/koehandel";
import { TURN_SECONDS } from "./protocol";
import { type TableState, viewOf } from "./table";
import {
  ANN,
  currentOf,
  keyOf,
  PEOPLE,
  playUntil,
  startedFor,
  step,
  T0,
} from "./test-helpers";
import { DEAL_MS, PER_CARD_MS } from "./timing";

/** Koehandel at a table: many kinds of turns, a single long match and a lot to keep hidden. */

type Table = TableState<"koehandel">;
const TURN = TURN_SECONDS * 1000;

const started = (quick = false, seed = 7): Table =>
  startedFor("koehandel", PEOPLE.slice(0, 3), false, { quick }, seed);

function gameOf(s: Table): GameState {
  if (!s.game) throw new Error("no game");
  return s.game;
}

function viewFor(s: Table, chair: number): GameView {
  const view = viewOf(s, keyOf(s, chair), T0);
  if (view.gameId !== "koehandel" || !view.game) throw new Error("no view");
  return view.game;
}

/** A move by whoever has to act now. */
const act = (s: Table, action: Action, now = T0) =>
  step(s, { type: "action", key: keyOf(s, gameOf(s).current), action }, now);

/** The hourglass runs out for whoever has to act now. */
const tooLate = (s: Table) => step(s, { type: "wake" }, s.deadline ?? 0);

/** The first animal is under the hammer, and `bids` were made on it, one per bidder. */
function auction(bids: number[], quick = false): Table {
  let s = act(started(quick), { type: "auction" });
  for (const amount of bids) s = act(s, { type: "bid", amount });
  while (gameOf(s).step === "bid") s = act(s, { type: "pass" });
  return s;
}

/** Everyone keeps what they auction, until whoever's turn it is can offer a trade. */
function beforeTrade(): Table {
  let s = started();
  while (viewFor(s, gameOf(s).current).options.kind !== "wait") {
    const { options } = viewFor(s, gameOf(s).current);
    if (options.kind === "choose" && options.trades.length > 0) return s;
    s = act(
      s,
      options.kind === "choose" ? { type: "auction" } : { type: "pass" },
    );
  }
  throw new Error("no trade");
}

/** An offer of the first `count` cards in the challenger's hand: the bluff cards come first. */
function offer(count: number): Table {
  const s = beforeTrade();
  const view = viewFor(s, gameOf(s).current);
  if (view.options.kind !== "choose") throw new Error("not choosing");
  const [trade] = view.options.trades;
  if (!trade) throw new Error("no trade");
  const { animal, target } = trade;
  return act(s, { type: "trade", animal, target, cardIds: cards(s, count) });
}

const cards = (s: Table, count: number) =>
  viewFor(s, gameOf(s).current)
    .players[gameOf(s).current]?.money.slice(0, count)
    .map((c) => c.id) ?? [];

describe("too late at a Koehandel table", () => {
  it("auctions the top animal for who had to choose", () => {
    const s = started();
    const player = gameOf(s).current;
    expect(s.deadline).toBe(T0 + DEAL_MS + TURN);
    const next = tooLate(s);
    expect(gameOf(next).auction?.auctioneer).toBe(player);
    expect(gameOf(next).log.at(-1)).toMatchObject({
      late: true,
      event: { type: "auction", player },
    });
    expect(next.chairs[player]?.missed).toBe(1);
    // The next one has a full hourglass, once the animal lies on the table.
    expect(next.deadline).toBeGreaterThanOrEqual((s.deadline ?? 0) + TURN);
  });

  it("passes for a bidder", () => {
    const s = act(started(), { type: "auction" });
    const player = gameOf(s).current;
    const next = tooLate(s);
    expect(gameOf(next).auction?.passed[player]).toBe(true);
    expect(gameOf(next).log.at(-1)).toMatchObject({
      late: true,
      event: { type: "pass", player },
    });
    expect(gameOf(next).current).not.toBe(player);
  });

  it("sells for the auctioneer", () => {
    const s = auction([10, 20]);
    expect(gameOf(s).step).toBe("decide");
    const auctioneer = gameOf(s).current;
    const next = tooLate(s);
    expect(gameOf(next).step).toBe("pay");
    expect(gameOf(next).auction?.payment).toMatchObject({
      to: auctioneer,
      buyback: false,
    });
    expect(next.chairs[auctioneer]?.missed).toBe(1);
  });

  it("shows the money of a bidder who bluffed, and does the auction over", () => {
    const next = tooLate(auction([10, 500]));
    expect(gameOf(next)).toMatchObject({
      step: "bid",
      auction: { high: null },
    });
    expect(gameOf(next).log.at(-1)).toMatchObject({
      late: true,
      event: { type: "exposed", amount: 500 },
    });
  });

  it("pays as cheaply as it can for the buyer", () => {
    const s = act(auction([10, 20]), { type: "sell" });
    const buyer = gameOf(s).current;
    const next = tooLate(s);
    expect(gameOf(next).log.at(-1)).toMatchObject({
      late: true,
      event: { type: "sold", buyer, amount: 20, paid: 20 },
    });
    expect(gameOf(next)).toMatchObject({ step: "choose", auction: null });
    expect(gameOf(next).players[buyer]?.animals).toHaveLength(1);
  });

  it("accepts an offer", () => {
    const s = offer(2);
    expect(gameOf(s).step).toBe("respond");
    const { from, to, animal } = gameOf(s).trade ?? {};
    const next = tooLate(s);
    expect(gameOf(next).log.at(-1)).toMatchObject({
      late: true,
      event: { type: "accepted", from, to, animal },
    });
    expect(gameOf(next)).toMatchObject({ step: "choose", trade: null });
  });

  it("offers one card when the challenger has to offer again", () => {
    let s = offer(2);
    s = act(s, { type: "counter", cardIds: cards(s, 1) });
    expect(gameOf(s).step).toBe("reoffer");
    const challenger = gameOf(s).current;
    const next = tooLate(s);
    expect(gameOf(next).step).toBe("respond");
    expect(gameOf(next).trade).toMatchObject({ from: challenger, attempt: 2 });
    expect(gameOf(next).trade?.offer).toHaveLength(1);
    expect(gameOf(next).log.at(-1)).toMatchObject({
      late: true,
      event: { type: "offer", from: challenger },
    });
  });

  it("asks to replace someone who misses two turns, whatever kind they were", () => {
    let s = started();
    const away = (gameOf(s).current + 1) % 3;
    while (s.vote === null) {
      const { current } = gameOf(s);
      if (current === away) s = tooLate(s);
      else {
        const { kind } = viewFor(s, current).options;
        s = act(s, kind === "choose" ? { type: "auction" } : { type: "pass" });
      }
    }
    expect(s.vote).toEqual({ kind: "replace", about: away, yes: [] });
  });
});

describe("a Koehandel match", { timeout: 30_000 }, () => {
  it("goes straight from playing to the end, without rounds", () => {
    const phases = new Set<string>();
    const start = startedFor("koehandel", PEOPLE.slice(0, 1), true, {
      strength: "easy",
    });
    const { state } = playUntil({ state: start, now: T0 }, (s) => {
      phases.add(s.game?.phase ?? "");
      expect(s.nextRoundAt).toBeNull();
      return s.game?.phase === "match-over";
    });
    expect([...phases]).toEqual(["playing", "match-over"]);
    // Every quartet is complete, and lies with one player.
    const view = viewFor(state, 0);
    expect(view.players.flatMap((p) => p.quartets)).toHaveLength(10);
    // "Volgende ronde" does nothing here.
    const same = step(state, { type: "ready", key: ANN });
    expect(same.game).toBe(state.game);
  });

  it("stays a quick game when it is played again", () => {
    const start = startedFor("koehandel", PEOPLE.slice(0, 1), true, {
      quick: true,
      strength: "easy",
    });
    const { state, now } = playUntil(
      { state: start, now: T0 },
      (s) => s.game?.phase === "match-over",
    );
    const again = step(
      state,
      { type: "vote", key: ANN, kind: "rematch", yes: true },
      now,
    );
    expect(again.game).toMatchObject({ quick: true, phase: "playing" });
    expect(viewOf(again, ANN, now).quick).toBe(true);
    expect(again.game?.deck).toHaveLength(40);
    expect(again.game?.animals).not.toEqual(state.game?.animals);
  });

  it("lets grandmothers bid quickly, and think longer about a choice", () => {
    const think = (kind: Step) =>
      koehandel.thinkMs({ ...gameOf(started()), step: kind });
    expect(think("bid")).toBe(1100);
    for (const kind of ["choose", "decide", "respond", "reoffer"] as const) {
      expect(think(kind)).toBe(2000);
    }

    // At the table: no cards move with a bid, so only the thinking is left.
    let s = startedFor("koehandel", PEOPLE.slice(0, 1), true, { seats: 5 });
    let now = T0;
    ({ state: s, now } = playUntil({ state: s, now }, (t) => {
      return currentOf(t) === 0 && gameOf(t).step === "bid";
    }));
    const { options } = viewFor(s, 0);
    if (options.kind !== "bid") throw new Error("not bidding");
    s = act(s, { type: "bid", amount: options.min }, now);
    if (gameOf(s).step === "bid") expect(s.botAt).toBe(now + 1100);
    else expect(s.botAt).toBe(now + 2000);
  });

  it("waits for the cards of an offer before the next one answers", () => {
    const s = offer(3);
    expect(s.deadline).toBe(T0 + 3 * PER_CARD_MS + TURN);
  });
});

describe("what stays hidden at a Koehandel table", () => {
  it("never shows anyone else's money, offers or what a trade was worth", () => {
    const start = startedFor("koehandel", PEOPLE.slice(0, 3), true, {
      seats: 5,
      strength: "medium",
    });
    let trades = 0;
    playUntil({ state: start, now: T0 }, (s) => {
      const game = gameOf(s);
      if (game.phase !== "playing") return true;
      for (const chair of [0, 1, 2]) {
        const view = viewFor(s, chair);
        view.players.forEach((player, i) => {
          const values = player.money.map((c) => c.value);
          if (i === chair) {
            expect(values).toEqual(
              game.players[i]?.money.map((id) => game.money[id]),
            );
          } else {
            expect(values.every((v) => v === null)).toBe(true);
            // The backs can't be followed: their ids aren't those of the cards.
            for (const c of player.money) {
              expect(game.money[c.id]).toBeUndefined();
            }
          }
        });
        if (view.trade && view.trade.from !== chair) {
          for (const c of view.trade.offer) expect(c.value).toBeNull();
        }
        for (const { event } of view.log) {
          if (event.type !== "accepted" && event.type !== "traded") continue;
          trades++;
          const mine = event.from === chair || event.to === chair;
          const amounts =
            event.type === "accepted"
              ? [event.amount]
              : [event.offer, event.counter];
          expect(amounts.every((a) => (a === null) !== mine)).toBe(true);
        }
        // Nothing on the pile of animals says what comes next.
        expect(view.deck.every((id) => typeof id === "string")).toBe(true);
        expect(view).not.toHaveProperty("animals");
        expect(view).not.toHaveProperty("bank");
        expect(view).not.toHaveProperty("estimates");
      }
      return false;
    });
    expect(trades).toBeGreaterThan(0);
  });
});
