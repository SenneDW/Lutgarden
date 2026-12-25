import type { Card, CardId, Suit } from "@lutgarden/engine";
import type { Animal, MoneyValue } from "@lutgarden/koehandel";
import {
  cardPower,
  isJoker,
  type Card as PlayingCard,
} from "@lutgarden/presidenten";
import {
  gridFor,
  type PileSpot,
  type PotShape,
  potPlace,
  wippenShape,
} from "./wippen/shape";

export type Vec3 = [number, number, number];

/** What the front of a card shows: a playing card or joker, or one of Koehandel's own cards. */
export type Face = PlayingCard | { animal: Animal } | { money: MoneyValue };

/** A playing card on the table: `face` is null when you can't know it. */
export interface TableCard {
  id: CardId;
  face: PlayingCard | null;
}

/**
 * What lies on the table in the games with playing cards: a face-down stack, a face-up pile and
 * the hands. Lutgarde's view is one as it is; Presidenten makes one out of its own.
 */
export interface TablePicture {
  me: number;
  dealer: number;
  players: readonly { hand: readonly TableCard[] }[];
  drawPile: readonly TableCard[];
  discardPile: readonly TableCard[];
  /** Cards on the stack that came out of a hand and are shown on the pile first. */
  shown?: readonly CardId[];
  /** Wippen: the cards that lie open in the middle, each stack at its own place. */
  pot?: readonly PotStack[];
  /** Wippen: the cards each player won, face down. */
  piles?: readonly WonPile[];
  /** Wippen: the first card of the last take, where the card that took it is shown first. */
  onto?: CardId;
}

/** One loose card in the pot, or a build of several. */
export interface PotStack {
  spot: number;
  cards: readonly TableCard[];
}

export interface WonPile {
  cards: readonly TableCard[];
  /** A card for every wip, turned a quarter so everyone can count them. */
  crosswise: readonly CardId[];
}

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
  /**
   * It lies open on the table for you to choose: it rises off the table instead of sliding up out
   * of a hand, and gets a bright edge when you chose it.
   */
  open?: boolean;
}

export const CARD_WIDTH = 1;
export const CARD_HEIGHT = 1.4;
export const CARD_THICKNESS = 0.012;

const FLAT = -Math.PI / 2;
const STACK_STEP = 0.009;
const STACK_BASE = 0.006;
/** How far your hand leans towards you, so you can read it. */
export const HAND_TILT = 0.8;

/**
 * How high the middle of a card in your hand has to be to stay clear of the table. The hand
 * leans, so its cards reach down to the table; one turned by `spin` reaches lower with a corner.
 */
export function handHeight(spin: number): number {
  const reach =
    (CARD_WIDTH * Math.abs(Math.sin(spin)) + CARD_HEIGHT * Math.cos(spin)) / 2;
  return reach * Math.sin(HAND_TILT) + CARD_THICKNESS + 0.01;
}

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
  /** The size of her cards next to yours; 1 when left out. */
  scale?: number;
}

/** Where things go on the table. A smaller screen packs them closer (see TableSize). */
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
  /** Only in Wippen: the open pot, the stock and the cards everyone won. */
  pot?: PotShape;
}

const WIDE: TableShape = {
  drawX: -1.25,
  discardX: 1.05,
  pileZ: 0.15,
  myHandZ: 2.6,
  myHandWidth: 6.2,
  myHandStep: 0.82,
  seats: [
    [{ x: 0, z: -2.55, angle: 0, width: 4.6, step: 0.55, tag: [0, -1.5] }],
    [
      {
        x: -2.3,
        z: -2.5,
        angle: 0,
        width: 2.7,
        step: 0.4,
        tag: [-2.3, -1.5],
      },
      { x: 2.3, z: -2.5, angle: 0, width: 2.7, step: 0.4, tag: [2.3, -1.5] },
    ],
    // You turn to your left first: one grandmother on each side of the table, one across.
    [
      {
        x: -3.6,
        z: -0.75,
        angle: Math.PI / 2,
        width: 2.0,
        step: 0.32,
        tag: [-3.6, -2.55],
      },
      { x: 0, z: -2.55, angle: 0, width: 3.8, step: 0.5, tag: [0, -1.5] },
      {
        x: 3.6,
        z: -0.75,
        angle: -Math.PI / 2,
        width: 2.0,
        step: 0.32,
        tag: [3.6, -2.55],
      },
    ],
    // With five at the table, two sit across from you.
    [
      {
        x: -3.6,
        z: -0.35,
        angle: Math.PI / 2,
        width: 1.55,
        step: 0.28,
        tag: [-3.85, -2.2],
      },
      {
        x: -1.6,
        z: -2.6,
        angle: 0,
        width: 1.7,
        step: 0.32,
        tag: [-1.6, -1.55],
      },
      {
        x: 1.6,
        z: -2.6,
        angle: 0,
        width: 1.7,
        step: 0.32,
        tag: [1.6, -1.55],
      },
      {
        x: 3.6,
        z: -0.35,
        angle: -Math.PI / 2,
        width: 1.55,
        step: 0.28,
        tag: [3.85, -2.2],
      },
    ],
  ],
  // As wide as a computer screen has room for, between the sign and the beer mat.
  matWidth: 9.2,
  matDepth: 5.3,
  matZ: -0.95,
};

