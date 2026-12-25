import { type Card, isRed, type Rank, type Suit } from "@lutgarden/engine";
import {
  isJoker,
  type Joker,
  type Card as PlayingCard,
} from "@lutgarden/presidenten";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { RANK_LABELS } from "../game/cardNames";
import type { CardKind, Face } from "../game/layout";
import { COURT_HEIGHT, COURT_WIDTH, drawCourt } from "./courtCards";
import {
  drawAnimalBack,
  drawAnimalCard,
  drawMoneyBack,
  drawMoneyCard,
} from "./koehandel/art";
import { drawPip as drawSuit } from "./suits";

/**
 * Everything on the table drawn on a canvas: a well-used deck of white linen card stock with
 * bright red and black ink and a maroon lattice back, a wooden table and a green card mat. No
 * image files needed.
 */
const WIDTH = 512;
const HEIGHT = Math.round(WIDTH * 1.4);
const MID_Y = HEIGHT / 2;

/** A touch cool: the lamp above the table makes it the warm white of real card stock. */
const PAPER = "#f4f1ea";
const RED = "#c3202b";
const INK = "#1b1718";
const MAROON = "#7a2a24";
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

/**
 * What years of play leave on white card stock: grey-brown dirt along the edges and most of all
 * at the corners, where thumbs hold it, and specks where the print has chipped off. Light enough
 * that the card stays white and easy to read. Different per card.
 */
