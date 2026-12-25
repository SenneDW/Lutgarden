import { createGame, viewFor } from "@lutgarden/engine";
import * as koehandel from "@lutgarden/koehandel";
import * as presidenten from "@lutgarden/presidenten";
import type { TableView } from "@lutgarden/table";
import * as wippen from "@lutgarden/wippen";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A socket that only remembers what was sent, and lets the test answer. */
class FakeSocket {
  static OPEN = 1;
  static last: FakeSocket;
  readyState = 1;
  sent: { type: string; action?: unknown }[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor() {
    FakeSocket.last = this;
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {}
}

const storage = new Map<string, string>();
const address = { pathname: "/", search: "", origin: "http://localhost" };
vi.stubGlobal("WebSocket", FakeSocket);
vi.stubGlobal("localStorage", {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
});
vi.stubGlobal("window", {
  location: address,
  addEventListener: () => {},
  history: {
    replaceState: (_: unknown, __: string, path: string) => {
      address.pathname = path;
    },
    pushState: (_: unknown, __: string, path: string) => {
      address.pathname = path;
    },
  },
});

const { useTables } = await import("./tables");
const { useHub } = await import("./hub");
const { useGame } = await import("./store");
const { usePresidenten } = await import("./presidenten/store");
const { useKoehandel } = await import("./koehandel/store");
const { useWippen } = await import("./wippen/store");

const names = ["An", "Bea", "Cis"];
const VIEWS = {
  lutgarde: viewFor(createGame({ seed: 1, playerNames: names }), 0),
  presidenten: presidenten.viewFor(
    presidenten.createGame({ seed: 1, playerNames: names }),
    0,
  ),
  koehandel: koehandel.viewFor(
    koehandel.createGame({ seed: 1, playerNames: names }),
    0,
  ),
  wippen: wippen.viewFor(wippen.createGame({ seed: 1, playerNames: names }), 0),
};

const base = {
  code: "BCDFG",
  seats: 3,
  level: "standard",
  strength: "medium",
  quick: false,
  phase: "playing",
  host: 0,
  me: 0,
  chairs: names.map((name) => ({ kind: "person", name, connected: true })),
  deadline: null,
  remaining: null,
  vote: null,
  ready: [],
  nextRoundAt: null,
  now: 0,
};

function receive(table: object) {
  FakeSocket.last.onmessage?.({
    data: JSON.stringify({ type: "table", table: { ...base, ...table } }),
  });
}

const waiting = (gameId: TableView["gameId"]) =>
  receive({ gameId, game: null, phase: "waiting" });
const playing = (gameId: TableView["gameId"]) =>
  receive({ gameId, game: VIEWS[gameId] });

const STORES = {
  lutgarde: useGame,
  presidenten: usePresidenten,
  koehandel: useKoehandel,
  wippen: useWippen,
};
/** The games that show a table's view instead of your own game. */
const remote = () =>
  Object.entries(STORES).flatMap(([game, store]) =>
    store.getState().remote ? [game] : [],
  );

describe("sitting at a table", () => {
  beforeEach(() => {
    useTables.getState().join("BCDFG", "An");
    FakeSocket.last.onopen?.();
  });
  afterEach(() => {
    useTables.getState().leave();
  });

  it.each([
    "lutgarde",
    "presidenten",
    "koehandel",
    "wippen",
  ] as const)("waits and then plays %s, and gives your own game back after leaving", (game) => {
    const own = STORES[game].getState().state;
    waiting(game);
    expect(useHub.getState().game).toBe(game);
    expect(address.pathname).toBe("/t/BCDFG");
    expect(useGame.getState()).toMatchObject({
      mode: "table",
      tableLevel: "standard",
      screen: "home",
    });
    expect(remote()).toEqual([]);

    playing(game);
    expect(remote()).toEqual([game]);
    expect(STORES[game].getState().view).toEqual(VIEWS[game]);
    expect(useGame.getState().screen).toBe("game");

    useTables.getState().leave();
    expect(remote()).toEqual([]);
    expect(STORES[game].getState().state).toBe(own);
    expect(useGame.getState()).toMatchObject({
      mode: "local",
      tableLevel: null,
      screen: "home",
    });
    expect(useHub.getState().game).toBe(game);
    expect(address.pathname).not.toMatch(/^\/t\//);
  });

  it("takes a table that doesn't say its game for Lutgarde", () => {
    receive({ game: VIEWS.lutgarde });
    expect(useTables.getState().table?.gameId).toBe("lutgarde");
    expect(remote()).toEqual(["lutgarde"]);
  });

  it("follows a table that changes its game between two matches", () => {
    playing("koehandel");
    waiting("koehandel");
    expect(remote()).toEqual([]);
    waiting("presidenten");
    expect(useHub.getState().game).toBe("presidenten");
    playing("presidenten");
    expect(remote()).toEqual(["presidenten"]);
  });

  it("deals the cards again when you take your chair back from a grandmother", () => {
    playing("presidenten");
    // She plays for you: the table still plays, but shows you no game.
    receive({ gameId: "presidenten", game: null, me: null });
    expect(useGame.getState()).toMatchObject({ mode: "table", screen: "home" });
    expect(remote()).toEqual([]);
    const { dealId } = usePresidenten.getState();
    playing("presidenten");
    expect(useGame.getState().screen).toBe("game");
    expect(usePresidenten.getState().dealId).toBe(dealId + 1);
  });

  it("only sends moves of the game the table plays", () => {
    playing("koehandel");
    useKoehandel.getState().act({ type: "auction" });
    const actions = () =>
      FakeSocket.last.sent.flatMap((m) => (m.type === "action" ? [m] : []));
    expect(actions()).toEqual([
      { type: "action", action: { type: "auction" } },
    ]);
    // Your own Presidenten stays here, and so do its moves.
    usePresidenten.getState().pass();
    expect(actions()).toHaveLength(1);
    waiting("koehandel");
    useKoehandel.getState().act({ type: "auction" });
    expect(actions()).toHaveLength(1);
  });
});
