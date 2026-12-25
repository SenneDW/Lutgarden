import {
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  startNextRound,
  viewFor,
} from "@lutgarden/wippen";
import { describe, expect, it } from "vitest";
import {
  deal,
  deckLayout,
  duration,
  gather,
  TAKE_MS,
  turn,
} from "../choreography";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type CardPose,
  layout,
  shapeFor,
  type TablePicture,
} from "../layout";
import { MOST_SPOTS, potPlace } from "./shape";
import { pictureOf } from "./source";

const NAMES = ["Jij", "Annie", "Lut", "Janine"];
const TABLES = [2, 3, 4].flatMap((n) => [
  [n, "wide"] as const,
  [n, "medium"] as const,
  [n, "narrow"] as const,
]);

/** Every state of a match, with the grandmothers in every chair. */
function match(count: number, seed: number, rounds = 2): GameState[] {
  let state = createGame({ seed, playerNames: NAMES.slice(0, count) });
  const states = [state];
  while (state.phase !== "match-over" && state.round <= rounds) {
    if (state.phase === "round-over") {
      state = startNextRound(state);
    } else {
      const view = viewFor(state, state.current);
      const action = chooseAction(view, { strength: "easy" });
      const result = action && applyAction(state, state.current, action);
      if (!result?.ok) throw new Error("the bot got stuck");
      state = result.state;
    }
    states.push(state);
  }
  return states;
}

const picture = (state: GameState) => pictureOf(viewFor(state, 0));

/** Left, right, back and front of a card that lies flat. */
function edges({ position: [x, , z], scale = 1 }: CardPose) {
  const w = (CARD_WIDTH * scale) / 2;
  const h = (CARD_HEIGHT * scale) / 2;
  return { left: x - w, right: x + w, back: z - h, front: z + h };
}

const overlap = (a: CardPose, b: CardPose) => {
  const [p, q] = [edges(a), edges(b)];
  const wide = Math.min(p.right, q.right) - Math.max(p.left, q.left);
  const deep = Math.min(p.front, q.front) - Math.max(p.back, q.back);
  return wide > 0 && deep > 0 ? wide * deep : 0;
};

/** A pot of single cards on the first places. */
const fullPot = (count: number, players: number): TablePicture => ({
  me: 0,
  dealer: 1,
  players: Array.from({ length: players }, () => ({ hand: [] })),
  drawPile: [],
  discardPile: [],
  pot: Array.from({ length: count }, (_, spot) => ({
    spot,
    cards: [{ id: `p${spot}`, face: { suit: "hearts", rank: 5 } }],
  })),
  piles: Array.from({ length: players }, (_, i) => ({
    cards: [{ id: `w${i}`, face: null }],
    crosswise: [],
  })),
});

