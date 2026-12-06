import type { Card, CardId, CardView, GameView, Suit } from "@lutgarden/engine";

export type Vec3 = [number, number, number];

/** Where a card should be on the table. Cards animate towards their pose. */
export interface CardPose {
  position: Vec3;
  /** Euler XYZ. A face-up card lying flat is [-π/2, 0, spin]; face down adds π on y. */
  rotation: Vec3;
  face: Card | null;
}

export const CARD_WIDTH = 1;
export const CARD_HEIGHT = 1.4;
export const CARD_THICKNESS = 0.012;

const FLAT = -Math.PI / 2;
const STACK_STEP = 0.009;
/** How far your hand leans towards you, so you can read it. */
const HAND_TILT = 0.8;

/** Where things go on the table. A narrow screen (a phone held upright) packs them closer. */
interface TableShape {
  drawX: number;
  discardX: number;
  pileZ: number;
  myHandZ: number;
  myHandWidth: number;
  myHandStep: number;
  opponentZ: number;
  opponentWidth: number;
  opponentStep: number;
}

const WIDE: TableShape = {
  drawX: -1.25,
  discardX: 1.05,
  pileZ: 0.15,
  myHandZ: 2.6,
  myHandWidth: 5.2,
  myHandStep: 0.82,
  opponentZ: -2.55,
  opponentWidth: 3.6,
  opponentStep: 0.5,
};

const NARROW: TableShape = {
  drawX: -0.72,
  discardX: 0.68,
  pileZ: 0.1,
  myHandZ: 1.95,
  myHandWidth: 2.3,
  myHandStep: 0.62,
  opponentZ: -2.05,
  opponentWidth: 2.2,
  opponentStep: 0.36,
};

/** Below this width-to-height ratio the table uses the narrow shape. */
export const NARROW_ASPECT = 0.85;

/** A stable number in [-1, 1] per card, so stacks look a little untidy but don't jump. */
export function jitter(id: CardId, salt = 0): number {
  let hash = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  }
  return ((hash >>> 0) / 4294967295) * 2 - 1;
}

/** Red and black suits take turns, so neighbouring suits are easy to tell apart. */
const SUIT_ORDER: Record<Suit, number> = {
  hearts: 0,
  clubs: 1,
  diamonds: 2,
  spades: 3,
};

function byHandOrder(a: CardView, b: CardView): number {
  if (!a.face || !b.face) return 0;
  return (
    SUIT_ORDER[a.face.suit] - SUIT_ORDER[b.face.suit] ||
    a.face.rank - b.face.rank
  );
}

function fanSpacing(count: number, maxWidth: number, maxStep: number) {
  return count > 1 ? Math.min(maxStep, maxWidth / (count - 1)) : 0;
}

export function layout(view: GameView, narrow = false): Map<CardId, CardPose> {
  const shape = narrow ? NARROW : WIDE;
  const poses = new Map<CardId, CardPose>();

  view.drawPile.forEach((card, i) => {
    poses.set(card.id, {
      position: [shape.drawX, 0.006 + i * STACK_STEP, shape.pileZ],
      rotation: [FLAT, Math.PI, jitter(card.id) * 0.05],
      face: card.face,
    });
  });

  view.discardPile.forEach((card, i) => {
    poses.set(card.id, {
      position: [
        shape.discardX + jitter(card.id, 1) * 0.08,
        0.006 + i * STACK_STEP,
        shape.pileZ + jitter(card.id, 2) * 0.08,
      ],
      rotation: [FLAT, 0, jitter(card.id) * 0.3],
      face: card.face,
    });
  });

  // Your hand is sorted by suit, then rank, so straights and doubles are easy to spot.
  const mine = [...(view.players[view.me]?.hand ?? [])].sort(byHandOrder);
  const step = fanSpacing(mine.length, shape.myHandWidth, shape.myHandStep);
  mine.forEach((card, i) => {
    const offset = i - (mine.length - 1) / 2;
    // Each card sits a little closer to you than the one on its left, so every top-left
    // corner (rank and suit) stays visible.
    poses.set(card.id, {
      position: [offset * step, 0.5 + i * 0.004, shape.myHandZ + i * 0.02],
      rotation: [FLAT + HAND_TILT, 0, -offset * 0.045],
      face: card.face,
    });
  });

  const opponents = view.players.filter((_, i) => i !== view.me);
  opponents.forEach((player, p) => {
    const centre =
      (p - (opponents.length - 1) / 2) * (shape.opponentWidth + 0.4);
    const gap = fanSpacing(
      player.hand.length,
      shape.opponentWidth,
      shape.opponentStep,
    );
    player.hand.forEach((card, i) => {
      const offset = i - (player.hand.length - 1) / 2;
      poses.set(card.id, {
        position: [
          centre - offset * gap,
          0.006 + i * 0.004,
          shape.opponentZ - offset * offset * 0.01,
        ],
        rotation: [FLAT, card.face ? 0 : Math.PI, offset * 0.04],
        face: card.face,
      });
    });
  });

  return poses;
}
