import { describe, expect, it } from "vitest";
import { type AnyAction, GAMES, type GameId, SEATS } from "./games";
import {
  type NewTable,
  parseClientMessage,
  parseNewTable,
  TURN_SECONDS,
} from "./protocol";
import { nextWake, type TableState, viewOf } from "./table";
import {
  ANN,
  BEN,
  CAS,
  choiceOf,
  currentOf,
  DAN,
  EVA,
  errorOf,
  keyOf,
  matchIsOver,
  PEOPLE,
  type Person,
  playUntil,
  startedFor,
  step,
  T0,
  tableFor,
} from "./test-helpers";

/** What a table does for every game, whichever is played. */

/** Whole matches take a while when the computer has more to do than running these tests. */
const LONG = 30_000;

const TWO = PEOPLE.slice(0, 2);
const OTHERS = ["presidenten", "koehandel", "wippen"] as const;
/** The games for three to five players. */
const FROM_THREE = ["presidenten", "koehandel"] as const;
const most = (game: GameId) => Math.max(...SEATS[game]);

const settings = (game: GameId, change: Partial<NewTable> = {}): NewTable => ({
  game,
  seats: 4,
  level: "standard",
  strength: "medium",
  quick: false,
  ...change,
});

describe.each(GAMES)("a match of %s", { timeout: LONG }, (game) => {
  it("goes from the first card to the last, with people and grandmothers", () => {
    for (const seats of SEATS[game]) {
      const people = PEOPLE.slice(0, seats - 1);
      const start = startedFor(
        game,
        people,
        true,
        { seats, strength: "easy" },
        seats,
      );
      expect(start.game?.players).toHaveLength(seats);
      const { state } = playUntil({ state: start, now: T0 }, matchIsOver);
      expect(state.phase).toBe("playing");
      expect(state.deadline).toBeNull();
      expect(state.botAt).toBeNull();
      expect(state.nextRoundAt).toBeNull();
      // Everyone kept their chair, and sees the end of their own game.
      people.forEach(([key], chair) => {
        const view = viewOf(state, key, T0);
        expect(view).toMatchObject({ gameId: game, me: chair });
        expect(view.game).toMatchObject({ me: chair, phase: "match-over" });
      });
    }
  });

  it("can be played again, or changed in the waiting room", () => {
    const start = startedFor(game, TWO, true, { strength: "easy" });
    const { state: over, now } = playUntil(
      { state: start, now: T0 },
      matchIsOver,
    );

    const yes = (key: string) =>
      ({ type: "vote", key, kind: "rematch", yes: true }) as const;
    const again = step(step(over, yes(ANN), now), yes(BEN), now);
    expect(again.vote).toBeNull();
    expect(again.gameId).toBe(game);
    expect(again.game?.turn).toBe(1);
    expect(again.game?.phase).not.toBe("match-over");
    expect(again.game?.players.map((p) => p.name)).toEqual(
      over.chairs.map((c) => c.name),
    );
    // Dealt anew, not the same match again.
    expect(again.game?.rng).not.toBe(start.game?.rng);
    expect(nextWake(again)).toBeGreaterThan(now);

    const waiting = step(over, { type: "reopen", key: ANN }, now);
    expect(waiting).toMatchObject({
      phase: "waiting",
      gameId: game,
      game: null,
    });
    const next = OTHERS.find((g) => g !== game) ?? game;
    const changed = step(waiting, {
      type: "settings",
      key: ANN,
      settings: settings(next),
    });
    expect(viewOf(changed, BEN, now)).toMatchObject({
      gameId: next,
      me: 1,
      game: null,
    });
  });

  it("lets a grandmother play for whoever is away, and gives the chair back", () => {
    let s = startedFor(game, PEOPLE.slice(0, 3), false);
    let now = T0;
    // Cas is the one who doesn't respond.
    while (s.vote === null) {
      const chair = currentOf(s);
      if (chair === null) throw new Error("the round is over");
      if (chair === 2) {
        now = s.deadline ?? now;
        s = step(s, { type: "wake" }, now);
      } else {
        const key = keyOf(s, chair);
        const action = choiceOf(s, chair);
        s = step(s, { type: "action", key, action }, now);
      }
    }
    expect(s.vote).toEqual({ kind: "replace", about: 2, yes: [] });
    const yes = (key: string) =>
      ({ type: "vote", key, kind: "replace", yes: true }) as const;
    s = step(step(s, yes(ANN), now), yes(BEN), now);
    expect(s.chairs[2]).toMatchObject({ kind: "grandmother", name: "Cas" });
    // Whoever lost the chair no longer sees the cards.
    expect(viewOf(s, CAS, now)).toMatchObject({ me: null, game: null });

    ({ state: s, now } = playUntil({ state: s, now }, (t) => {
      return currentOf(t) === 2;
    }));
    expect(s.deadline).toBeNull();
    expect(s.botAt).toBeGreaterThan(now);
    s = step(s, { type: "hello", key: CAS, name: "Cas" }, now);
    expect(s.chairs[2]).toMatchObject({ kind: "person", connected: true });
    expect(s.botAt).toBeNull();
    expect(s.deadline).toBe(now + TURN_SECONDS * 1000);
    expect(viewOf(s, CAS, now).game?.me).toBe(2);
  });

  it("gives the chair of someone who leaves to a grandmother", () => {
    let s = startedFor(game, PEOPLE.slice(0, 3), false);
    const chair = currentOf(s) ?? 0;
    s = step(s, { type: "leave", key: keyOf(s, chair) });
    expect(s.chairs[chair]).toMatchObject({ kind: "grandmother", key: null });
    expect(s.deadline).toBeNull();
    const { state } = playUntil(
      { state: s, now: T0 },
      (t) => currentOf(t) !== chair,
    );
    expect(state.phase).toBe("playing");
  });

  it("pauses for everyone, and goes on where it was", () => {
    let s = startedFor(game, PEOPLE.slice(0, 3), false);
    const deadline = s.deadline ?? 0;
    const chair = currentOf(s) ?? 0;
    const all = (kind: "pause" | "resume", now: number) => {
      for (const key of [ANN, BEN, CAS]) {
        s = step(s, { type: "vote", key, kind, yes: true }, now);
      }
    };
    all("pause", T0 + 1000);
    expect(s.phase).toBe("paused");
    const action = choiceOf(s, chair);
    const move = { type: "action", key: keyOf(s, chair), action } as const;
    expect(errorOf(s, move)).toBe("paused");
    all("resume", T0 + 61_000);
    expect(s.deadline).toBe(deadline + 60_000);
    expect(step(s, move, T0 + 61_000).game?.turn).toBe(2);
  });

  it("refuses a move of another game, whoever's turn it is", () => {
    const s = startedFor(game, PEOPLE.slice(0, 3), false);
    const chair = currentOf(s) ?? 0;
    const foreign: AnyAction[] =
      game === "koehandel"
        ? [
            { type: "play", cardIds: ["c1"] },
            { type: "jump", cardId: "c1" },
          ]
        : [
            { type: "auction" },
            { type: "bid", amount: 10 },
            { type: "sell" },
            { type: "accept" },
            { type: "counter", cardIds: ["c1"] },
          ];
    for (const action of foreign) {
      for (const key of [keyOf(s, chair), keyOf(s, (chair + 1) % 3)]) {
        expect(errorOf(s, { type: "action", key, action })).toBe(
          "illegal-move",
        );
      }
    }
  });
});

