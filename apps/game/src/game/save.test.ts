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