function wear(ctx: CanvasRenderingContext2D, seed: number) {
  const rnd = random(seed * 31 + 5);
  /** A point near the edge, `deep` in; the corners get more than their share. */
  const nearEdge = (deep: number): [number, number] => {
    const t =
      rnd() < 0.55
        ? rnd() < 0.5
          ? rnd() ** 2.5 * 0.5
          : 1 - rnd() ** 2.5 * 0.5
        : rnd();
    const side = Math.floor(rnd() * 4);
    if (side === 0) return [t * WIDTH, deep];
    if (side === 1) return [t * WIDTH, HEIGHT - deep];
    if (side === 2) return [deep, t * HEIGHT];
    return [WIDTH - deep, t * HEIGHT];
  };
  ctx.save();
  // The rubbed rim, which also keeps white cards apart where they overlap in a hand.
  for (const [width, alpha] of [
    [18, 0.07],
    [9, 0.14],
    [4, 0.3],
  ] as const) {
    ctx.strokeStyle = `rgba(96, 76, 52, ${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.roundRect(0, 0, WIDTH, HEIGHT, 36);
    ctx.stroke();
  }
  for (let i = 0; i < 240; i++) {
    const [x, y] = nearEdge(rnd() ** 2 * 8);
    const r = 8 + rnd() * 34;
    const dirt = ctx.createRadialGradient(x, y, 0, x, y, r);
    dirt.addColorStop(0, `rgba(104, 82, 58, ${0.01 + rnd() * 0.035})`);
    dirt.addColorStop(1, "rgba(104, 82, 58, 0)");
    ctx.fillStyle = dirt;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 700; i++) {
    const [x, y] = nearEdge(rnd() ** 1.8 * 8);
    ctx.fillStyle = `rgba(88, 66, 44, ${0.03 + rnd() ** 2 * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.6 + rnd() ** 4 * 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(88, 70, 50, ${0.08 + rnd() * 0.2})`;
    ctx.fillRect(rnd() * WIDTH, rnd() * HEIGHT, 1.2, 1.2);
  }
  for (let i = 0; i < 200; i++) {
    const [x, y] = nearEdge(rnd() ** 3 * 7);
    ctx.fillStyle = `rgba(252, 250, 244, ${0.2 + rnd() * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      0.6 + rnd() * 2.4,
      0.5 + rnd(),
      rnd() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();
}

const drawPip = (
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  x: number,
  y: number,
  size: number,
  turned = false,
) => drawSuit(ctx, suit, suitColor(suit), x, y, size, turned);

/** How tall every rank in the corner is, and how far its middle is from the side. */
const INDEX_HEIGHT = 66;
const INDEX_X = 53;

/** Rank and small suit in the top-left corner; the caller rotates for the bottom-right. */
function drawIndex(ctx: CanvasRenderingContext2D, card: Card) {
  const label = RANK_LABELS[card.rank];
  ctx.save();
  ctx.fillStyle = suitColor(card.suit);
  ctx.font = `700 100px ${SERIF}`;
  ctx.textAlign = "center";
  // The font's own figures differ in height and some hang below the line: here they all stand
  // equally tall.
  const ink = ctx.measureText(label);
  const up = ink.actualBoundingBoxAscent;
  const scale = INDEX_HEIGHT / (up + ink.actualBoundingBoxDescent);
  const wide = ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight;
  ctx.translate(INDEX_X, 32);
  ctx.scale(Math.min(scale, 76 / wide), scale);
  ctx.fillText(
    label,
    (ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2,
    up,
  );
  ctx.restore();
  drawPip(ctx, card.suit, INDEX_X, 130, 50);
}

const COLUMNS = { left: 160, centre: WIDTH / 2, right: WIDTH - 160 };
const ROW_TOP = 138;
const ROW_BOTTOM = HEIGHT - 138;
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

const jokerColor = ({ joker }: Joker) => (joker === "red" ? RED : INK);

/** The word JOKER from top to bottom in the top-left corner, instead of a rank and suit. */
function drawJokerIndex(ctx: CanvasRenderingContext2D, card: Joker) {
  ctx.save();
  ctx.fillStyle = jokerColor(card);
  ctx.font = `700 47px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  [..."JOKER"].forEach((letter, i) => {
    ctx.fillText(letter, INDEX_X, 66 + i * 41);
  });
  ctx.restore();
}

function drawAce(ctx: CanvasRenderingContext2D, card: Card) {
  drawPip(ctx, card.suit, WIDTH / 2, MID_Y, card.suit === "spades" ? 250 : 200);
}

function texture(el: HTMLCanvasElement): CanvasTexture {
  const tex = new CanvasTexture(el);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Draws one card face onto a canvas. Exported so a card can be drawn outside the 3D view. */
export function drawFace(ctx: CanvasRenderingContext2D, card: PlayingCard) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Every card has its own grain and wear.
  const [rank, name] = isJoker(card)
    ? [14, card.joker]
    : [card.rank, card.suit];

  const index = () =>
    isJoker(card) ? drawJokerIndex(ctx, card) : drawIndex(ctx, card);
  index();
  ctx.save();
  ctx.translate(WIDTH, HEIGHT);
  ctx.rotate(Math.PI);
  index();
  ctx.restore();

  if (isJoker(card) || card.rank >= 11) {
    ctx.save();
    ctx.translate((WIDTH - COURT_WIDTH) / 2, (HEIGHT - COURT_HEIGHT) / 2);
    drawCourt(ctx, card);
    ctx.restore();
  } else if (card.rank === 1) {
    drawAce(ctx, card);
  } else {
    for (const [x, y] of pipLayout(card.rank)) {
      drawPip(ctx, card.suit, x, y, 100, y > MID_Y + 1);
    }
  }
  wear(ctx, rank * 4 + name.charCodeAt(0));
}

const COURT_SCALE = 1.5;
/** How many threads of the linen pattern run across a card: coarser than on a real one, to be seen. */
const LINEN_THREADS = 62;
let linen: CanvasTexture | null = null;

/** The linen pattern pressed into the card stock, as a normal map: one crossing, repeated. */
export function linenTexture(): CanvasTexture {
  if (linen) return linen;
  const size = 32;
  const [el, ctx] = canvas(size, size);
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [u, v] = [(x / size) * Math.PI * 2, (y / size) * Math.PI * 2];
      const i = (y * size + x) * 4;
      image.data[i] = 128 + 127 * Math.sin(u) * (0.6 + 0.4 * Math.cos(v));
      image.data[i + 1] = 128 + 127 * Math.sin(v) * (0.6 + 0.4 * Math.cos(u));
      image.data[i + 2] = 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  linen = new CanvasTexture(el);
  linen.wrapS = RepeatWrapping;
  linen.wrapT = RepeatWrapping;
  linen.repeat.set(LINEN_THREADS, LINEN_THREADS * 1.4);
  linen.anisotropy = 8;
  return linen;
}

const faceCache = new Map<string, CanvasTexture>();

/** Names what a card shows: two cards with the same key look the same. */
export function faceKey(face: Face): string {
  if ("animal" in face) return face.animal;
  if ("money" in face) return `money-${face.money}`;
  if (isJoker(face)) return `joker-${face.joker}`;
  return `${face.suit}-${face.rank}`;
}

export function faceTexture(face: Face): CanvasTexture {
  const key = faceKey(face);
  const cached = faceCache.get(key);
  if (cached) return cached;
  // The figures have fine lines, so they get more pixels than hearts and spades.
  const court = "joker" in face || ("rank" in face && face.rank >= 11);
  const scale = court ? COURT_SCALE : 1;
  const [el, ctx] = canvas(WIDTH * scale, HEIGHT * scale);
  ctx.scale(scale, scale);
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

/** The back of a playing card: a white border around a maroon field with a white lattice. */
function drawPlayingBack(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const inset = 34;
  ctx.fillStyle = MAROON;
  ctx.beginPath();
  ctx.roundRect(inset, inset, WIDTH - inset * 2, HEIGHT - inset * 2, 18);
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(243, 242, 239, 0.55)";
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

  ctx.strokeStyle = PAPER;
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
/** How finely the mat is drawn (pixels in one table unit), so a wide one is as sharp. */
const MAT_DETAIL = 150;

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

  const width = Math.max(1024, Math.round(shape.matWidth * MAT_DETAIL));
  const scale = width / shape.matWidth;
  const height = Math.round(shape.matDepth * scale);
  const [el, ctx] = canvas(width, height);
  const rnd = random(3);

  ctx.fillStyle = "#46613f";
  ctx.fillRect(0, 0, width, height);
  // As dense on every mat: one speck for every 57 pixels.
  for (let i = 0; i < (width * height) / 57; i++) {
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
