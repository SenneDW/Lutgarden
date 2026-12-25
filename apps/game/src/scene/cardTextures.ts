import { type Card, isRed, type Rank, type Suit } from "@lutgarden/engine";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { RANK_LABELS } from "../game/cardNames";
import type { CardKind, Face } from "../game/layout";
import { drawCourtFigure } from "./courtFigures";
import {
  drawAnimalBack,
  drawAnimalCard,
  drawMoneyBack,
  drawMoneyCard,
} from "./koehandel/art";

/**
 * Everything on the table drawn on a canvas, in the style of an old café deck: cream card
 * stock, brick red and dark brown ink, a maroon lattice back, a wooden table and a green
 * card mat. No image files needed.
 */
const WIDTH = 512;
const HEIGHT = Math.round(WIDTH * 1.4);
const MID_Y = HEIGHT / 2;

const PAPER = "#f6eedb";
const PAPER_EDGE = "#bfae8a";
const COURT_PAPER = "#efe3c6";
const RED = "#a33a2c";
const INK = "#221a14";
const MAROON = "#6e2f22";
const CREAM = "#f1e7d2";
const SERIF = 'Alegreya, Georgia, "Times New Roman", serif';

function suitColor(suit: Suit): string {
  return isRed(suit) ? RED : INK;
}

function canvas(
  width = WIDTH,
  height = HEIGHT,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  const ctx = el.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available");
  return [el, ctx];
}

/** A small seeded random generator, so the grain on the cards is the same every time. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Speckles and a slightly darker rim, like card stock that has been played with for years. */
function ageing(ctx: CanvasRenderingContext2D, seed: number) {
  const rnd = random(seed);
  ctx.save();
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle =
      rnd() < 0.6 ? "rgba(90, 60, 30, 0.05)" : "rgba(255, 255, 255, 0.08)";
    const size = 1 + rnd() * 2.2;
    ctx.fillRect(rnd() * WIDTH, rnd() * HEIGHT, size, size);
  }
  const rim = ctx.createRadialGradient(
    WIDTH / 2,
    MID_Y,
    HEIGHT * 0.3,
    WIDTH / 2,
    MID_Y,
    HEIGHT * 0.72,
  );
  rim.addColorStop(0, "rgba(140, 105, 60, 0)");
  rim.addColorStop(1, "rgba(140, 105, 60, 0.16)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.restore();
}

/**
 * Use on top of a finished card: years of play at a café table. The edges are rubbed brown and
 * chipped pale, the corners are dirty where thumbs hold the card, there is a smudge here and
 * there, and many cards have a crease. Strong enough to see at the size a card is played.
 * Different per card.
 */
