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
  IDLE_CLOSE_MS,
  nextWake,
  type TableState as Stored,
  viewOf,
} from "./table";
import {
  ANN,
  BEN,
  CAS,
  errorOf,
  keyOf,
  step,
  T0,
  tableFor,
} from "./test-helpers";
import { BOT_MS, DEAL_MS } from "./timing";

/**
 * What every table does (sitting down, the hourglass, votes, closing), with Lutgarde on it.
 * The other games are in games.test.ts and koehandel.test.ts.
 */

type TableState = Stored<"lutgarde">;
const TURN = TURN_SECONDS * 1000;

/** A table of `seats` with these people sitting down, in order. */
function table(
  people: [string, string][],
  seats = 4,
  strength: Strength = "hard",
): TableState {
  return tableFor("lutgarde", people, { seats, strength });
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

  it("plays on at a table stored when Lutgarde was the only game", () => {
    // What the server had in its storage before tables had a game and a short version.
    const { gameId: _, quick: __, ...before } = started([[ANN, "Ann"]], true);
    let s: TableState = JSON.parse(JSON.stringify(before));
    expect(s).not.toHaveProperty("gameId");
    const view = viewOf(s, ANN, T0);
    expect(view).toMatchObject({ gameId: "lutgarde", quick: false });
    // Lutgarde's own view, as an older game in someone's browser reads it.
    expect(view.game).toEqual(s.game && viewFor(s.game, 0));

    s = step(s, { type: "action", key: ANN, action: legal(s) });
    s = step(s, { type: "wake" }, s.botAt ?? 0);
    expect(s.game?.turn).toBe((before.game?.turn ?? 0) + 2);
    // Ann isn't there: the hourglass runs for her, and nothing else changes at the table.
    for (let i = 0; i < 20; i++)
      s = step(s, { type: "wake" }, nextWake(s) ?? 0);
    expect(s.game?.turn).toBeGreaterThan(20);
    expect(viewOf(s, ANN, T0).gameId).toBe("lutgarde");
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

describe("after a match", () => {
  /** Ann, Ben and Cas played with one grandmother; Cas left during the match. */
  function matchOver(): TableState {
    let s = started(
      [
        [ANN, "Ann"],
        [BEN, "Ben"],
        [CAS, "Cas"],
      ],
      true,
    );
    s = step(s, { type: "leave", key: CAS });
    const game = s.game;
    if (!game) throw new Error("no game");
    return {
      ...s,
      deadline: null,
      botAt: null,
      game: {
        ...game,
        round: 6,
        phase: "match-over",
        scores: [40, 104, 77, 62],
        lastRound: { winner: 0, points: [0, 20, 11, 9] },
      },
    };
  }

  it("starts another match once everyone at the table says yes", () => {
    let s = step(matchOver(), {
      type: "vote",
      key: BEN,
      kind: "rematch",
      yes: true,
    });
    expect(s.vote).toMatchObject({ kind: "rematch", yes: [1] });
    expect(s.game?.phase).toBe("match-over");
    s = step(s, { type: "vote", key: ANN, kind: "rematch", yes: true });
    expect(s.vote).toBeNull();
    expect(s.game?.round).toBe(1);
    expect(s.game?.phase).toBe("opening");
    expect(s.game?.scores).toEqual([0, 0, 0, 0]);
    expect(s.chairs.map((c) => c.name)).toEqual(["Ann", "Ben", "Cas", "Lut"]);
    expect(s.chairs[2]?.kind).toBe("grandmother");
    // The cards are dealt first.
    expect(Math.min(s.deadline ?? Infinity, s.botAt ?? Infinity)).toBe(
      T0 + DEAL_MS + (s.deadline !== null ? TURN : BOT_MS),
    );
  });

  it("keeps the match over when someone says no", () => {
    let s = step(matchOver(), {
      type: "vote",
      key: ANN,
      kind: "rematch",
      yes: true,
    });
    s = step(s, { type: "vote", key: BEN, kind: "rematch", yes: false });
    expect(s.vote).toBeNull();
    expect(s.game?.phase).toBe("match-over");
  });

  it("only asks for another match once the match is over", () => {
    const s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    expect(
      errorOf(s, { type: "vote", key: ANN, kind: "rematch", yes: true }),
    ).toBe("no-vote");
  });

  it("lets the host take the table back to the waiting room", () => {
    const over = matchOver();
    expect(errorOf(over, { type: "reopen", key: BEN })).toBe("not-host");
    const s = step(over, { type: "reopen", key: ANN });
    expect(s.phase).toBe("waiting");
    expect(s.game).toBeNull();
    // The grandmothers get up; the people stay.
    expect(s.chairs.map((c) => c.kind)).toEqual([
      "person",
      "person",
      "empty",
      "empty",
    ]);
    expect(nextWake(s)).toBe(T0 + 6 * 60 * 60_000);
    // Someone new can sit down with the code.
    const dan = step(s, {
      type: "hello",
      key: "dan-key-0123456789abcdef",
      name: "Dan",
    });
    expect(dan.chairs[2]?.name).toBe("Dan");
  });

  it("keeps the chair of someone a grandmother played for", () => {
    const over = matchOver();
    const s = step(
      {
        ...over,
        chairs: over.chairs.map((c, i) =>
          i === 1 ? { ...c, kind: "grandmother", connected: false } : c,
        ),
      },
      { type: "reopen", key: ANN },
    );
    expect(s.chairs[1]).toMatchObject({
      kind: "person",
      name: "Ben",
      key: BEN,
      connected: false,
    });
  });

  it("refuses to reopen a table whose match is still going", () => {
    const s = started([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    expect(errorOf(s, { type: "reopen", key: ANN })).toBe("started");
  });
});

describe("changing the table in the waiting room", () => {
  const settings = {
    game: "lutgarde",
    quick: false,
    seats: 2,
    level: "hard",
    strength: "easy",
  } as const;

  it("lets the host change the chairs and levels", () => {
    let s = table([[ANN, "Ann"]], 3);
    s = step(s, { type: "settings", key: ANN, settings });
    expect(s).toMatchObject({ seats: 2, level: "hard", strength: "easy" });
    expect(s.chairs).toHaveLength(2);
    s = step(s, {
      type: "settings",
      key: ANN,
      settings: { ...settings, seats: 4 },
    });
    expect(s.chairs.map((c) => c.kind)).toEqual([
      "person",
      "empty",
      "empty",
      "empty",
    ]);
  });

  it("takes away empty chairs only, and keeps the host", () => {
    let s = table(
      [
        [ANN, "Ann"],
        [BEN, "Ben"],
        [CAS, "Cas"],
      ],
      4,
    );
    // Ann leaves: Ben becomes host, and the first chair is free.
    s = step(s, { type: "leave", key: ANN });
    s = step(s, { type: "settings", key: BEN, settings });
    expect(s.chairs.map((c) => c.name)).toEqual(["Ben", "Cas"]);
    expect(s.host).toBe(0);
    expect(viewOf(s, BEN, T0).me).toBe(0);
  });

  it("never takes away a chair someone sits on", () => {
    const s = table(
      [
        [ANN, "Ann"],
        [BEN, "Ben"],
        [CAS, "Cas"],
      ],
      4,
    );
    expect(errorOf(s, { type: "settings", key: ANN, settings })).toBe(
      "seats-taken",
    );
  });

  it("is only for the host, before the game starts", () => {
    const s = table([
      [ANN, "Ann"],
      [BEN, "Ben"],
    ]);
    expect(errorOf(s, { type: "settings", key: BEN, settings })).toBe(
      "not-host",
    );
    const playing = step(s, { type: "start", key: ANN, fill: true, seed: 7 });
    expect(errorOf(playing, { type: "settings", key: ANN, settings })).toBe(
      "started",
    );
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
    if (view.gameId !== "lutgarde") throw new Error("not Lutgarde");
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
    expect(parseClientMessage('{"type":"reopen"}')).toEqual({
      type: "reopen",
    });
    expect(
      parseClientMessage('{"type":"vote","kind":"rematch","yes":true}'),
    ).toEqual({ type: "vote", kind: "rematch", yes: true });
    expect(
      parseClientMessage(
        JSON.stringify({
          type: "settings",
          settings: {
            game: "lutgarde",
            quick: false,
            seats: 3,
            level: "hard",
            strength: "easy",
          },
        }),
      ),
    ).toEqual({
      type: "settings",
      settings: {
        game: "lutgarde",
        quick: false,
        seats: 3,
        level: "hard",
        strength: "easy",
      },
    });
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
    expect(
      parseClientMessage('{"type":"settings","settings":{"seats":9}}'),
    ).toBeNull();
  });

  it("checks the settings for a new table, with Moeilijk for older games", () => {
    expect(
      parseNewTable({ seats: 3, level: "hard", strength: "master" }),
    ).toEqual({
      game: "lutgarde",
      quick: false,
      seats: 3,
      level: "hard",
      strength: "master",
    });
    expect(parseNewTable({ seats: 2, level: "standard" })).toEqual({
      game: "lutgarde",
      quick: false,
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
