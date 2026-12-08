import {
  type Action,
  applyAction,
  chooseAction,
  type Strength,
  viewFor,
} from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import {
  cleanCode,
  cleanName,
  makeCode,
  NEXT_ROUND_SECONDS,
  parseClientMessage,
  parseNewTable,
  TURN_SECONDS,
} from "./protocol";
import {
  BOT_MS,
  DEAL_MS,
  IDLE_CLOSE_MS,
  newTable,
  nextWake,
  reduce,
  type TableEvent,
  type TableState,
  viewOf,
} from "./table";

const ANN = "ann-key-0123456789abcdef";
const BEN = "ben-key-0123456789abcdef";
const CAS = "cas-key-0123456789abcdef";
const T0 = 1_000_000;
const TURN = TURN_SECONDS * 1000;

function step(state: TableState, event: TableEvent, now = T0): TableState {
  const result = reduce(state, event, now);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

function errorOf(state: TableState, event: TableEvent, now = T0) {
  const result = reduce(state, event, now);
  return result.ok ? null : result.error;
}

/** A table of `seats` with these people sitting down, in order. */
function table(
  people: [string, string][],
  seats = 4,
  strength: Strength = "hard",
): TableState {
  let s = newTable("BCDFG", { seats, level: "standard", strength }, T0);
  for (const [key, name] of people) s = step(s, { type: "hello", key, name });
  return s;
}

function started(
  people: [string, string][],
  fill = false,
  strength: Strength = "hard",
): TableState {
  const s = table(people, 4, strength);
  return step(s, { type: "start", key: people[0]?.[0] ?? "", fill, seed: 7 });
}

/** A move the engine allows for whoever's turn it is. */
function legal(state: TableState): Action {
  const game = state.game;
  if (!game) throw new Error("no game");
  const action = chooseAction(viewFor(game, game.current));
  if (!action) throw new Error("no move");
  return action;
}

const keyOf = (state: TableState, chair: number) =>
  state.chairs[chair]?.key ?? "";

describe("sitting down", () => {
  it("seats people in order and makes the first one host", () => {
    const s = table([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    expect(s.chairs.map((c) => c.kind)).toEqual([
      "person",
      "person",
      "empty",
      "empty",
    ]);
    expect(s.host).toBe(0);
    expect(viewOf(s, BEN, T0).me).toBe(1);
  });

  it("refuses a full table and one that has started", () => {
    const full = table(
      [
        [ANN, "Ann"],
        [BEN, "Ben"],
      ],
      2,
    );
    expect(errorOf(full, { type: "hello", key: CAS, name: "Cas" })).toBe(
      "full",
    );
    const playing = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    expect(errorOf(playing, { type: "hello", key: CAS, name: "Cas" })).toBe(
      "started",
    );
  });

  it("checks names, and numbers a name that is taken", () => {
    const s = table([[ANN, "Ann"]]);
    expect(errorOf(s, { type: "hello", key: BEN, name: " x " })).toBe(
      "bad-name",
    );
    const two = step(s, { type: "hello", key: BEN, name: "ann" });
    expect(two.chairs[1]?.name).toBe("ann 2");
  });

  it("takes a returning person back in their own chair", () => {
    let s = table([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    s = step(s, { type: "disconnect", key: BEN });
    expect(s.chairs[1]?.connected).toBe(false);
    s = step(s, { type: "hello", key: BEN, name: "Ben" });
    expect(s.chairs[1]).toMatchObject({ kind: "person", connected: true });
  });
});

describe("starting", () => {
  it("lets only the host start", () => {
    const s = table([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    expect(errorOf(s, { type: "start", key: BEN, fill: false, seed: 1 })).toBe(
      "not-host",
    );
  });

  it("fills the empty chairs with grandmothers", () => {
    const s = started([[ANN, "Ann"]], true);
    expect(s.chairs.map((c) => c.name)).toEqual([
      "Ann",
      "Lut",
      "Annie",
      "Lilianne",
    ]);
    expect(s.game?.players.map((p) => p.name)).toEqual([
      "Ann",
      "Lut",
      "Annie",
      "Lilianne",
    ]);
  });

  it("plays with who is there, but not alone", () => {
    const s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    expect(s.seats).toBe(2);
    expect(s.game?.players).toHaveLength(2);
    const alone = table([[ANN, "Ann"]]);
    expect(
      errorOf(alone, { type: "start", key: ANN, fill: false, seed: 1 }),
    ).toBe("too-few");
  });

  it("starts the hourglass for a person once the cards are dealt", () => {
    const s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    expect(s.game?.current).toBe(0);
    expect(s.deadline).toBe(T0 + DEAL_MS + TURN);
    expect(s.botAt).toBeNull();
    expect(nextWake(s)).toBe(s.deadline);
  });
});

describe("playing", () => {
  it("passes a person's move through the engine", () => {
    const s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    const after = step(s, { type: "action", key: ANN, action: legal(s) });
    expect(after.game?.turn).toBe((s.game?.turn ?? 0) + 1);
    expect(
      errorOf(after, { type: "action", key: ANN, action: { type: "pass" } }),
    ).toBe("not-your-turn");
  });

  it("lets a grandmother move when her thinking time is up", () => {
    let s = started([[ANN, "Ann"]], true);
    s = step(s, { type: "action", key: ANN, action: legal(s) });
    const botAt = s.botAt;
    expect(botAt).not.toBeNull();
    s = step(s, { type: "wake" }, botAt ?? 0);
    expect(s.game?.current).not.toBe(1);
  });

  it("lets the grandmothers play at the level the table was opened with", () => {
    for (const strength of ["easy", "master"] as const) {
      let s = started([[ANN, "Ann"]], true, strength);
      s = step(s, { type: "action", key: ANN, action: legal(s) });
      const game = s.game;
      if (!game) throw new Error("no game");
      const action = chooseAction(viewFor(game, 1), { strength });
      if (!action) throw new Error("no move");
      const expected = applyAction(game, 1, action);
      s = step(s, { type: "wake" }, s.botAt ?? 0);
      expect(expected.ok && expected.state).toEqual(s.game);
      expect(viewOf(s, ANN, T0).strength).toBe(strength);
    }
  });

  it("lets a table stored before the levels play on at Moeilijk", () => {
    const { strength: _, ...stored } = started([[ANN, "Ann"]], true, "easy");
    expect(viewOf(stored, ANN, T0).strength).toBe("hard");
  });

  it("makes a grandmother wait for the cards of the move before", () => {
    let s = started([[ANN, "Ann"]], true);
    const now = T0 + 10_000;
    s = step(s, { type: "action", key: ANN, action: legal(s) }, now);
    expect(s.botAt).toBeGreaterThanOrEqual(now + BOT_MS);
  });
});

describe("the hourglass", () => {
  it("makes the person take a card when it runs out, and passes the turn", () => {
    let s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    const hand = s.game?.players[0]?.hand.length ?? 0;
    s = step(s, { type: "wake" }, s.deadline ?? 0);
    expect(s.game?.lastMove?.kind).toBe("timeout");
    expect(s.game?.players[0]?.hand.length).toBe(hand + 1);
    expect(s.chairs[0]?.missed).toBe(1);
    expect(s.vote).toBeNull();
  });

  it("asks the others after two misses, and a grandmother takes over on a yes", () => {
    let s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    s = step(s, { type: "wake" }, s.deadline ?? 0);
    const now = s.deadline ?? 0;
    s = step(s, { type: "action", key: BEN, action: legal(s) }, now - TURN);
    expect(s.game?.current).toBe(0);
    s = step(s, { type: "wake" }, s.deadline ?? 0);
    expect(s.vote).toEqual({ kind: "replace", about: 0, yes: [] });
    expect(viewOf(s, BEN, T0).vote?.voters).toEqual([1]);

    s = step(s, { type: "vote", key: BEN, kind: "replace", yes: true });
    expect(s.chairs[0]).toMatchObject({ kind: "grandmother", name: "Ann" });
    expect(s.vote).toBeNull();

    // Ann comes back and takes her chair again.
    s = step(s, { type: "hello", key: ANN, name: "Ann" });
    expect(s.chairs[0]).toMatchObject({ kind: "person", missed: 0 });
  });

  it("asks again after the next miss when someone says no", () => {
    let s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    const missAndPlay = () => {
      s = step(s, { type: "wake" }, s.deadline ?? 0);
      if (s.game?.current === 1) {
        s = step(s, { type: "action", key: BEN, action: legal(s) });
      }
    };
    missAndPlay();
    s = step(s, { type: "wake" }, s.deadline ?? 0);
    expect(s.vote?.kind).toBe("replace");
    s = step(s, { type: "vote", key: BEN, kind: "replace", yes: false });
    expect(s.vote).toBeNull();
    expect(s.chairs[0]?.kind).toBe("person");
    if (s.game?.current === 1) {
      s = step(s, { type: "action", key: BEN, action: legal(s) });
    }
    s = step(s, { type: "wake" }, s.deadline ?? 0);
    expect(s.vote).toMatchObject({ kind: "replace", about: 0 });
  });

  it("forgets the misses once the person plays", () => {
    let s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    s = step(s, { type: "wake" }, s.deadline ?? 0);
    s = step(s, { type: "action", key: BEN, action: legal(s) });
    s = step(s, { type: "action", key: ANN, action: legal(s) });
    expect(s.chairs[0]?.missed).toBe(0);
  });
});

describe("pausing", () => {
  it("pauses when everyone agrees, and moves the hourglass on by the pause", () => {
    let s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    const deadline = s.deadline ?? 0;
    s = step(s, { type: "vote", key: BEN, kind: "pause", yes: true });
    expect(s.phase).toBe("playing");
    s = step(
      s,
      { type: "vote", key: ANN, kind: "pause", yes: true },
      T0 + 1000,
    );
    expect(s.phase).toBe("paused");
    expect(viewOf(s, ANN, T0 + 5000).remaining).toBe(deadline - (T0 + 1000));
    expect(errorOf(s, { type: "action", key: ANN, action: legal(s) })).toBe(
      "paused",
    );

    s = step(
      s,
      { type: "vote", key: ANN, kind: "resume", yes: true },
      T0 + 9000,
    );
    s = step(
      s,
      { type: "vote", key: BEN, kind: "resume", yes: true },
      T0 + 11_000,
    );
    expect(s.phase).toBe("playing");
    expect(s.deadline).toBe(deadline + 10_000);
  });

  it("drops a pause when someone says no", () => {
    let s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    s = step(s, { type: "vote", key: BEN, kind: "pause", yes: true });
    s = step(s, { type: "vote", key: ANN, kind: "pause", yes: false });
    expect(s.vote).toBeNull();
    expect(s.phase).toBe("playing");
  });
});

describe("between rounds", () => {
  function roundOver(): TableState {
    const s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    const game = s.game;
    if (!game) throw new Error("no game");
    return {
      ...s,
      deadline: null,
      nextRoundAt: T0 + NEXT_ROUND_SECONDS * 1000,
      game: {
        ...game,
        phase: "round-over",
        lastRound: { winner: 0, points: [0, 5] },
      },
    };
  }

  it("starts the next round when everyone is ready", () => {
    let s = roundOver();
    s = step(s, { type: "ready", key: ANN });
    expect(s.game?.phase).toBe("round-over");
    s = step(s, { type: "ready", key: BEN });
    expect(s.game?.round).toBe(2);
    expect(s.nextRoundAt).toBeNull();
  });

  it("starts it anyway after thirty seconds", () => {
    const s = step(
      roundOver(),
      { type: "wake" },
      T0 + NEXT_ROUND_SECONDS * 1000,
    );
    expect(s.game?.round).toBe(2);
  });
});

describe("leaving and closing", () => {
  it("gives the chair to a grandmother and the host to the next person", () => {
    let s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    s = step(s, { type: "leave", key: ANN });
    expect(s.chairs[0]).toMatchObject({ kind: "grandmother", key: null });
    expect(s.host).toBe(1);
    // It was Ann's turn: now the grandmother thinks.
    expect(s.botAt).not.toBeNull();
    expect(s.deadline).toBeNull();
  });

  it("closes when the last person leaves", () => {
    const s = step(table([[ANN, "Ann"]]), { type: "leave", key: ANN });
    expect(s.phase).toBe("closed");
    expect(nextWake(s)).toBeNull();
    expect(errorOf(s, { type: "hello", key: ANN, name: "Ann" })).toBe(
      "unknown-table",
    );
  });

  it("closes ten minutes after the last person lost the connection", () => {
    let s = started([[ANN, "Ann"]], true);
    s = step(s, { type: "disconnect", key: ANN }, T0 + 1);
    expect(s.closeAt).toBe(T0 + 1 + IDLE_CLOSE_MS);
    s = step(s, { type: "wake" }, T0 + 1 + IDLE_CLOSE_MS);
    expect(s.phase).toBe("closed");
  });
});

describe("what a player sees", () => {
  it("shows your own hand only, and never anyone's key", () => {
    const s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    const view = viewOf(s, BEN, T0);
    expect(view.me).toBe(1);
    expect(view.game?.me).toBe(1);
    expect(view.game?.players[0]?.hand.every((c) => c.face === null)).toBe(
      true,
    );
    expect(view.game?.players[1]?.hand.every((c) => c.face !== null)).toBe(
      true,
    );
    const text = JSON.stringify(view);
    expect(text).not.toContain(keyOf(s, 0));
    expect(text).not.toContain(keyOf(s, 1));
  });
});

describe("messages", () => {
  it("accepts well-formed messages", () => {
    expect(parseClientMessage('{"type":"ready"}')).toEqual({ type: "ready" });
    expect(
      parseClientMessage(
        JSON.stringify({
          type: "action",
          action: { type: "jump", cardId: "c4" },
        }),
      ),
    ).toEqual({ type: "action", action: { type: "jump", cardId: "c4" } });
    expect(
      parseClientMessage(
        JSON.stringify({ type: "hello", key: ANN, name: "Ann" }),
      ),
    ).toEqual({ type: "hello", key: ANN, name: "Ann" });
  });

  it("refuses anything else", () => {
    expect(parseClientMessage("not json")).toBeNull();
    expect(parseClientMessage('{"type":"timeout"}')).toBeNull();
    expect(
      parseClientMessage(
        '{"type":"action","action":{"type":"play","cardIds":[]}}',
      ),
    ).toBeNull();
    expect(
      parseClientMessage('{"type":"hello","key":"short","name":"Ann"}'),
    ).toBeNull();
    expect(
      parseClientMessage('{"type":"vote","kind":"win","yes":true}'),
    ).toBeNull();
  });

  it("checks the settings for a new table, with Moeilijk for older games", () => {
    expect(
      parseNewTable({ seats: 3, level: "hard", strength: "master" }),
    ).toEqual({ seats: 3, level: "hard", strength: "master" });
    expect(parseNewTable({ seats: 2, level: "standard" })).toEqual({
      seats: 2,
      level: "standard",
      strength: "hard",
    });
    expect(
      parseNewTable({ seats: 2, level: "standard", strength: "cheat" }),
    ).toBeNull();
  });

  it("cleans up codes and names as people type them", () => {
    expect(cleanCode("bcd-fg")).toBe("BCDFG");
    expect(cleanCode("ABCDE")).toBeNull();
    expect(cleanName("  Jo   Lien ")).toBe("Jo Lien");
    expect(cleanName("A")).toBeNull();
    expect(cleanName("A".repeat(17))).toBeNull();
    expect(makeCode(() => 0)).toBe("BBBBB");
    expect(makeCode(() => 0.999)).toBe("ZZZZZ");
  });
});
