import { type Card, createGame, viewFor } from "@lutgarden/engine";
import { Euler, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { onScreen, tableSpot } from "../scene/camera";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type HandSort,
  handOrder,
  jitter,
  layout,
  seatsOf,
  shapeFor,
  sizeFor,
  tableShape,
} from "./layout";

const view = viewFor(createGame({ seed: 11, playerNames: ["You", "Bot"] }), 0);

describe("layout", () => {
  it("gives every card a pose", () => {
    const poses = layout(view);
    expect(poses.size).toBe(52);
  });

  it.each([
    [2, "wide"],
    [2, "medium"],
    [2, "narrow"],
    [3, "wide"],
    [3, "medium"],
    [3, "narrow"],
    [4, "wide"],
    [4, "medium"],
    [4, "narrow"],
  ] as const)("puts no two cards in the same spot (%i players, %s)", (count, size) => {
    const names = ["You", "Lutgarde", "Annie", "Janine"].slice(0, count);
    const game = viewFor(createGame({ seed: 11, playerNames: names }), 0);
    const poses = layout(game, size);
    expect(poses.size).toBe(52);
    const spots = [...poses.values()].map((p) =>
      p.position.map((n) => n.toFixed(4)).join(","),
    );
    expect(new Set(spots).size).toBe(spots.length);
  });

  it("seats the player after you on your left, then round the table", () => {
    const names = ["You", "Lutgarde", "Annie", "Janine"];
    const game = viewFor(createGame({ seed: 11, playerNames: names }), 0);
    const seats = seatsOf(game, tableShape("wide"));
    expect(seats.map(([player]) => player)).toEqual([1, 2, 3]);
    const [left, across, right] = seats.map(([, seat]) => seat);
    expect(left?.x).toBeLessThan(0);
    expect(across?.x).toBe(0);
    expect(right?.x).toBeGreaterThan(0);
  });

  describe("with five at the table (Presidenten)", () => {
    // Presidenten deals the whole deck: ten or eleven cards each.
    const cards = [
      ...view.players.flatMap((p) => p.hand),
      ...view.drawPile,
      ...view.discardPile,
    ];
    const five = {
      ...view,
      drawPile: [],
      discardPile: [],
      players: ["You", "Lutgarde", "Annie", "Janine", "Lilianne"].map(
        (name, p) => ({
          name,
          score: 0,
          hand: cards.filter((_, i) => i % 5 === p),
        }),
      ),
    };

    it("seats four others round the table, from your left to your right", () => {
      for (const size of ["wide", "medium", "narrow"] as const) {
        const seats = seatsOf(five, tableShape(size));
        expect(seats.map(([player]) => player)).toEqual([1, 2, 3, 4]);
        const xs = seats.map(([, seat]) => seat.x);
        expect(xs).toEqual([...xs].sort((a, b) => a - b));
      }
    });

    it.each([
      [1440, 900],
      [1280, 720],
      [1024, 768],
      [390, 844],
    ])("keeps every card on the screen and out of the others (%i x %i)", (width, height) => {
      const poses = layout(five, sizeFor(width, height));
      expect(poses.size).toBe(52);
      const project = onScreen(tableSpot(width, height), width, height);
      const spots = new Set<string>();
      for (const { position } of poses.values()) {
        const { x, y } = project(position);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(width);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(height);
        spots.add(position.map((n) => n.toFixed(3)).join(","));
      }
      expect(spots.size).toBe(52);
    });
  });

  it("shows your own hand face up and the opponent's face down", () => {
    const poses = layout(view);
    for (const card of view.players[0]?.hand ?? []) {
      expect(poses.get(card.id)?.face).not.toBeNull();
      expect(poses.get(card.id)?.rotation[1]).toBe(0);
    }
    for (const card of view.players[1]?.hand ?? []) {
      expect(poses.get(card.id)?.face).toBeNull();
      expect(poses.get(card.id)?.rotation[1]).toBe(Math.PI);
    }
  });
});

