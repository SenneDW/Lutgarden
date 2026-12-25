import type { Seat, TableShape, TableSize, Vec3 } from "../layout";

/**
 * Where things go on the table in Wippen: the pot spread out in the middle, the stock and your own
 * cards in the near corners, and a small pile of won cards next to every other player.
 */

/** A pile of cards lying face down: its middle, its size next to a hand card, and its turn. */
export interface PileSpot {
  x: number;
  z: number;
  scale: number;
  angle: number;
}

/** The pot as a grid. A fuller pot needs more places, with smaller cards. */
export interface PotGrid {
  columns: number;
  rows: number;
  scale: number;
  stepX: number;
  stepZ: number;
}

export interface PotShape {
  x: number;
  z: number;
  /** From the roomiest to the one with the most places. */
  grids: readonly PotGrid[];
  stock: PileSpot;
  /** The cards everyone won: yours first, then the others from your left. */
  piles: readonly PileSpot[];
}

const FLAT = { angle: 0 } as const;
const LEFT = Math.PI / 2;
const RIGHT = -Math.PI / 2;

const WIDE_GRIDS: readonly PotGrid[] = [
  { columns: 6, rows: 2, scale: 0.9, stepX: 1, stepZ: 1.36 },
  { columns: 7, rows: 3, scale: 0.62, stepX: 0.82, stepZ: 0.93 },
];
const MEDIUM_GRIDS: readonly PotGrid[] = [
  { columns: 4, rows: 2, scale: 0.9, stepX: 1, stepZ: 1.36 },
  { columns: 5, rows: 3, scale: 0.62, stepX: 0.8, stepZ: 0.93 },
  { columns: 7, rows: 3, scale: 0.5, stepX: 0.57, stepZ: 0.9 },
];
const NARROW_GRIDS: readonly PotGrid[] = [
  { columns: 4, rows: 2, scale: 0.74, stepX: 0.88, stepZ: 1.14 },
  { columns: 4, rows: 3, scale: 0.64, stepX: 0.88, stepZ: 0.94 },
  { columns: 5, rows: 3, scale: 0.54, stepX: 0.71, stepZ: 0.9 },
  { columns: 7, rows: 3, scale: 0.44, stepX: 0.5, stepZ: 0.9 },
];
const GRIDS: Record<TableSize, readonly PotGrid[]> = {
  narrow: NARROW_GRIDS,
  medium: MEDIUM_GRIDS,
  wide: WIDE_GRIDS,
};

/** The most places the pot has: more than can ever lie there with four players. */
export const MOST_SPOTS = 21;

interface Around {
  seats: readonly Seat[];
  piles: readonly PileSpot[];
}

const across = (x: number, tag: [number, number]): Seat => ({
  x,
  z: -2.6,
  angle: 0,
  width: 1.26,
  step: 0.42,
  tag,
});

/** With one, two or three others at the table. */
const WIDE: readonly Around[] = [
  {
    seats: [across(-0.5, [-0.5, -1.76])],
    piles: [{ x: 1.3, z: -2.6, scale: 0.6, ...FLAT }],
  },
  {
    seats: [across(-2.45, [-2.45, -1.76]), across(1.6, [1.6, -1.76])],
    piles: [
      { x: -0.65, z: -2.6, scale: 0.6, ...FLAT },
      { x: 3.4, z: -2.6, scale: 0.6, ...FLAT },
    ],
  },
  {
    seats: [
      {
        x: -3.72,
        z: -1.45,
        angle: LEFT,
        width: 0.72,
        step: 0.24,
        tag: [-3.58, -2.75],
      },
      across(-0.5, [-0.5, -1.76]),
      {
        x: 3.72,
        z: -1.45,
        angle: RIGHT,
        width: 0.72,
        step: 0.24,
        tag: [3.58, -2.75],
      },
    ],
    piles: [
      { x: -3.9, z: -0.1, scale: 0.55, angle: LEFT },
      { x: 1.3, z: -2.6, scale: 0.6, ...FLAT },
      { x: 3.9, z: -0.1, scale: 0.55, angle: RIGHT },
    ],
  },
];

