import { beforeEach, describe, expect, it, vi } from "vitest";

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => kept.set(key, value),
  removeItem: (key: string) => kept.delete(key),
});

/** Games that look saved but can't be shown: each of these once blanked the whole site. */
const BROKEN = {
  "lutgarden:save": { version: 4, players: [] },
  "lutgarden:presidenten": {
    state: { version: 1, players: [] },
    strengths: [],
  },
  "lutgarden:koehandel": { state: { version: 1, players: [] }, strengths: [] },
  "lutgarden:wippen": {
    state: { version: 1, players: [{}, {}] },
    strengths: [],
  },
};

describe("damaged saves", () => {
  beforeEach(() => {
    vi.resetModules();
    kept.clear();
    for (const [key, value] of Object.entries(BROKEN)) {
      kept.set(key, JSON.stringify(value));
    }
  });

  it("starts Lutgarde afresh", async () => {
    const { loadGame } = await import("./save");
    expect(loadGame()).toBeNull();
  });

  it("starts Presidenten afresh", async () => {
    const { usePresidenten } = await import("./presidenten/store");
    expect(usePresidenten.getState().resumable).toBe(false);
    expect(usePresidenten.getState().view.players.length).toBeGreaterThan(2);
  });

  it("starts Koehandel afresh", async () => {
    const { useKoehandel } = await import("./koehandel/store");
    expect(useKoehandel.getState().resumable).toBe(false);
    expect(useKoehandel.getState().view.players.length).toBeGreaterThan(2);
  });

  it("starts Wippen afresh", async () => {
    const { useWippen } = await import("./wippen/store");
    expect(useWippen.getState().resumable).toBe(false);
    expect(useWippen.getState().view.players.length).toBeGreaterThan(1);
  });
});

describe("when you last played", () => {
  beforeEach(() => {
    vi.resetModules();
    kept.clear();
  });

  it("is kept for each game apart, and only the last time", async () => {
    const { loadPlayed, markPlayed } = await import("./save");
    expect(loadPlayed()).toEqual({});
    markPlayed("koehandel", 10);
    markPlayed("lutgarde", 20);
    markPlayed("koehandel", 30);
    expect(loadPlayed()).toEqual({ koehandel: 30, lutgarde: 20 });
  });

  it("leaves out what it doesn't know", async () => {
    const { loadPlayed } = await import("./save");
    kept.set("lutgarden:played", '{"bridge":5,"lutgarde":"x","koehandel":7}');
    expect(loadPlayed()).toEqual({ koehandel: 7 });
    for (const broken of ["{", "null", "3"]) {
      kept.set("lutgarden:played", broken);
      expect(loadPlayed()).toEqual({});
    }
  });

  it("is written down by every game as it saves, next to a save without a time", async () => {
    const { usePresidenten } = await import("./presidenten/store");
    const { useKoehandel } = await import("./koehandel/store");
    const { useGame } = await import("./store");
    const { loadPlayed } = await import("./save");
    expect(loadPlayed()).toEqual({});
    usePresidenten.getState().startGame(["Annie", "Lut"]);
    useKoehandel.getState().startGame(["Annie", "Lut"]);
    useGame.getState().startGame(["Annie"]);
    const played = loadPlayed();
    expect(Object.keys(played).sort()).toEqual([
      "koehandel",
      "lutgarde",
      "presidenten",
    ]);

    // As a save from before: the game is still there when its time is not.
    kept.delete("lutgarden:played");
    vi.resetModules();
    const again = await import("./presidenten/store");
    expect(again.usePresidenten.getState().resumable).toBe(true);
  });
});