// In Lutgarde whoever is too late takes a card, so a round without players never ends.
describe.each(OTHERS)("%s without anyone playing", (game) => {
  it("still goes on to the end", () => {
    let s = startedFor(game, PEOPLE.slice(0, 3), false, {}, 3);
    let now = T0;
    for (let i = 0; i < 5000 && !matchIsOver(s); i++) {
      now = nextWake(s) ?? now;
      // An idle table closes after six hours; here it is kept open to see the end.
      s = step({ ...s, activeAt: now }, { type: "wake" }, now);
      expect(s.phase).toBe("playing");
    }
    expect(matchIsOver(s)).toBe(true);
  });
});

describe("chairs", () => {
  const start = (state: TableState, fill: boolean) =>
    ({
      type: "start",
      key: keyOf(state, state.host ?? 0),
      fill,
      seed: 1,
    }) as const;

  it("needs as many people as the game does, unless grandmothers fill in", () => {
    for (const game of FROM_THREE) {
      const s = tableFor(game, TWO);
      expect(errorOf(s, start(s, false))).toBe("too-few");
      expect(step(s, start(s, true)).chairs).toHaveLength(4);
      const three = tableFor(game, PEOPLE.slice(0, 3), { seats: 5 });
      expect(step(three, start(three, false)).seats).toBe(3);
    }
    for (const game of ["lutgarde", "wippen"] as const) {
      const two = tableFor(game, TWO);
      expect(step(two, start(two, false)).seats).toBe(2);
      const alone = tableFor(game, PEOPLE.slice(0, 1));
      expect(errorOf(alone, start(alone, false))).toBe("too-few");
    }
  });

  it("seats five people, and no sixth", () => {
    for (const game of FROM_THREE) {
      const s = tableFor(game, PEOPLE, { seats: 5 });
      expect(s.chairs.every((c) => c.kind === "person")).toBe(true);
      const late = { type: "hello", key: `${EVA}x`, name: "Fien" } as const;
      expect(errorOf(s, late)).toBe("full");
      expect(step(s, start(s, false)).game?.players).toHaveLength(5);
    }
  });

  it("has a grandmother with a name of her own for four empty chairs", () => {
    const names = (...people: Person[]) => {
      const s = tableFor("koehandel", people, { seats: 5 });
      return step(s, start(s, true)).chairs.map((c) => c.name);
    };
    expect(names([ANN, "Ann"])).toEqual([
      "Ann",
      "Lut",
      "Annie",
      "Lilianne",
      "Janine",
    ]);
    expect(names([ANN, "annie"])).toEqual([
      "annie",
      "Lut",
      "Lilianne",
      "Janine",
      "Oma",
    ]);
    expect(names([ANN, "Lut"], [BEN, "Oma"])).toEqual([
      "Lut",
      "Oma",
      "Annie",
      "Lilianne",
      "Janine",
    ]);
  });
});