describe("your hand", () => {
  const suits = ["hearts", "clubs", "diamonds", "spades"];
  /** Your cards from left to right, with their poses. */
  const fromLeft = (sort?: HandSort) => {
    const poses = layout(view, "wide", sort);
    return (view.players[0]?.hand ?? [])
      .map((card) => ({ face: card.face as Card, pose: poses.get(card.id) }))
      .sort((a, b) => (a.pose?.position[0] ?? 0) - (b.pose?.position[0] ?? 0));
  };

  it("lies as it was dealt until you sort it (Presidenten)", () => {
    const dealt = view.players[view.me]?.hand;
    expect(handOrder(view, view.me, "dealt")).toEqual(dealt);
  });

  it("stays above the table, however many cards you hold", () => {
    const cards = [...view.players, { hand: view.drawPile }].flatMap(
      (p) => p.hand,
    );
    for (const count of [1, 2, 7, 11, 18, 26]) {
      const hand = cards.slice(0, count);
      const players = [{ hand }, { hand: [] }];
      const poses = layout({ ...view, players, drawPile: [] }, "wide", "dealt");
      for (const { id } of hand) {
        const pose = poses.get(id);
        const turn = new Euler(...(pose?.rotation ?? [0, 0, 0]));
        for (const x of [-CARD_WIDTH / 2, CARD_WIDTH / 2]) {
          const corner = new Vector3(x, -CARD_HEIGHT / 2, 0).applyEuler(turn);
          expect((pose?.position[1] ?? 0) + corner.y).toBeGreaterThan(0);
        }
      }
    }
  });

  it("lies by suit, then rank, unless you sort it otherwise", () => {
    const keys = fromLeft().map(
      ({ face }) => suits.indexOf(face.suit) * 100 + face.rank,
    );
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });

  it("lies by rank, then suit, when you sort on rank", () => {
    const keys = fromLeft("rank").map(
      ({ face }) => face.rank * 10 + suits.indexOf(face.suit),
    );
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });

  it("puts every card on top of the one on its left, as in a real hand", () => {
    const cards = fromLeft();
    for (let i = 1; i < cards.length; i++) {
      const [, y0, z0] = cards[i - 1]?.pose?.position ?? [0, 0, 0];
      const [, y1, z1] = cards[i]?.pose?.position ?? [0, 0, 0];
      expect(y1).toBeGreaterThan(y0);
      expect(z1).toBeGreaterThan(z0);
    }
  });
});

describe("the size of the table", () => {
  it("is wide on a computer, narrow on a phone and medium in between", () => {
    for (const [width, height] of [
      [1909, 894],
      [1920, 1080],
      [1440, 900],
      [1366, 650],
      [1280, 720],
    ] as const) {
      expect(sizeFor(width, height)).toBe("wide");
    }
    expect(sizeFor(1024, 768)).toBe("medium");
    expect(sizeFor(390, 844)).toBe("narrow");
  });

  it.each([
    [1909, 894],
    [1440, 900],
    [1280, 720],
    [1280, 800],
  ])("keeps the names and the hands out from under the sign and the beer mat (%i x %i)", (width, height) => {
    // Hud.tsx: the beer mat starts 215 px from the right; the sign is as wide at most.
    const free = width / 2 - 215;
    const project = onScreen(tableSpot(width, height), width, height);
    for (const pot of [undefined, []]) {
      for (const count of [2, 3, 4]) {
        const players = Array.from({ length: count }, () => ({ hand: [] }));
        const picture = { ...view, players, pot };
        const shape = shapeFor(picture, sizeFor(width, height));
        for (const [, { tag }] of seatsOf(picture, shape)) {
          // Half of a name tag is about 45 px.
          const x = project([tag[0], 0, tag[1]]).x - width / 2;
          expect(Math.abs(x) + 45).toBeLessThan(free);
        }
      }
    }
  });
});

describe("jitter", () => {
  it("is stable and stays within -1 and 1", () => {
    expect(jitter("c7")).toBe(jitter("c7"));
    for (let i = 0; i < 100; i++) {
      const value = jitter(`c${i}`, 3);
      expect(value).toBeGreaterThanOrEqual(-1);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});
