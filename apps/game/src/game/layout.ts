import type { Card, CardId, CardView, GameView, Suit } from "@lutgarden/engine";
import type { Animal, MoneyValue } from "@lutgarden/koehandel";

export type Vec3 = [number, number, number];

/** What the front of a card shows: a playing card, or one of Koehandel's own cards. */
export type Face = Card | { animal: Animal } | { money: MoneyValue };

/** The kinds of cards in the café. Each kind has its own back. */
export type CardKind = "playing" | "animal" | "money";

/** Where a card should be on the table. Cards animate towards their pose. */
export interface CardPose {
  position: Vec3;
  /** Euler XYZ. A face-up card lying flat is [-π/2, 0, spin]; face down adds π on y. */
  rotation: Vec3;
  /** Null when you can't know it: then both sides show the back. */
  face: Face | null;
  /** Which back it has; a playing card when left out. */
  kind?: CardKind;
  /** Its size next to a playing card in your hand; 1 when left out. */
  scale?: number;
}

export const CARD_WIDTH = 1;
export const CARD_HEIGHT = 1.4;
export const CARD_THICKNESS = 0.012;

const FLAT = -Math.PI / 2;
const STACK_STEP = 0.009;
const STACK_BASE = 0.006;
/** How far your hand leans towards you, so you can read it. */
const HAND_TILT = 0.8;

/**
 * A grandmother's place at the table: her hand fans out around (x, z), turned by `angle`
 * around the vertical axis (0 faces you from across the table; π/2 sits on your left).
 */
export interface Seat {
  x: number;
  z: number;
  angle: number;
  /** The widest her fan of cards may be, and the most room between two cards. */
  width: number;
  step: number;
  /** Where her name goes on the table. */
  tag: [x: number, z: number];
}

/** Where things go on the table. A narrow screen (a phone held upright) packs them closer. */
export interface TableShape {
  drawX: number;
  discardX: number;
  pileZ: number;
  myHandZ: number;
  myHandWidth: number;
  myHandStep: number;
  /** Where the others sit, for one up to four of them, in turn order. */
  seats: readonly (readonly Seat[])[];
  /** The green card mat under the piles and the grandmothers' hands. */
  matWidth: number;
  matDepth: number;
  matZ: number;
}

const WIDE: TableShape = {
  drawX: -1.25,
  discardX: 1.05,
  pileZ: 0.15,
  myHandZ: 2.6,
  myHandWidth: 5.2,
  myHandStep: 0.82,
  seats: [
    [{ x: 0, z: -2.55, angle: 0, width: 3.6, step: 0.5, tag: [0, -1.5] }],
    [
      {
        x: -1.75,
        z: -2.5,
        angle: 0,
        width: 1.9,
        step: 0.32,
        tag: [-1.75, -1.5],
      },
      { x: 1.75, z: -2.5, angle: 0, width: 1.9, step: 0.32, tag: [1.75, -1.5] },
    ],
    // You turn to your left first: one grandmother on each side of the table, one across.
    [
      {
        x: -2.8,
        z: -0.75,
        angle: Math.PI / 2,
        width: 2.0,
        step: 0.32,
        tag: [-2.8, -2.55],
      },
      { x: 0, z: -2.55, angle: 0, width: 2.8, step: 0.42, tag: [0, -1.5] },
      {
        x: 2.8,
        z: -0.75,
        angle: -Math.PI / 2,
        width: 2.0,
        step: 0.32,
        tag: [2.8, -2.55],
      },
    ],
    // With five at the table, two sit across from you.
    [
      {
        x: -2.8,
        z: -0.35,
        angle: Math.PI / 2,
        width: 1.55,
        step: 0.28,
        tag: [-2.95, -2.2],
      },
      {
        x: -1.22,
        z: -2.6,
        angle: 0,
        width: 1.2,
        step: 0.24,
        tag: [-1.22, -1.55],
      },
      {
        x: 1.22,
        z: -2.6,
        angle: 0,
        width: 1.2,
        step: 0.24,
        tag: [1.22, -1.55],
      },
      {
        x: 2.8,
        z: -0.35,
        angle: -Math.PI / 2,
        width: 1.55,
        step: 0.28,
        tag: [2.95, -2.2],
      },
    ],
  ],
  matWidth: 6.9,
  matDepth: 5.3,
  matZ: -0.95,
};