describe("another game in the waiting room", () => {
  const change = (s: TableState, game: GameId, seats: number, quick = false) =>
    ({
      type: "settings",
      key: keyOf(s, s.host ?? 0),
      settings: settings(game, { seats, quick }),
    }) as const;

  it("plays the game the host chose last", () => {
    let s: TableState = tableFor("lutgarde", TWO);
    s = step(s, change(s, "koehandel", 5, true));
    expect(viewOf(s, BEN, T0)).toMatchObject({
      gameId: "koehandel",
      seats: 5,
      quick: true,
    });
    s = step(s, { type: "start", key: ANN, fill: true, seed: 1 });
    expect(s.game).toMatchObject({ quick: true, step: "choose" });
    expect(s.game?.players).toHaveLength(5);
  });

  it("moves the chairs to the nearest number the game has", () => {
    const two = tableFor("lutgarde", TWO, { seats: 2 });
    expect(step(two, change(two, "presidenten", 2)).chairs).toHaveLength(3);

    const five = tableFor("koehandel", PEOPLE.slice(0, 4), { seats: 5 });
    const lutgarde = step(five, change(five, "lutgarde", 5));
    expect(lutgarde.seats).toBe(4);
    expect(lutgarde.chairs.every((c) => c.kind === "person")).toBe(true);
    // Everyone keeps a chair, also when fewer were asked for.
    expect(step(five, change(five, "lutgarde", 2)).seats).toBe(4);
  });

  it("refuses a game that doesn't have a chair for everyone", () => {
    const s = tableFor("koehandel", PEOPLE, { seats: 5 });
    expect(errorOf(s, change(s, "lutgarde", 4))).toBe("seats-taken");
    expect(step(s, change(s, "presidenten", 5)).gameId).toBe("presidenten");
    expect(errorOf(s, change(s, "koehandel", 4))).toBe("seats-taken");
  });
});