/** How much closer everyone sits on the medium table than on the wide one. */
const CLOSER = 0.74;

/** The wide table with everyone closer to the middle, on a smaller mat. */
function closer(shape: TableShape): TableShape {
  const { pot } = shape;
  const pile = (spot: PileSpot) => ({ ...spot, x: spot.x * CLOSER });
  return {
    ...shape,
    myHandWidth: 5.2,
    matWidth: 6.9,
    seats: shape.seats.map((seats) =>
      seats.map((seat) => ({
        ...seat,
        x: seat.x * CLOSER,
        tag: [seat.tag[0] * CLOSER, seat.tag[1]],
        // The fans at the sides run along the table, and that is as deep as ever.
        ...(seat.angle === 0 && {
          width: seat.width * CLOSER,
          step: seat.step * CLOSER,
        }),
      })),
    ),
    ...(pot && {
      pot: { ...pot, stock: pile(pot.stock), piles: pot.piles.map(pile) },
    }),
  };
}

const MEDIUM = closer(WIDE);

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

/**
 * How much of the table fits on the screen: `narrow` on a phone held upright, `wide` on a
 * computer, and `medium` on what's in between, such as a tablet or a small window.
 */
export type TableSize = "narrow" | "medium" | "wide";

/** The wide table comes this close to the sides (px, both together), next to 1.2 × the height. */
const BESIDE_WIDE = 360;

export function sizeFor(width: number, height: number): TableSize {
  if (width / height < NARROW_ASPECT) return "narrow";
  // The table is as large as the height allows, but the sign and the beer mat in the corners are
  // always the same size: on the wide table they need this much room to leave the names free.
  return width - 1.2 * height >= BESIDE_WIDE ? "wide" : "medium";
}

const SHAPES: Record<TableSize, TableShape> = {
  narrow: NARROW,
  medium: MEDIUM,
  wide: WIDE,
};

export function tableShape(size: TableSize): TableShape {
  return SHAPES[size];
}

/** At home the mat only has to hold the deck and the cards beside it; it grows for a game. */
export function homeShape(narrow: boolean): TableShape {
  return narrow ? NARROW : MEDIUM;
}