/** On a phone they all sit across from you, with small cards. */
const small = (x: number, scale: number, step: number, tag: number): Seat => ({
  x,
  z: -2.3,
  angle: 0,
  width: step * 3,
  step,
  scale,
  tag: [tag, -1.72],
});

const won = (x: number, scale: number): PileSpot => ({
  x,
  z: -2.3,
  scale,
  ...FLAT,
});

const NARROW: readonly Around[] = [
  { seats: [small(-0.3, 0.64, 0.25, -0.1)], piles: [won(0.9, 0.5)] },
  {
    seats: [small(-1.22, 0.6, 0.12, -0.95), small(0.62, 0.6, 0.12, 0.95)],
    piles: [won(-0.4, 0.44), won(1.44, 0.44)],
  },
  {
    seats: [
      small(-1.42, 0.52, 0.05, -1.2),
      small(-0.2, 0.52, 0.05, 0),
      small(1.02, 0.52, 0.05, 1.2),
    ],
    piles: [won(-0.86, 0.36), won(0.36, 0.36), won(1.58, 0.36)],
  },
];

/** A phone held upright has room below the pot rather than beside it: a narrow, deep mat. */
const NARROW_MAT = {
  matWidth: 3.7,
  matDepth: 5.15,
  matZ: -0.375,
  myHandZ: 2.85,
  myHandWidth: 1.5,
  myHandStep: 0.5,
};

/** The table `base` set for Wippen, with this many others at it. */
export function wippenShape(
  base: TableShape,
  size: TableSize,
  others: number,
): TableShape & { pot: PotShape } {
  const narrow = size === "narrow";
  const around = narrow ? NARROW : WIDE;
  const set = (around[others - 1] ?? around.at(-1)) as Around;
  const corner = narrow
    ? { x: 1.52, z: 1.84, scale: 0.42 }
    : { x: 3.85, z: 0.93, scale: 0.86 };
  return {
    ...base,
    ...(narrow ? NARROW_MAT : {}),
    seats: around.map((a) => a.seats),
    pot: {
      x: 0,
      z: narrow ? 0.08 : 0.13,
      grids: GRIDS[size],
      stock: { ...corner, x: -corner.x, angle: 0 },
      piles: [{ ...corner, angle: 0 }, ...set.piles],
    },
  };
}

/** What has to be on a phone's screen: the mat, and your hand below it. */
export function potFrame(shape: TableShape): Vec3[] {
  const { matWidth, matDepth, matZ, myHandZ } = shape;
  const x = matWidth / 2;
  const corners = [-x, x].flatMap((side): Vec3[] => [
    [side, 0, matZ - matDepth / 2],
    [side, 0, matZ + matDepth / 2],
  ]);
  return [...corners, [0, 0, myHandZ + 0.7]];
}

/** The grid that has all these places; the same one as long as the pot doesn't grow past it. */
export function gridFor(pot: PotShape, spots: readonly number[]): PotGrid {
  const needed = Math.max(0, ...spots) + 1;
  return (pot.grids.find((g) => g.columns * g.rows >= needed) ??
    pot.grids.at(-1)) as PotGrid;
}

/** The middle of a place in the pot. The first places are in the middle of the table. */
export function potPlace(
  pot: PotShape,
  grid: PotGrid,
  spot: number,
): { x: number; z: number } {
  const { columns, rows, stepX, stepZ } = grid;
  const cells = Array.from({ length: columns * rows }, (_, i) => ({
    x: ((i % columns) - (columns - 1) / 2) * stepX,
    z: (Math.floor(i / columns) - (rows - 1) / 2) * stepZ,
  }));
  // A stable sort: from the middle outwards, and otherwise from left to right.
  cells.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  const cell = cells[spot % cells.length] ?? { x: 0, z: 0 };
  return { x: pot.x + cell.x, z: pot.z + cell.z };
}
