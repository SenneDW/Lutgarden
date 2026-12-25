import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAMES, gameFromPath, gamePath, placeFrom } from "./hub";

describe("the address of a game", () => {
  it("is found back by its game", () => {
    for (const game of GAMES) expect(gameFromPath(gamePath(game))).toBe(game);
  });

  it("may end in a slash or be typed in capitals", () => {
    expect(gameFromPath("/koehandel/")).toBe("koehandel");
    expect(gameFromPath("/Presidenten")).toBe("presidenten");
  });

  it("is none for the hub, a table or anything else", () => {
    for (const path of ["/", "", "/t/KLAVR", "/bridge", "/koehandel/x"]) {
      expect(gameFromPath(path)).toBeNull();
    }
  });
});

describe("placeFrom", () => {
  it("opens the hub at / and a game's menu at its address", () => {
    expect(placeFrom("/", null)).toEqual({ menu: null, panel: "menu" });
    expect(placeFrom("/koehandel", null)).toEqual({
      menu: "koehandel",
      panel: "menu",
    });
  });

  it("opens an invitation in playing together, without a game", () => {
    expect(placeFrom("/t/KLAVR", null)).toEqual({
      menu: null,
      panel: "together",
    });
  });

  it("takes the open panel from the history entry", () => {
    expect(placeFrom("/lutgarde", { lutgarden: "together" })).toEqual({
      menu: "lutgarde",
      panel: "together",
    });
    expect(placeFrom("/", { lutgarden: "together" }).panel).toBe("together");
  });

  it("shows the menu for a game you left, and for state it doesn't know", () => {
    expect(placeFrom("/lutgarde", { lutgarden: "game" }).panel).toBe("menu");
    expect(placeFrom("/lutgarde", { lutgarden: "x" }).panel).toBe("menu");
    expect(placeFrom("/lutgarde", "x").panel).toBe("menu");
  });

  it("opens the menu for an entry from when choosing whom to play was a step", () => {
    expect(placeFrom("/lutgarde", { lutgarden: "choose" }).panel).toBe("menu");
  });
});

/** Just enough of a browser: an address with a history that goes back and forward. */
function fakeWindow(path: string) {
  const entries: { path: string; state: unknown }[] = [{ path, state: null }];
  let at = 0;
  let popped = () => {};
  const go = (to: number) => {
    if (!entries[to]) return;
    at = to;
    popped();
  };
  const entry = () => entries[at] as { path: string; state: unknown };
  return {
    addEventListener: (_: string, listener: () => void) => {
      popped = listener;
    },
    location: {
      get pathname() {
        return entry().path;
      },
      search: "",
    },
    history: {
      get state() {
        return entry().state;
      },
      pushState: (state: unknown, _: string, to: string) => {
        entries.splice(at + 1);
        entries.push({ path: to, state });
        at++;
      },
      replaceState: (state: unknown, _: string, to: string) => {
        entries[at] = { path: to, state };
      },
      back: () => go(at - 1),
      forward: () => go(at + 1),
    },
  };
}

/** The café as a fresh page opens it at this address. */
async function openCafe(path: string) {
  const page = fakeWindow(path);
  vi.stubGlobal("window", page);
  const { followAddress, useHub } = await import("./hub");
  const { useGame } = await import("./store");
  const table = { code: null as string | null };
  followAddress(() => table.code);
  const place = () => {
    const { menu, panel } = useHub.getState();
    return `${page.location.pathname} ${menu ?? "hub"} ${panel}`;
  };
  return { page, hub: useHub, game: useGame, table, place };
}

describe("walking through the café", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("goes back and forward between the hub and the menus", async () => {
    const { page, hub, place } = await openCafe("/");
    expect(place()).toBe("/ hub menu");
    hub.getState().openMenu("koehandel");
    expect(place()).toBe("/koehandel koehandel menu");
    expect(hub.getState().game).toBe("koehandel");
    page.history.back();
    expect(place()).toBe("/ hub menu");
    page.history.forward();
    expect(place()).toBe("/koehandel koehandel menu");
  });

  it("stays at the same address while you look over the games", async () => {
    const { hub, place } = await openCafe("/");
    hub.getState().setGame("presidenten");
    expect(hub.getState().game).toBe("presidenten");
    expect(place()).toBe("/ hub menu");
  });

  it("closes a panel to the menu it was opened from", async () => {
    const { hub, place } = await openCafe("/presidenten");
    hub.getState().openPanel("together");
    expect(place()).toBe("/presidenten presidenten together");
    hub.getState().closePanel();
    expect(place()).toBe("/presidenten presidenten menu");
  });

  it("goes from an invitation to the hub, and back to the invitation", async () => {
    const { page, hub, place } = await openCafe("/t/KLAVR");
    expect(place()).toBe("/t/KLAVR hub together");
    hub.getState().closePanel();
    expect(place()).toBe("/ hub menu");
    page.history.back();
    expect(place()).toBe("/t/KLAVR hub together");
  });

  it("opens the table of a code filled in at the hub, as its link does", async () => {
    const { page, hub, place } = await openCafe("/");
    hub.getState().openInvitation("KLVRS");
    expect(place()).toBe("/t/KLVRS hub together");
    page.history.back();
    expect(place()).toBe("/ hub menu");
  });

  it("goes on with a game from the hub, and back leads past its menu", async () => {
    const { page, hub, game, place } = await openCafe("/");
    hub.getState().openMenu("presidenten");
    game.setState({ screen: "game" });
    page.history.back();
    expect(place()).toBe("/presidenten presidenten menu");
    page.history.back();
    expect(place()).toBe("/ hub menu");
  });

  it("leaves a game to its menu, with its own button or with back", async () => {
    const { page, hub, game, place } = await openCafe("/");
    hub.getState().openMenu("koehandel");
    game.setState({ screen: "game" });
    expect(place()).toBe("/koehandel koehandel menu");
    game.getState().goHome();
    expect(place()).toBe("/koehandel koehandel menu");

    game.setState({ screen: "game" });
    page.history.back();
    expect(game.getState().screen).toBe("home");
    expect(place()).toBe("/koehandel koehandel menu");
    // Nothing is left behind: one more step back is the hub.
    page.history.back();
    expect(place()).toBe("/ hub menu");
  });

  it("keeps you at a table when you press back", async () => {
    const { page, hub, game, table, place } = await openCafe("/");
    hub.getState().openMenu("lutgarde");
    hub.getState().openPanel("together");
    // As game/tables.ts does it once you sit down.
    page.history.replaceState(null, "", "/t/KLAVR");
    table.code = "KLAVR";
    hub.getState().setGame("koehandel");
    game.getState().sitAtTable("hard", true);
    page.history.back();
    expect(page.location.pathname).toBe("/t/KLAVR");
    expect(game.getState().screen).toBe("game");

    // And up from the table: to the menu of the game that was played there.
    table.code = null;
    page.history.replaceState(null, "", "/koehandel");
    game.getState().getUp();
    expect(place()).toBe("/koehandel koehandel menu");
  });
});
