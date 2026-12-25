import {
  ANIMALS,
  type Animal,
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  viewFor,
} from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { framedSpot, koehandelFree, onScreen } from "../../scene/camera";
import { CARD_HEIGHT, CARD_WIDTH, type CardPose, type Vec3 } from "../layout";
import {
  animalPoses,
  type Box,
  bankSize,
  chairsOf,
  framePoints,
  groupsOf,
  koehandelLayout,
  koehandelShape,
  moneyOrder,
  stackedLayout,
} from "./layout";

const NAMES = ["Jij", "Lut", "Annie", "Janine", "Lilianne"];
const SCREENS = [
  [1920, 1080],
  [1440, 900],
  [1280, 720],
  // A window of 1024 px, of which the page keeps 15 px for a scrollbar.
  [1009, 768],
  [820, 640],
  [390, 844],
  [360, 640],
] as const;

/** Lets the computer play for everyone and gives every state on the way. */
function playedGame(players: number, seed: number, quick = false): GameState[] {
  let state = createGame({
    seed,
    playerNames: NAMES.slice(0, players),
    quick,
  });
  const states = [state];
  for (let i = 0; i < 4000 && state.phase === "playing"; i++) {
    const action = chooseAction(viewFor(state, state.current), {
      strength: "easy",
    });
    if (!action) throw new Error("The computer had no move");
    const result = applyAction(state, state.current, action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
    states.push(state);
  }
  return states;
}

/** A few moments of a game, from the first turn to the last, and every trade. */
function moments(states: GameState[]): GameState[] {
  const step = Math.ceil(states.length / 16);
  return states.filter(
    (s, i) =>
      i % step === 0 ||
      i === states.length - 1 ||
      (s.trade !== null && i % 5 === 0),
  );
}

/** The four corners of a card on the table. */
function corners({ position, rotation, scale = 1 }: CardPose): Vec3[] {
  const [x, y, z] = position;
  const tilt = rotation[0] + Math.PI / 2;
  const spin = rotation[1] === 0 ? rotation[2] : -rotation[2];
  return [-1, 1].flatMap((sx) =>
    [-1, 1].map((sy): Vec3 => {
      const w = (sx * CARD_WIDTH * scale) / 2;
      const h = (sy * CARD_HEIGHT * scale) / 2;
      const along = w * Math.cos(spin) - h * Math.sin(spin);
      const up = w * Math.sin(spin) + h * Math.cos(spin);
      return [x + along, y + up * Math.sin(tilt), z - up * Math.cos(tilt)];
    }),
  );
}

const games = [3, 4, 5].map((players) => ({
  players,
  states: moments(playedGame(players, 20 + players)),
}));
const quickGame = moments(playedGame(4, 9, true));

describe("koehandelLayout", () => {
  it.each(games)("gives every card a pose ($players players)", ({ states }) => {
    for (const state of states) {
      const view = viewFor(state, 0);
      for (const narrow of [false, true]) {
        const shape = koehandelShape(narrow, state.players.length - 1);
        const poses = koehandelLayout(view, shape);
        const ids = [
          ...view.deck,
          ...(view.auction?.cards ?? []).map((c) => c.id),
          ...(view.trade?.offer ?? []).map((c) => c.id),
          ...view.players.flatMap((p) => [
            ...p.animals.map((c) => c.id),
            ...p.money.map((c) => c.id),
          ]),
        ];
        for (const id of ids) expect(poses.has(id), id).toBe(true);
        // The rest is the bank: every animal and every money card is there exactly once.
        expect(poses.size).toBe(40 + 55);
        expect(poses.size - ids.length).toBe(bankSize(view));
      }
    }
  });

  it.each(
    [...games, { players: 4, states: quickGame }].flatMap((game) =>
      SCREENS.map(([width, height]) => ({ ...game, width, height })),
    ),
  )("keeps every card on the screen, clear of the HUD ($players players, $width x $height)", ({
    states,
    players,
    width,
    height,
  }) => {
    const shape = koehandelShape(width / height < 0.85, players - 1);
    const free = koehandelFree(width, height, width >= 1000);
    const spot = framedSpot(framePoints(shape), free, width, height);
    const project = onScreen(spot, width, height);
    // The rounded corners and the untidy angle of a card may just stick out.
    const room = 4;
    for (const state of states) {
      const view = viewFor(state, 0);
      for (const [id, pose] of koehandelLayout(view, shape)) {
        for (const corner of corners(pose)) {
          const { x, y } = project(corner);
          expect(x, `${id} left`).toBeGreaterThan(free.left - room);
          expect(x, `${id} right`).toBeLessThan(free.right + room);
          expect(y, `${id} top`).toBeGreaterThan(free.top - room);
          expect(y, `${id} bottom`).toBeLessThan(free.bottom + room);
        }
      }
    }
  });

  it.each([
    [1440, 900],
    [1280, 720],
    [1009, 768],
  ])("keeps every card out from under the notes and the open overview (%i x %i)", (width, height) => {
    // Overview.tsx: 24 px from the right, 260 px wide, from 80 px down to about 456 px.
    const overview = width - 24 - 260;
    // TableNotes.tsx: 24 px from the left, 250 px wide, five of them reach to about 410 px.
    const notes = 24 + 250;
    for (const { states, players } of games) {
      const shape = koehandelShape(false, players - 1);
      const free = koehandelFree(width, height, width >= 1000);
      const spot = framedSpot(framePoints(shape), free, width, height);
      const project = onScreen(spot, width, height);
      for (const state of states) {
        for (const [id, pose] of koehandelLayout(viewFor(state, 0), shape)) {
          for (const corner of corners(pose)) {
            const { x, y } = project(corner);
            if (y > 80 && y < 456) expect(x, id).toBeLessThan(overview);
            if (y > 110 && y < 410) expect(x, id).toBeGreaterThan(notes);
          }
        }
      }
    }
  });

  it("keeps your animals clear of the hand in front of them", () => {
    for (const [width, height] of SCREENS) {
      const shape = koehandelShape(width / height < 0.85, 3);
      const free = koehandelFree(width, height, width >= 1000);
      const points = framePoints(shape);
      const spot = framedSpot(points, free, width, height);
      const project = onScreen(spot, width, height);
      const front = project([0, 0, shape.mine.front]);
      // The far edge of the hand is the last point of the frame.
      const hand = project(points.at(-1) as Vec3);
      expect(front.y).toBeLessThan(hand.y);
    }
  });

  it("keeps your money above the table", () => {
    for (const { states } of games) {
      for (const state of states) {
        const view = viewFor(state, 0);
        const shape = koehandelShape(false, view.players.length - 1);
        const poses = koehandelLayout(view, shape);
        for (const card of view.players[0]?.money ?? []) {
          const pose = poses.get(card.id);
          if (!pose) throw new Error(`no place for ${card.id}`);
          for (const [, y] of corners(pose)) expect(y).toBeGreaterThan(0);
        }
      }
    }
  });

  it("shows the others' money face down until the game is over", () => {
    for (const { states } of games) {
      for (const state of states) {
        const view = viewFor(state, 0);
        const shape = koehandelShape(false, view.players.length - 1);
        const poses = koehandelLayout(view, shape);
        for (const card of view.players[1]?.money ?? []) {
          const pose = poses.get(card.id);
          expect(pose?.rotation[1]).toBe(
            view.phase === "match-over" ? 0 : Math.PI,
          );
          expect(pose?.kind).toBe("money");
        }
      }
    }
  });

  it("lays the hidden offer and the animals at stake in the middle", () => {
    const state = games
      .flatMap((g) => g.states)
      .find((s) => s.trade && s.trade.offer.length > 0);
    if (!state?.trade) throw new Error("Nobody offered a trade");
    const view = viewFor(state, 0);
    const shape = koehandelShape(false, view.players.length - 1);
    const poses = koehandelLayout(view, shape);
    const { from, to, animal, stake, offer } = view.trade ?? state.trade;
    const near = (id: string) => {
      const [x, , z] = poses.get(id)?.position ?? [9, 9, 9];
      return (
        Math.abs(x - shape.middle.x) <= shape.middle.width / 2 &&
        Math.abs(z - shape.middle.z) < 0.9
      );
    };
    for (const card of offer) {
      const id = typeof card === "string" ? card : card.id;
      expect(near(id)).toBe(true);
      expect(poses.get(id)?.rotation[1]).toBe(Math.PI);
    }
    for (const player of [from, to]) {
      const same = (view.players[player]?.animals ?? []).filter(
        (c) => c.animal === animal,
      );
      expect(same.filter((c) => near(c.id))).toHaveLength(stake);
    }
  });

  it("seats the player after you on your left, then round the table", () => {
    for (const others of [2, 3, 4]) {
      const [game] = games.filter((g) => g.players === others + 1);
      const view = viewFor(game?.states[0] as GameState, 1);
      const seats = chairsOf(view, koehandelShape(false, others));
      expect(seats.map(([p]) => p)).toEqual(
        Array.from({ length: others }, (_, k) => (2 + k) % (others + 1)),
      );
      expect(seats[0]?.[1].tag[0]).toBeLessThan(0);
      expect(seats.at(-1)?.[1].tag[0]).toBeGreaterThan(0);
    }
  });
});

describe("animalPoses", () => {
  /** This many copies of each animal, cheapest first. */
  const herd = (counts: readonly number[]) =>
    counts.flatMap((count, a) =>
      Array.from({ length: count }, (_, i) => ({
        id: `${ANIMALS[a]}${i}`,
        animal: ANIMALS[a] as Animal,
      })),
    );
  const boxes: [string, Box, number][] = [false, true].flatMap((narrow) =>
    [2, 3, 4].flatMap((others) => {
      const shape = koehandelShape(narrow, others);
      const name = `${narrow ? "narrow" : "wide"}, ${others} others`;
      return [
        [`you, ${name}`, shape.mine, shape.myScale] as [string, Box, number],
        ...shape.chairs.map((c, i): [string, Box, number] => [
          `chair ${i}, ${name}`,
          c.animals,
          shape.theirScale,
        ]),
      ];
    }),
  );
  const herds = {
    "one of each": herd([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]),
    "two of each": herd([2, 2, 2, 2, 2, 2, 2, 2, 2, 2]),
    "three of each": herd([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]),
    mixed: herd([4, 1, 0, 2, 4, 3, 0, 1, 2, 4]),
    "a single cow": herd([0, 0, 0, 0, 0, 0, 0, 0, 1, 0]),
  };

  it.each(boxes)("keeps everything in the box (%s)", (_, box, largest) => {
    for (const cards of Object.values(herds)) {
      const poses = animalPoses(cards, box, largest);
      expect(poses.size).toBe(cards.length);
      for (const pose of poses.values()) {
        for (const [x, , z] of corners(pose)) {
          expect(x).toBeGreaterThan(box.left - 0.03);
          expect(x).toBeLessThan(box.right + 0.03);
          expect(z).toBeGreaterThan(box.back - 0.04);
          expect(z).toBeLessThan(box.front + 0.04);
        }
      }
    }
  });

  it.each(
    boxes,
  )("never covers a kind's top-left corner (%s)", (_, box, largest) => {
    for (const cards of Object.values(herds)) {
      const poses = animalPoses(cards, box, largest);
      const groups = groupsOf(cards);
      for (const group of groups) {
        const front = poses.get(group.cards.at(-1)?.id ?? "") as CardPose;
        const scale = front.scale ?? 1;
        // The value in the corner of the front card: about a third of the card wide.
        const left = front.position[0] - scale / 2;
        const top = front.position[2] - (CARD_HEIGHT * scale) / 2;
        for (const [id, pose] of poses) {
          if (group.cards.some((c) => c.id === id)) continue;
          if (pose.position[1] < front.position[1]) continue;
          const overX =
            pose.position[0] - scale / 2 < left + 0.35 * scale &&
            pose.position[0] + scale / 2 > left;
          const overZ =
            pose.position[2] - 0.7 * scale < top + 0.3 * scale &&
            pose.position[2] + 0.7 * scale > top;
          expect(overX && overZ, `${id} over ${group.animal}`).toBe(false);
        }
      }
    }
  });

  it("shows how many copies there are, and squares up a quartet", () => {
    const box: Box = { left: -3, right: 3, back: 0, front: 1.5 };
    const width = (count: number) => {
      const xs = [...animalPoses(herd([count]), box, 0.6).values()].map(
        (p) => p.position[0],
      );
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(width(2)).toBeGreaterThan(0.1);
    expect(width(3)).toBeGreaterThan(width(2));
    expect(width(4)).toBeLessThan(width(2));
  });
});

describe("your money", () => {
  it("lies from the smallest to the largest, each card over the one before", () => {
    for (const { states } of games) {
      for (const state of states) {
        const view = viewFor(state, 0);
        const order = moneyOrder(view);
        const values = order.map((c) => c.value ?? 0);
        expect(values).toEqual([...values].sort((a, b) => a - b));
        const shape = koehandelShape(true, view.players.length - 1);
        const poses = koehandelLayout(view, shape);
        for (let i = 1; i < order.length; i++) {
          const a = poses.get(order[i - 1]?.id ?? "") as CardPose;
          const b = poses.get(order[i]?.id ?? "") as CardPose;
          expect(b.position[0]).toBeGreaterThan(a.position[0]);
          expect(b.position[1]).toBeGreaterThan(a.position[1]);
        }
      }
    }
  });
});

describe("stackedLayout", () => {
  it("puts all the cards on the deck and in the bank", () => {
    const view = viewFor(games[2]?.states.at(-2) as GameState, 0);
    const shape = koehandelShape(false, 4);
    for (const place of ["home", "waiting", "game"] as const) {
      const poses = stackedLayout(view, shape, place, false);
      expect(poses.size).toBe(95);
      for (const pose of poses.values()) expect(pose.rotation[1]).toBe(Math.PI);
      const spots = new Set(
        [...poses.values()].map((p) => `${p.position[0]},${p.position[2]}`),
      );
      expect(spots.size).toBe(2);
    }
  });
});