const NARROW: TableShape = {
  drawX: -0.72,
  discardX: 0.68,
  pileZ: 0.1,
  // Just past the mat's near edge, so your hand doesn't cover the draw pile.
  myHandZ: 2.45,
  myHandWidth: 2.3,
  myHandStep: 0.62,
  seats: [
    [{ x: 0, z: -2.05, angle: 0, width: 2.2, step: 0.36, tag: [0, -1.05] }],
    [
      {
        x: -0.95,
        z: -2.0,
        angle: 0,
        width: 0.85,
        step: 0.15,
        tag: [-0.95, -1.0],
      },
      {
        x: 0.95,
        z: -2.0,
        angle: 0,
        width: 0.85,
        step: 0.15,
        tag: [0.95, -1.0],
      },
    ],
    // Too narrow to sit round the table: three small fans side by side across from you.
    [
      {
        x: -1.3,
        z: -1.95,
        angle: 0,
        width: 0.25,
        step: 0.05,
        tag: [-1.3, -1.0],
      },
      { x: 0, z: -2.05, angle: 0, width: 0.25, step: 0.05, tag: [0, -1.1] },
      { x: 1.3, z: -1.95, angle: 0, width: 0.25, step: 0.05, tag: [1.3, -1.0] },
    ],
    // Four of them: the two in the middle sit a little further back, so the names fit.
    [
      {
        x: -1.38,
        z: -1.6,
        angle: 0,
        width: 0.12,
        step: 0.02,
        tag: [-1.42, -0.72],
      },
      {
        x: -0.48,
        z: -2.25,
        angle: 0,
        width: 0.12,
        step: 0.02,
        tag: [-0.48, -1.32],
      },
      {
        x: 0.48,
        z: -2.25,
        angle: 0,
        width: 0.12,
        step: 0.02,
        tag: [0.48, -1.32],
      },
      {
        x: 1.38,
        z: -1.6,
        angle: 0,
        width: 0.12,
        step: 0.02,
        tag: [1.42, -0.72],
      },
    ],
  ],
  matWidth: 3.9,
  matDepth: 4.4,
  matZ: -0.85,
};

/** Below this width-to-height ratio the table uses the narrow shape. */
export const NARROW_ASPECT = 0.85;

export function tableShape(narrow: boolean): TableShape {
  return narrow ? NARROW : WIDE;
}

/** A stable number in [-1, 1] per card, so stacks look a little untidy but don't jump. */
export function jitter(id: CardId, salt = 0): number {
  let hash = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  }
  return ((hash >>> 0) / 4294967295) * 2 - 1;
}

/**
 * The i-th card from the bottom of the face-down stack on the draw pile's spot. The untidiness
 * goes by height, not by card, so a new deck looks exactly like the one it replaces.
 */
export function stackPose(
  shape: TableShape,
  index: number,
  face: Card | null,
): CardPose {
  return {
    position: [shape.drawX, STACK_BASE + index * STACK_STEP, shape.pileZ],
    rotation: [FLAT, Math.PI, jitter(`deck${index}`) * 0.05],
    face,
  };
}

/** The i-th card from the bottom of the discard pile: face up, a little untidy. */
export function discardPose(
  shape: TableShape,
  card: CardView,
  index: number,
): CardPose {
  return {
    position: [
      shape.discardX + jitter(card.id, 1) * 0.08,
      STACK_BASE + index * STACK_STEP,
      shape.pileZ + jitter(card.id, 2) * 0.08,
    ],
    rotation: [FLAT, 0, jitter(card.id) * 0.3],
    face: card.face,
  };
}

/** Red and black suits take turns, so neighbouring suits are easy to tell apart. */
const SUIT_ORDER: Record<Suit, number> = {
  hearts: 0,
  clubs: 1,
  diamonds: 2,
  spades: 3,
};

/**
 * How you sort your hand: by suit ("kleur"), then rank, so straights sit together; or by
 * rank ("waarde"), then suit, so doubles sit together.
 */
export type HandSort = "suit" | "rank";

function bySuit(a: Card, b: Card): number {
  return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || a.rank - b.rank;
}