describe("what a player sees of a game", () => {
  it("shows nobody else's cards in the games with playing cards", () => {
    for (const game of ["lutgarde", "presidenten", "wippen"] as const) {
      const start = startedFor(game, PEOPLE.slice(0, 3), true);
      playUntil({ state: start, now: T0 }, (s) => {
        for (const [chair, [key]] of PEOPLE.slice(0, 3).entries()) {
          const view = viewOf(s, key, T0);
          if (view.gameId === "koehandel" || !view.game) throw new Error("no");
          for (const [i, player] of view.game.players.entries()) {
            const faces = player.hand.map((c) => c.face !== null);
            expect(faces).toEqual(player.hand.map(() => i === chair));
          }
        }
        return (s.game?.turn ?? 0) > 20 || currentOf(s) === null;
      });
    }
  });

  it("never sends keys, the random state or the game to someone without a chair", () => {
    for (const game of GAMES) {
      const s = startedFor(game, PEOPLE.slice(0, 3), true, {
        seats: most(game),
      });
      for (const key of [ANN, BEN, CAS]) {
        const text = JSON.stringify(viewOf(s, key, T0));
        for (const secret of [ANN, BEN, CAS])
          expect(text).not.toContain(secret);
        expect(text).not.toContain('"rng"');
        expect(text).not.toContain(`${s.game?.rng}`);
      }
      expect(viewOf(s, DAN, T0)).toMatchObject({ me: null, game: null });
      expect(viewOf(s, null, T0)).toMatchObject({ me: null, game: null });
    }
  });
});