/** The table as this game sets it. */
export function shapeFor(view: TablePicture, size: TableSize): TableShape {
  if (!view.pot) return tableShape(size);
  const others = view.players.length - 1;
  if (size === "narrow") return wippenShape(NARROW, size, others);
  const shape = wippenShape(WIDE, size, others);
  return size === "medium" ? closer(shape) : shape;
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
  face: PlayingCard | null,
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
  card: TableCard,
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

/** How far each card of a build sticks out from under the next one. */
const BUILD_STEP = 0.15;
/** A build is never wider than this, next to the size of its cards. */
const BUILD_WIDTH = 0.3;

/** A card in the pot. The cards of a build lie on top of each other, a little apart. */
export function potPose(
  pot: PotShape,
  spots: readonly number[],
  stack: PotStack,
  index: number,
): CardPose {
  const grid = gridFor(pot, spots);
  const { x, z } = potPlace(pot, grid, stack.spot);
  const card = stack.cards[index];
  const last = stack.cards.length - 1;
  const step = fanSpacing(stack.cards.length, BUILD_WIDTH, BUILD_STEP);
  const offset = (index - last / 2) * step * grid.scale;
  const id = card?.id ?? "";
  return {
    position: [
      x + offset + jitter(id, 1) * 0.015,
      STACK_BASE + index * STACK_STEP,
      z + offset * 0.5 + jitter(id, 2) * 0.015,
    ],
    rotation: [FLAT, 0, jitter(id) * 0.05],
    face: card?.face ?? null,
    scale: grid.scale,
    open: true,
  };
}

/** The i-th card from the bottom of the stock or of a pile of won cards. */
export function pilePose(
  spot: PileSpot,
  index: number,
  face: PlayingCard | null,
  crosswise = false,
): CardPose {
  const turn = crosswise ? Math.PI / 2 : 0;
  return {
    position: [spot.x, STACK_BASE + index * STACK_STEP * spot.scale, spot.z],
    rotation: [
      FLAT,
      Math.PI,
      turn - spot.angle + jitter(`pile${index}`) * 0.05,
    ],
    face,
    scale: spot.scale,
  };
}

/** The stock and the open cards of Wippen, and what everyone won. */
function layPot(
  view: TablePicture,
  pot: PotShape,
  poses: Map<CardId, CardPose>,
): void {
  view.drawPile.forEach((card, i) => {
    poses.set(card.id, pilePose(pot.stock, i, card.face));
  });
  const stacks = view.pot ?? [];
  const spots = stacks.map((s) => s.spot);
  for (const stack of stacks) {
    stack.cards.forEach((card, i) => {
      poses.set(card.id, potPose(pot, spots, stack, i));
    });
  }
  const count = view.players.length;
  view.piles?.forEach(({ cards, crosswise }, player) => {
    const spot = pot.piles[(player - view.me + count) % count];
    if (!spot) return;
    cards.forEach((card, i) => {
      const turned = crosswise.includes(card.id);
      poses.set(card.id, pilePose(spot, i, card.face, turned));
    });
  });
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
 * rank ("waarde"), then suit, so doubles sit together. Presidenten has its own order of ranks
 * ("power"), and there your cards lie as you got them ("dealt") until you sort them.
 */
export type HandSort = "suit" | "rank" | "power" | "dealt";

function bySuit(a: Card, b: Card): number {
  return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || a.rank - b.rank;
}

function byRank(a: Card, b: Card): number {
  return a.rank - b.rank || SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
}

/** Presidenten's order: 3 lowest, then up to the ace, the wild 2s and the jokers at the end. */
function byPower(a: PlayingCard, b: PlayingCard): number {
  const steps = cardPower(a) - cardPower(b);
  if (steps !== 0 || isJoker(a) || isJoker(b)) return steps;
  return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
}

const COMPARE = { suit: bySuit, rank: byRank };

function compareFaces(
  a: PlayingCard,
  b: PlayingCard,
  sort: Exclude<HandSort, "dealt">,
): number {
  // Only Presidenten has jokers, and it always sorts by power.
  if (sort === "power" || isJoker(a) || isJoker(b)) return byPower(a, b);
  return COMPARE[sort](a, b);
}

/**
 * A player's hand in the order it lies on the table. Your own hand is sorted the way you
 * chose; the grandmothers' cards lie as they got them.
 */
export function handOrder(
  view: TablePicture,
  player: number,
  sort: HandSort = "suit",
): TableCard[] {
  const hand = view.players[player]?.hand ?? [];
  if (player !== view.me || sort === "dealt") return [...hand];
  return [...hand].sort((a, b) =>
    a.face && b.face ? compareFaces(a.face, b.face, sort) : 0,
  );
}

function fanSpacing(count: number, maxWidth: number, maxStep: number) {
  return count > 1 ? Math.min(maxStep, maxWidth / (count - 1)) : 0;
}

export function layout(
  view: TablePicture,
  size: TableSize = "wide",
  sort: HandSort = "suit",
): Map<CardId, CardPose> {
  const shape = shapeFor(view, size);
  const poses = new Map<CardId, CardPose>();

  if (shape.pot) {
    layPot(view, shape.pot, poses);
  } else {
    view.drawPile.forEach((card, i) => {
      poses.set(card.id, stackPose(shape, i, card.face));
    });
  }

  view.discardPile.forEach((card, i) => {
    poses.set(card.id, discardPose(shape, card, i));
  });

  const mine = handOrder(view, view.me, sort);
  const step = fanSpacing(mine.length, shape.myHandWidth, shape.myHandStep);
  const spin = 0.045;
  const height = handHeight(((mine.length - 1) / 2) * spin);
  mine.forEach((card, i) => {
    const offset = i - (mine.length - 1) / 2;
    // As in a real hand, each card lies on top of the one on its left (a little closer to
    // you), so every top-left corner (rank and suit) stays visible. A card that lifts slides
    // up in its own plane (see Card3D), so it never comes in front of its neighbour.
    poses.set(card.id, {
      position: [offset * step, height + i * 0.004, shape.myHandZ + i * 0.02],
      rotation: [FLAT + HAND_TILT, 0, -offset * spin],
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
        scale: seat.scale,
      });
    });
  }

  return poses;
}

/** Every other player with her seat, in turn order starting left of you. */
export function seatsOf(
  view: TablePicture,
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
