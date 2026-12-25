import { describe, expect, it } from "vitest";
import { TURN_SECONDS } from "./protocol";
import { HOST_AWAY_MS, nextWake, type TableState, voters } from "./table";
import { ANN, BEN, CAS, keyOf, step, T0, tableFor } from "./test-helpers";

/** People who disappear: during a pause, two at a time, or the host. */

const people: [string, string][] = [
  [ANN, "Ann"],
  [BEN, "Ben"],
  [CAS, "Cas"],
];
const TURN = TURN_SECONDS * 1000;
const waiting = () => tableFor("koehandel", people, { seats: 3 });
const started = () =>
  step(waiting(), { type: "start", key: ANN, fill: false, seed: 7 });

const everyone = (
  state: TableState,
  kind: "pause" | "resume",
  keys: string[],
  now: number,
) =>
  keys.reduce(
    (s, key) => step(s, { type: "vote", key, kind, yes: true }, now),
    state,
  );

describe("a pause", () => {
  const PAUSE = 10 * 60_000;
  const keys = [ANN, BEN, CAS];

  it("doesn't make the grandmother wait who takes over a chair meanwhile", () => {
    const s = started();
    const gone = keyOf(s, s.game?.current ?? 0);
    const rest = keys.filter((k) => k !== gone);
    const at = T0 + 20_000;
    let p = everyone(s, "pause", keys, at);
    p = step(p, { type: "leave", key: gone }, at + PAUSE / 2);
    p = everyone(p, "resume", rest, at + PAUSE);
    expect(p.phase).toBe("playing");
    expect((p.botAt ?? 0) - (at + PAUSE)).toBeLessThan(5000);
  });
});

describe("two people who walked away", () => {
  it("don't keep each other's chair", () => {
    let s = started();
    // Ann is the only one who plays on; the others stay connected but do nothing.
    let now = T0;
    let asked = 0;
    for (let i = 0; i < 400 && asked < 2; i++) {
      now = Math.max(now, nextWake(s) ?? now);
      s = step(s, { type: "wake" }, now);
      s = {
        ...s,
        chairs: s.chairs.map((c) => (c.key === ANN ? { ...c, missed: 0 } : c)),
      };
      if (!s.vote) continue;
      if (voters(s, s.vote).length === 1) {
        s = step(
          s,
          { type: "vote", key: ANN, kind: "replace", yes: true },
          now,
        );
        asked++;
      }
    }
    expect(s.chairs.map((c) => c.kind)).toEqual([
      "person",
      "grandmother",
      "grandmother",
    ]);
    expect(now - T0).toBeLessThan(30 * TURN);
  });

  it("count again as soon as they answer", () => {
    let s = started();
    s = {
      ...s,
      vote: { kind: "replace", about: 1, yes: [] },
      chairs: s.chairs.map((c) => (c.key === CAS ? { ...c, missed: 2 } : c)),
    };
    expect(voters(s, { kind: "replace", about: 1, yes: [] })).toEqual([0]);
    s = step(s, { type: "vote", key: CAS, kind: "replace", yes: true });
    expect(s.vote?.yes).toEqual([2]);
    expect(s.chairs[1]?.kind).toBe("person");
  });
});

describe("a host who disappears", () => {
  it("is followed up in the waiting room after a while", () => {
    let s = step(waiting(), { type: "disconnect", key: ANN }, T0);
    expect(s.host).toBe(0);
    expect(nextWake(s)).toBe(T0 + HOST_AWAY_MS);
    s = step(s, { type: "wake" }, T0 + HOST_AWAY_MS);
    expect(s.host).toBe(1);
    s = step(s, { type: "start", key: BEN, fill: false, seed: 1 }, T0 + 90_000);
    expect(s.phase).toBe("playing");
  });

  it("stays host when back in time", () => {
    let s = step(waiting(), { type: "disconnect", key: ANN }, T0);
    s = step(s, { type: "hello", key: ANN, name: "Ann" }, T0 + 5000);
    s = step(s, { type: "wake" }, T0 + HOST_AWAY_MS);
    expect(s.host).toBe(0);
  });

  it("keeps the table while a game is going on", () => {
    let s = step(started(), { type: "disconnect", key: ANN }, T0);
    s = step(s, { type: "ready", key: BEN }, T0 + 2 * HOST_AWAY_MS);
    expect(s.host).toBe(0);
  });
});