function byRank(a: Card, b: Card): number {
  return a.rank - b.rank || SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
}

const COMPARE: Record<HandSort, (a: Card, b: Card) => number> = {
  suit: bySuit,
  rank: byRank,
};

/**
 * A player's hand in the order it lies on the table. Your own hand is sorted the way you
 * chose; the grandmothers' cards lie as they got them.
 */
export function handOrder(
  view: GameView,
  player: number,
  sort: HandSort = "suit",
): CardView[] {
  const hand = view.players[player]?.hand ?? [];
  if (player !== view.me) return [...hand];
  const compare = COMPARE[sort];
  return [...hand].sort((a, b) =>
    a.face && b.face ? compare(a.face, b.face) : 0,
  );
}

function fanSpacing(count: number, maxWidth: number, maxStep: number) {
  return count > 1 ? Math.min(maxStep, maxWidth / (count - 1)) : 0;
}

export function layout(
  view: GameView,
  narrow = false,
  sort: HandSort = "suit",
): Map<CardId, CardPose> {
  const shape = tableShape(narrow);
  const poses = new Map<CardId, CardPose>();

  view.drawPile.forEach((card, i) => {
    poses.set(card.id, stackPose(shape, i, card.face));
  });

  view.discardPile.forEach((card, i) => {
    poses.set(card.id, discardPose(shape, card, i));
  });

  const mine = handOrder(view, view.me, sort);
  const step = fanSpacing(mine.length, shape.myHandWidth, shape.myHandStep);
  mine.forEach((card, i) => {
    const offset = i - (mine.length - 1) / 2;
    // As in a real hand, each card lies on top of the one on its left (a little closer to
    // you), so every top-left corner (rank and suit) stays visible. A card that lifts slides
    // up in its own plane (see Card3D), so it never comes in front of its neighbour.
    poses.set(card.id, {
      position: [offset * step, 0.5 + i * 0.004, shape.myHandZ + i * 0.02],
      rotation: [FLAT + HAND_TILT, 0, -offset * 0.045],
      face: card.face,
    });
  });

  for (const [player, seat] of seatsOf(view, shape)) {
    const hand = handOrder(view, player);
    const gap = fanSpacing(hand.length, seat.width, seat.step);
    const cos = Math.cos(seat.angle);
    const sin = Math.sin(seat.angle);
    hand.forEach((card, i) => {
      const offset = i - (hand.length - 1) / 2;
      // The fan as seen from her chair, then turned to where she sits.
      const along = -offset * gap;
      const back = -offset * offset * 0.01;
      const spin = offset * 0.04;
      poses.set(card.id, {
        position: [
          seat.x + along * cos + back * sin,
          STACK_BASE + i * 0.004,
          seat.z - along * sin + back * cos,
        ],
        // Turned face down, the card's own spin runs the other way round.
        rotation: card.face
          ? [FLAT, 0, seat.angle + spin]
          : [FLAT, Math.PI, spin - seat.angle],
        face: card.face,
      });
    });
  }

  return poses;
}

/** Every other player with her seat, in turn order starting left of you. */
export function seatsOf(
  view: GameView,
  shape: TableShape,
): [player: number, seat: Seat][] {
  const count = view.players.length;
  const others = view.players.length - 1;
  const seats = shape.seats[others - 1] ?? shape.seats.at(-1) ?? [];
  const result: [number, Seat][] = [];
  for (let k = 1; k < count; k++) {
    const seat = seats[k - 1];
    if (seat) result.push([(view.me + k) % count, seat]);
  }
  return result;
}

/**
 * The cards fanned out next to the deck on the home screen: the four queens, or whatever is
 * special in the game you are looking at.
 */
export function homeFan(shape: TableShape, faces: readonly Face[]): CardPose[] {
  return faces.map((face, i) => {
    const angle = (i - (faces.length - 1) / 2) * 0.3;
    return {
      position: [
        shape.discardX + 0.15 + Math.sin(angle) * 0.75,
        STACK_BASE + i * 0.006,
        shape.pileZ + 0.2 - Math.cos(angle) * 0.75 + 0.75,
      ],
      rotation: [FLAT, 0, -angle],
      face,
    };
  });
}