describe("the open pot", () => {
  it.each(
    TABLES,
  )("keeps every card on the table (%i players, %s)", (count, size) => {
    for (const state of match(count, 4)) {
      const poses = layout(picture(state), size);
      expect(poses.size).toBe(52);
      const at = [...poses.values()].map((p) =>
        p.position.map((n) => n.toFixed(4)).join(),
      );
      expect(new Set(at).size).toBe(52);
    }
  });

  it.each(
    TABLES,
  )("shows every loose card free of the others, however full (%i players, %s)", (count, size) => {
    for (const spots of [4, 8, 12, 15, MOST_SPOTS]) {
      const view = fullPot(spots, count);
      const poses = [...layout(view, size).values()];
      expect(poses).toHaveLength(spots + count);
      poses.forEach((a, i) => {
        for (const b of poses.slice(i + 1)) {
          // Lying a little askew, two neighbours may touch; the corners stay in view.
          const smallest = Math.min(a.scale ?? 1, b.scale ?? 1) ** 2 * 1.4;
          expect(overlap(a, b) / smallest).toBeLessThan(0.07);
        }
      });
    }
  });

  it.each(TABLES)("stays on the mat (%i players, %s)", (count, size) => {
    const view = fullPot(MOST_SPOTS, count);
    const shape = shapeFor(view, size);
    for (const pose of layout(view, size).values()) {
      const { left, right, back, front } = edges(pose);
      expect(left).toBeGreaterThan(-shape.matWidth / 2);
      expect(right).toBeLessThan(shape.matWidth / 2);
      expect(back).toBeGreaterThan(shape.matZ - shape.matDepth / 2);
      expect(front).toBeLessThan(shape.matZ + shape.matDepth / 2 + 0.7);
    }
  });

  it("gives every place in a grid its own cell", () => {
    for (const size of ["wide", "medium", "narrow"] as const) {
      const { pot } = shapeFor(fullPot(4, 2), size);
      for (const grid of pot?.grids ?? []) {
        const cells = Array.from({ length: grid.columns * grid.rows }, (_, i) =>
          JSON.stringify(pot && potPlace(pot, grid, i)),
        );
        expect(new Set(cells).size).toBe(cells.length);
      }
    }
  });

  it("leaves the cards that stay where they are, as long as the grid does", () => {
    const states = match(3, 9, 1);
    for (const [i, state] of states.entries()) {
      const next = states[i + 1];
      if (!next || next.round !== state.round) continue;
      const most = (s: GameState) => Math.max(0, ...s.pot.map((p) => p.spot));
      if (most(state) > 7 || most(next) > 7) continue;
      const [a, b] = [layout(picture(state)), layout(picture(next))];
      for (const { cardIds } of state.pot) {
        const same = next.pot.some((s) => s.cardIds.join() === cardIds.join());
        const id = cardIds[0] ?? "";
        if (same) expect(b.get(id)?.position).toEqual(a.get(id)?.position);
      }
    }
  });

  it("lays one card crosswise for every wip", () => {
    const state = [1, 2, 3, 4, 5, 6]
      .flatMap((seed) => match(2, seed, 1))
      .find((s) => s.players.some((p) => p.wips.length > 0));
    if (!state) throw new Error("nobody made a wip");
    const poses = layout(picture(state));
    for (const { taken, wips } of state.players) {
      for (const id of taken) {
        const turned = Math.abs(poses.get(id)?.rotation[2] ?? 0) > 1;
        expect(turned).toBe(wips.includes(id));
      }
    }
  });
});

describe("the moves of the cards", () => {
  it("deals and gathers the whole deck, also in the middle of a round", () => {
    for (const state of match(4, 2, 1).filter((_, i) => i % 7 === 0)) {
      const view = picture(state);
      const shape = shapeFor(view, "wide");
      expect(deckLayout(view, shape).size).toBe(52);
      expect(gather(view).delays.size).toBe(52);
      const dealt = deal(view, shape);
      expect(dealt.delays.size).toBe(52);
      expect(Math.max(...dealt.delays.values())).toBeLessThanOrEqual(
        dealt.lastStart,
      );
    }
  });

  it("shows a card on what it takes before it is put aside", () => {
    const states = match(3, 5);
    let takes = 0;
    let deals = 0;
    states.forEach((state, i) => {
      const before = states[i - 1];
      const move = state.lastMove;
      if (!before || !move || before.phase !== "playing") return;
      const view = picture(state);
      const moves = turn(picture(before), view, shapeFor(view, "wide"));
      const played = before.players[move.player]?.hand.find(
        (id) => !state.players[move.player]?.hand.includes(id),
      ) as string;
      for (const delay of moves.delays.values()) {
        expect(delay).toBeLessThanOrEqual(moves.lastStart);
      }
      if (move.kind === "take") {
        takes++;
        expect(moves.paths.get(played)).toHaveLength(1);
        // Everyone sees its face there, whoever played it.
        expect(moves.paths.get(played)?.[0]?.pose.face).toEqual(move.card);
        expect(moves.delays.get(played)).toBeGreaterThanOrEqual(TAKE_MS);
      } else if (!move.leftover) {
        expect(moves.delays.get(played)).toBe(0);
      }
      if (move.dealt) {
        deals++;
        const fresh = state.players.flatMap((p) => p.hand);
        const first = Math.min(...fresh.map((id) => moves.delays.get(id) ?? 0));
        expect(first).toBeGreaterThan(0);
        // Dealing twelve cards doesn't keep you waiting.
        expect(duration(moves)).toBeLessThan(6000);
      }
    });
    expect(takes).toBeGreaterThan(5);
    expect(deals).toBeGreaterThan(2);
  });
});