describe("messages of every game", () => {
  const parse = (action: unknown) => {
    const message = parseClientMessage(
      JSON.stringify({ type: "action", action }),
    );
    return message?.type === "action" ? message.action : null;
  };

  it("reads well-formed moves and drops what doesn't belong in them", () => {
    const moves: AnyAction[] = [
      { type: "play", cardIds: ["c1", "c2"] },
      { type: "jump", cardId: "c4" },
      { type: "pass" },
      { type: "give", cardIds: ["c1", "c2"] },
      { type: "auction" },
      { type: "bid", amount: 120 },
      { type: "sell" },
      { type: "buy" },
      { type: "pay", cardIds: ["m1"] },
      { type: "trade", animal: "cow", target: 4, cardIds: ["m1", "m2"] },
      { type: "accept" },
      { type: "counter", cardIds: [] },
      { type: "reoffer", cardIds: ["m3"] },
    ];
    for (const move of moves) {
      expect(parse(move)).toEqual(move);
      expect(parse({ ...move, late: true, player: 2 })).toEqual(move);
    }
  });

  it("refuses moves with the wrong shape", () => {
    const many = Array.from({ length: 60 }, (_, i) => `m${i}`);
    const bad: unknown[] = [
      null,
      "pass",
      [],
      ["pass"],
      {},
      { type: "timeout" },
      { type: "constructor" },
      { type: ["pass"] },
      { type: "play" },
      { type: "play", cardIds: [] },
      { type: "play", cardIds: "c1" },
      { type: "play", cardIds: { length: 1, 0: "c1" } },
      { type: "play", cardIds: ["c1", 2] },
      { type: "play", cardIds: [["c1"]] },
      { type: "play", cardIds: many },
      { type: "give" },
      { type: "give", cardIds: [] },
      { type: "give", cardIds: ["c1", "c2", "c3"] },
      { type: "jump" },
      { type: "jump", cardId: "" },
      { type: "jump", cardId: "c".repeat(17) },
      { type: "bid" },
      { type: "bid", amount: "10" },
      { type: "bid", amount: 10.5 },
      { type: "bid", amount: 0 },
      { type: "bid", amount: -10 },
      { type: "bid", amount: 1e9 },
      { type: "bid", amount: null },
      { type: "bid", amount: { valueOf: 10 } },
      { type: "pay" },
      { type: "pay", cardIds: many },
      { type: "counter", cardIds: [null] },
      { type: "trade", animal: "cow", target: 1 },
      { type: "trade", animal: "cow", target: -1, cardIds: ["m1"] },
      { type: "trade", animal: "cow", target: 1.5, cardIds: ["m1"] },
      { type: "trade", animal: "cow", target: 5, cardIds: ["m1"] },
      { type: "trade", animal: "cow", target: "1", cardIds: ["m1"] },
      { type: "trade", animal: "unicorn", target: 1, cardIds: ["m1"] },
      { type: "trade", animal: "__proto__", target: 1, cardIds: ["m1"] },
      { type: "trade", animal: ["cow"], target: 1, cardIds: ["m1"] },
    ];
    for (const action of bad) {
      expect([action, parse(action)]).toEqual([action, null]);
    }
    // JSON has no word for these, but a very big number reads as Infinity.
    expect(
      parseClientMessage(
        '{"type":"action","action":{"type":"bid","amount":1e999}}',
      ),
    ).toBeNull();
  });

  it("never throws, whatever well-formed move arrives at whatever moment", () => {
    const ids = ["m0", "m1", "m1", "c0", "c5", "a0", "__proto__", "toString"];
    const moves: AnyAction[] = [
      { type: "play", cardIds: ids },
      { type: "play", cardIds: ["__proto__"] },
      { type: "give", cardIds: ["__proto__", "c0"] },
      { type: "jump", cardId: "constructor" },
      { type: "pass" },
      { type: "take", cardId: "c0", potIds: ids },
      { type: "take", cardId: "__proto__", potIds: ["constructor"] },
      { type: "build", cardId: "c5", potIds: ["toString"], value: 7 },
      { type: "lay", cardId: "__proto__" },
      { type: "auction" },
      { type: "bid", amount: 4700 },
      { type: "bid", amount: 7 },
      { type: "sell" },
      { type: "buy" },
      { type: "accept" },
      { type: "trade", animal: "horse", target: 0, cardIds: ids },
      { type: "trade", animal: "rooster", target: 4, cardIds: [] },
      ...(["pay", "counter", "reoffer"] as const).flatMap((type) => [
        { type, cardIds: ids },
        { type, cardIds: [] },
      ]),
    ];
    for (const game of GAMES) {
      for (const level of ["standard", "hard"] as const) {
        let s = startedFor(game, PEOPLE.slice(0, 3), false, { level });
        for (let i = 0; i < 150 && currentOf(s) !== null; i++) {
          // Refused or not doesn't matter here: an exception would end the test.
          for (const key of [ANN, BEN, CAS]) {
            for (const action of moves) {
              errorOf(s, { type: "action", key, action });
            }
          }
          const chair = currentOf(s) ?? 0;
          const action = choiceOf(s, chair);
          s = step(s, { type: "action", key: keyOf(s, chair), action });
        }
      }
    }
  });

  it("checks the number of chairs of a new table against its game", () => {
    const parsed = (game: unknown, seats: unknown) =>
      parseNewTable({ game, seats, level: "standard" });
    expect(parsed("koehandel", 5)).toMatchObject({
      game: "koehandel",
      seats: 5,
      quick: false,
    });
    expect(parsed("lutgarde", 5)).toBeNull();
    expect(parsed("presidenten", 2)).toBeNull();
    expect(parsed("wippen", 2)).toMatchObject({ game: "wippen", seats: 2 });
    expect(parsed("wippen", 5)).toBeNull();
    expect(parsed("koehandel", "3")).toBeNull();
    expect(parsed("poker", 3)).toBeNull();
    expect(parsed("toString", 3)).toBeNull();
    expect(parsed(null, 3)).toBeNull();
    expect(
      parseNewTable({ game: "koehandel", seats: 3, level: "hard", quick: 1 }),
    ).toBeNull();
  });

  it("lets settings through whose chairs belong to the game before", () => {
    const parsed = (seats: unknown) =>
      parseClientMessage(
        JSON.stringify({
          type: "settings",
          settings: { ...settings("koehandel"), seats },
        }),
      );
    expect(parsed(2)).toMatchObject({ settings: { seats: 2 } });
    for (const seats of [0, 1, 6, 3.5, "3", null, [3]]) {
      expect(parsed(seats)).toBeNull();
    }
  });
});