function wear(ctx: CanvasRenderingContext2D, seed: number) {
  const rnd = random(seed * 31 + 5);
  ctx.save();

  // Dirty corners, where the card is held.
  for (const [x, y] of [
    [0, 0],
    [WIDTH, 0],
    [0, HEIGHT],
    [WIDTH, HEIGHT],
  ] as const) {
    const grime = ctx.createRadialGradient(x, y, 0, x, y, 160 + rnd() * 70);
    grime.addColorStop(0, `rgba(110, 78, 40, ${0.13 + rnd() * 0.06})`);
    grime.addColorStop(1, "rgba(110, 78, 40, 0)");
    ctx.fillStyle = grime;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  // A brown, uneven rim where the edges have rubbed against the deck and the table.
  const edge = (along: number, depth: number, size: number, side: number) => {
    if (side === 0) return [along * WIDTH, depth, size];
    if (side === 1) return [along * WIDTH, HEIGHT - depth, size];
    if (side === 2) return [depth, along * HEIGHT, size];
    return [WIDTH - depth, along * HEIGHT, size];
  };
  for (let i = 0; i < 450; i++) {
    const [x, y, r] = edge(rnd(), rnd() ** 2 * 22, 3 + rnd() * 9, i % 4) as [
      number,
      number,
      number,
    ];
    ctx.fillStyle = `rgba(120, 88, 50, ${0.03 + rnd() * 0.06})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pale chips where the surface has worn off, most of them near the corners.
  for (let i = 0; i < 80; i++) {
    const along =
      rnd() < 0.6 ? (rnd() < 0.5 ? rnd() ** 2 : 1 - rnd() ** 2) : rnd();
    const [x, y, r] = edge(
      along,
      rnd() ** 2 * 10,
      1.5 + rnd() * 3.5,
      i % 4,
    ) as [number, number, number];
    ctx.fillStyle = `rgba(255, 253, 244, ${0.3 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (1 + rnd() * 2), r, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // A smudge or two: a grubby thumb, a drop of beer.
  const smudges = Math.floor(rnd() * 2);
  for (let i = 0; i < smudges; i++) {
    const x = WIDTH * (0.15 + rnd() * 0.7);
    const y = HEIGHT * (0.1 + rnd() * 0.8);
    const r = 35 + rnd() * 55;
    const smudge = ctx.createRadialGradient(x, y, 0, x, y, r);
    smudge.addColorStop(0, `rgba(120, 90, 50, ${0.06 + rnd() * 0.05})`);
    smudge.addColorStop(1, "rgba(120, 90, 50, 0)");
    ctx.fillStyle = smudge;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Sometimes a crease: a dark fold line with a pale ridge beside it.
  if (rnd() < 0.4) {
    const fromLeft = rnd() < 0.5;
    const y1 = HEIGHT * (0.15 + rnd() * 0.7);
    const y2 = y1 + (rnd() - 0.5) * HEIGHT * 0.5;
    const x1 = fromLeft ? 0 : WIDTH * (0.2 + rnd() * 0.3);
    const x2 = fromLeft ? WIDTH * (0.5 + rnd() * 0.5) : WIDTH;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(85, 60, 35, 0.18)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 253, 244, 0.3)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 3.5);
    ctx.lineTo(x2, y2 + 3.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** Suit symbols in a unit box (-0.5…0.5), drawn at a given centre and height. */
function suitPath(ctx: CanvasRenderingContext2D, suit: Suit) {
  ctx.beginPath();
  switch (suit) {
    case "hearts":
      ctx.moveTo(0, 0.48);
      ctx.bezierCurveTo(-0.08, 0.36, -0.5, 0.12, -0.5, -0.18);
      ctx.bezierCurveTo(-0.5, -0.38, -0.36, -0.5, -0.24, -0.5);
      ctx.bezierCurveTo(-0.1, -0.5, -0.02, -0.42, 0, -0.3);
      ctx.bezierCurveTo(0.02, -0.42, 0.1, -0.5, 0.24, -0.5);
      ctx.bezierCurveTo(0.36, -0.5, 0.5, -0.38, 0.5, -0.18);
      ctx.bezierCurveTo(0.5, 0.12, 0.08, 0.36, 0, 0.48);
      break;
    case "diamonds":
      ctx.moveTo(0, -0.5);
      ctx.quadraticCurveTo(0.18, -0.2, 0.38, 0);
      ctx.quadraticCurveTo(0.18, 0.2, 0, 0.5);
      ctx.quadraticCurveTo(-0.18, 0.2, -0.38, 0);
      ctx.quadraticCurveTo(-0.18, -0.2, 0, -0.5);
      break;
    case "spades":
      ctx.moveTo(0, -0.5);
      ctx.bezierCurveTo(-0.08, -0.36, -0.5, -0.12, -0.5, 0.12);
      ctx.bezierCurveTo(-0.5, 0.3, -0.36, 0.38, -0.24, 0.38);
      ctx.bezierCurveTo(-0.13, 0.38, -0.05, 0.32, -0.03, 0.24);
      ctx.quadraticCurveTo(-0.05, 0.42, -0.18, 0.5);
      ctx.lineTo(0.18, 0.5);
      ctx.quadraticCurveTo(0.05, 0.42, 0.03, 0.24);
      ctx.bezierCurveTo(0.05, 0.32, 0.13, 0.38, 0.24, 0.38);
      ctx.bezierCurveTo(0.36, 0.38, 0.5, 0.3, 0.5, 0.12);
      ctx.bezierCurveTo(0.5, -0.12, 0.08, -0.36, 0, -0.5);
      break;
    case "clubs":
      ctx.arc(0, -0.25, 0.23, 0, Math.PI * 2);
      ctx.moveTo(-0.02, 0.1);
      ctx.arc(-0.25, 0.1, 0.23, 0, Math.PI * 2);
      ctx.moveTo(0.48, 0.1);
      ctx.arc(0.25, 0.1, 0.23, 0, Math.PI * 2);
      ctx.moveTo(-0.1, -0.05);
      ctx.lineTo(0.1, -0.05);
      ctx.lineTo(0.1, 0.15);
      ctx.lineTo(-0.1, 0.15);
      ctx.closePath();
      ctx.moveTo(-0.04, 0.12);
      ctx.quadraticCurveTo(-0.05, 0.4, -0.18, 0.5);
      ctx.lineTo(0.18, 0.5);
      ctx.quadraticCurveTo(0.05, 0.4, 0.04, 0.12);
      ctx.closePath();
      break;
  }
}

function drawPip(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  cx: number,
  cy: number,
  size: number,
  upsideDown = false,
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (upsideDown) ctx.rotate(Math.PI);
  ctx.scale(size, size);
  ctx.fillStyle = suitColor(suit);
  suitPath(ctx, suit);
  ctx.fill("nonzero");
  ctx.restore();
}

/** Rank and small suit in the top-left corner; the caller rotates for the bottom-right. */
function drawIndex(ctx: CanvasRenderingContext2D, card: Card) {
  const label = RANK_LABELS[card.rank];
  ctx.save();
  ctx.fillStyle = suitColor(card.suit);
  ctx.font = `700 84px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.translate(58, 96);
  if (label.length > 1) ctx.scale(0.74, 1);
  ctx.fillText(label, 0, 0);
  ctx.restore();
  drawPip(ctx, card.suit, 58, 136, 46);
}

const COLUMNS = { left: 152, centre: WIDTH / 2, right: WIDTH - 152 };
const ROW_TOP = 150;
const ROW_BOTTOM = HEIGHT - 150;
const ROW_STEP = (ROW_BOTTOM - ROW_TOP) / 3;
const ROWS4 = [0, 1, 2, 3].map((i) => ROW_TOP + i * ROW_STEP);
const ROW_UPPER = (ROW_TOP + MID_Y) / 2;
const ROW_LOWER = (ROW_BOTTOM + MID_Y) / 2;

/** The traditional pip positions for 2 to 10, as [x, y] on the card. */
function pipLayout(rank: Rank): [number, number][] {
  const { left: l, centre: c, right: r } = COLUMNS;
  const sides = (rows: number[]) =>
    rows.flatMap((y): [number, number][] => [
      [l, y],
      [r, y],
    ]);
  const [r0, r1, r2, r3] = ROWS4 as [number, number, number, number];

  switch (rank) {
    case 2:
      return [
        [c, ROW_TOP],
        [c, ROW_BOTTOM],
      ];
    case 3:
      return [
        [c, ROW_TOP],
        [c, MID_Y],
        [c, ROW_BOTTOM],
      ];
    case 4:
      return sides([ROW_TOP, ROW_BOTTOM]);
    case 5:
      return [...sides([ROW_TOP, ROW_BOTTOM]), [c, MID_Y]];
    case 6:
      return sides([ROW_TOP, MID_Y, ROW_BOTTOM]);
    case 7:
      return [...sides([ROW_TOP, MID_Y, ROW_BOTTOM]), [c, ROW_UPPER]];
    case 8:
      return [
        ...sides([ROW_TOP, MID_Y, ROW_BOTTOM]),
        [c, ROW_UPPER],
        [c, ROW_LOWER],
      ];
    case 9:
      return [...sides([r0, r1, r2, r3]), [c, MID_Y]];
    case 10:
      return [
        ...sides([r0, r1, r2, r3]),
        [c, (r0 + r1) / 2],
        [c, (r2 + r3) / 2],
      ];
    default:
      return [];
  }
}

const FRAME = { x: 102, y: 88, w: WIDTH - 204, h: HEIGHT - 176 };

/** Top half of a court card: the figure with its suit. Drawn twice for the two heads. */
function drawCourtHalf(ctx: CanvasRenderingContext2D, card: Card) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(FRAME.x, FRAME.y, FRAME.w, MID_Y - FRAME.y);
  ctx.clip();
  ctx.translate(FRAME.x, FRAME.y);
  drawCourtFigure(ctx, card, FRAME.w, MID_Y - FRAME.y);
  ctx.restore();
  drawPip(ctx, card.suit, FRAME.x + 32, FRAME.y + 36, 32);
}

function drawCourt(ctx: CanvasRenderingContext2D, card: Card) {
  const color = suitColor(card.suit);
  ctx.save();
  ctx.fillStyle = COURT_PAPER;
  ctx.beginPath();
  ctx.roundRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h, 10);
  ctx.fill();
  ctx.restore();

  drawCourtHalf(ctx, card);
  ctx.save();
  ctx.translate(WIDTH, HEIGHT);
  ctx.rotate(Math.PI);
  drawCourtHalf(ctx, card);
  ctx.restore();

  // The frame and the line between the two halves go on top of the figures.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h, 10);
  ctx.lineWidth = 5;
  ctx.strokeStyle = color;
  ctx.stroke();

  // A thin line with a small diamond where the two halves meet.
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(FRAME.x, MID_Y);
  ctx.lineTo(FRAME.x + FRAME.w, MID_Y);
  ctx.stroke();
  ctx.fillStyle = COURT_PAPER;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2, MID_Y - 16);
  ctx.lineTo(WIDTH / 2 + 12, MID_Y);
  ctx.lineTo(WIDTH / 2, MID_Y + 16);
  ctx.lineTo(WIDTH / 2 - 12, MID_Y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawAce(ctx: CanvasRenderingContext2D, card: Card) {
  ctx.save();
  ctx.strokeStyle = suitColor(card.suit);
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(WIDTH / 2, MID_Y, 168, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WIDTH / 2, MID_Y, 156, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawPip(ctx, card.suit, WIDTH / 2, MID_Y, card.suit === "spades" ? 240 : 190);
}

function texture(el: HTMLCanvasElement): CanvasTexture {
  const tex = new CanvasTexture(el);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Draws one card face onto a canvas. Exported so a card can be drawn outside the 3D view. */
export function drawFace(ctx: CanvasRenderingContext2D, card: Card) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ageing(ctx, card.rank * 7 + card.suit.length);
  ctx.strokeStyle = PAPER_EDGE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(9, 9, WIDTH - 18, HEIGHT - 18, 30);
  ctx.stroke();

  drawIndex(ctx, card);
  ctx.save();
  ctx.translate(WIDTH, HEIGHT);
  ctx.rotate(Math.PI);
  drawIndex(ctx, card);
  ctx.restore();

  if (card.rank >= 11) {
    drawCourt(ctx, card);
  } else if (card.rank === 1) {
    drawAce(ctx, card);
  } else {
    for (const [x, y] of pipLayout(card.rank)) {
      drawPip(ctx, card.suit, x, y, 96, y > MID_Y + 1);
    }
  }
  wear(ctx, card.rank * 4 + card.suit.charCodeAt(0));
}

const faceCache = new Map<string, CanvasTexture>();

/** Names what a card shows: two cards with the same key look the same. */
export function faceKey(face: Face): string {
  if ("animal" in face) return face.animal;
  if ("money" in face) return `money-${face.money}`;
  return `${face.suit}-${face.rank}`;
}

export function faceTexture(face: Face): CanvasTexture {
  const key = faceKey(face);
  const cached = faceCache.get(key);
  if (cached) return cached;
  const [el, ctx] = canvas();
  if ("animal" in face) drawAnimalCard(ctx, face.animal);
  else if ("money" in face) drawMoneyCard(ctx, face.money);
  else drawFace(ctx, face);
  const tex = texture(el);
  faceCache.set(key, tex);
  return tex;
}

const DRAW_BACK: Record<CardKind, (ctx: CanvasRenderingContext2D) => void> = {
  playing: drawPlayingBack,
  animal: drawAnimalBack,
  money: drawMoneyBack,
};

const backCache = new Map<CardKind, CanvasTexture>();

/** The back of a kind of cards. */
export function backTexture(kind: CardKind = "playing"): CanvasTexture {
  const cached = backCache.get(kind);
  if (cached) return cached;
  const [el, ctx] = canvas();
  DRAW_BACK[kind](ctx);
  const tex = texture(el);
  backCache.set(kind, tex);
  return tex;
}

/** The back of a playing card: a cream border around a maroon field with a cream lattice. */
function drawPlayingBack(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ageing(ctx, 99);

  const inset = 34;
  ctx.fillStyle = MAROON;
  ctx.beginPath();
  ctx.roundRect(inset, inset, WIDTH - inset * 2, HEIGHT - inset * 2, 18);
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(241, 231, 210, 0.5)";
  ctx.lineWidth = 5;
  for (let d = -HEIGHT; d < WIDTH + HEIGHT; d += 38) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + HEIGHT, HEIGHT);
    ctx.moveTo(d, HEIGHT);
    ctx.lineTo(d + HEIGHT, 0);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(54, 54, WIDTH - 108, HEIGHT - 108, 10);
  ctx.stroke();

  // A small diamond in the middle breaks the pattern, like on old café decks.
  ctx.fillStyle = MAROON;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2, MID_Y - 62);
  ctx.lineTo(WIDTH / 2 + 42, MID_Y);
  ctx.lineTo(WIDTH / 2, MID_Y + 62);
  ctx.lineTo(WIDTH / 2 - 42, MID_Y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  wear(ctx, 99);
}

/**
 * Narrow varnished floorboards in warm amber, the old wooden floor of a pub. Each board has
 * its own shade, long grain, a seam on both sides and a joint where two boards meet.
 */
export function floorTexture(): CanvasTexture {
  const size = 1024;
  const boards = 12;
  const board = size / boards;
  const rnd = random(7);
  const [el, ctx] = canvas(size, size);

  for (let b = 0; b < boards; b++) {
    const x = b * board;
    ctx.fillStyle = `hsl(${30 + rnd() * 6} 40% ${30 + rnd() * 9}%)`;
    ctx.fillRect(x, 0, board, size);

    // Grain: long, gently wavy lines along the board.
    for (let g = 0; g < 18; g++) {
      const gx = x + rnd() * board;
      const wave = 1 + rnd() * 3;
      const phase = rnd() * Math.PI * 2;
      ctx.strokeStyle =
        rnd() < 0.7
          ? `rgba(40, 16, 4, ${0.08 + rnd() * 0.12})`
          : `rgba(255, 200, 130, ${0.05 + rnd() * 0.06})`;
      ctx.lineWidth = 0.8 + rnd() * 1.6;
      ctx.beginPath();
      for (let y = 0; y <= size; y += 16) {
        const dx = Math.sin(y / (50 + wave * 25) + phase) * wave;
        if (y === 0) ctx.moveTo(gx + dx, y);
        else ctx.lineTo(gx + dx, y);
      }
      ctx.stroke();
    }

    // Seams between boards, and a joint where two boards meet end to end.
    ctx.fillStyle = "rgba(20, 8, 2, 0.7)";
    ctx.fillRect(x, 0, 2, size);
    ctx.fillRect(x, rnd() * size, board, 2);
  }

  const tex = texture(el);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  return tex;
}

/** Corner radius of the card mat, in table units. */
export const MAT_RADIUS = 0.32;

const matCache = new Map<string, CanvasTexture>();

/** A dashed outline on the mat, centred on (x, z), where a pile of cards goes. */
export interface MatSpot {
  x: number;
  z: number;
  width: number;
  depth: number;
}

/**
 * The green card mat: felt with a dark band and a thin cream line along the edge, and dashed
 * outlines where the piles go.
 */
export function matTexture(
  shape: { matWidth: number; matDepth: number; matZ: number },
  spots: readonly MatSpot[],
): CanvasTexture {
  const key = JSON.stringify([shape.matWidth, shape.matDepth, spots]);
  const cached = matCache.get(key);
  if (cached) return cached;

  const width = 1024;
  const scale = width / shape.matWidth;
  const height = Math.round(shape.matDepth * scale);
  const [el, ctx] = canvas(width, height);
  const rnd = random(3);

  ctx.fillStyle = "#46613f";
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 14000; i++) {
    ctx.fillStyle =
      rnd() < 0.5 ? "rgba(255, 255, 230, 0.05)" : "rgba(10, 20, 5, 0.08)";
    ctx.fillRect(rnd() * width, rnd() * height, 1.5, 1.5);
  }

  const band = 0.16 * scale;
  const radius = MAT_RADIUS * scale;
  ctx.strokeStyle = "#3c5536";
  ctx.lineWidth = band * 2;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, radius);
  ctx.stroke();
  ctx.strokeStyle = "#d8cdae";
  ctx.lineWidth = 0.028 * scale;
  ctx.beginPath();
  ctx.roundRect(band, band, width - band * 2, height - band * 2, radius - band);
  ctx.stroke();

  // The canvas runs from the far edge of the mat (top) to the near edge (bottom).
  const top = shape.matZ - shape.matDepth / 2;
  ctx.strokeStyle = "rgba(216, 205, 174, 0.4)";
  ctx.lineWidth = 0.02 * scale;
  ctx.setLineDash([0.07 * scale, 0.05 * scale]);
  for (const { x, z, width, depth } of spots) {
    const cx = (x + shape.matWidth / 2) * scale;
    const cy = (z - top) * scale;
    const spotW = width * scale;
    const spotH = depth * scale;
    ctx.beginPath();
    ctx.roundRect(cx - spotW / 2, cy - spotH / 2, spotW, spotH, 0.1 * scale);
    ctx.stroke();
  }

  const tex = texture(el);
  matCache.set(key, tex);
  return tex;
}
