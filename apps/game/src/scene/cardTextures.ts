import {
  type Card,
  isRed,
  JACK,
  KING,
  QUEEN,
  type Rank,
  type Suit,
} from "@lutgarden/engine";
import { CanvasTexture, SRGBColorSpace } from "three";
import { RANK_LABELS } from "../game/cardNames";

/**
 * A standard 52-card deck, drawn on a canvas: corner indices, the classic pip layouts and
 * double-headed court cards. No image files needed.
 */
const WIDTH = 512;
const HEIGHT = Math.round(WIDTH * 1.4);
const MID_Y = HEIGHT / 2;

const PAPER = "#fdfcf8";
const RED = "#c4122f";
const BLACK = "#17171b";
const COURT_BLUE = "#1f4b99";
const COURT_GOLD = "#e2b23a";
const WINE = "#6e2433";
const GOLD = "#d8b66a";
const SERIF = 'Georgia, "Times New Roman", serif';

function suitColor(suit: Suit): string {
  return isRed(suit) ? RED : BLACK;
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
  ctx.font = `bold 78px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.translate(56, 92);
  if (label.length > 1) ctx.scale(0.78, 1);
  ctx.fillText(label, 0, 0);
  ctx.restore();
  drawPip(ctx, card.suit, 56, 132, 46);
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

/** A simple crown, cap or tiara above the court card's letter. */
function drawHeadwear(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  cx: number,
  cy: number,
) {
  ctx.save();
  ctx.fillStyle = COURT_GOLD;
  ctx.strokeStyle = BLACK;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";

  if (rank === KING) {
    const w = 130;
    const h = 70;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy + h / 2);
    ctx.lineTo(cx - w / 2, cy - h / 2);
    ctx.lineTo(cx - w / 4, cy);
    ctx.lineTo(cx, cy - h / 2 - 8);
    ctx.lineTo(cx + w / 4, cy);
    ctx.lineTo(cx + w / 2, cy - h / 2);
    ctx.lineTo(cx + w / 2, cy + h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const x of [cx - w / 2, cx, cx + w / 2]) {
      ctx.beginPath();
      ctx.arc(
        x,
        (x === cx ? cy - h / 2 - 8 : cy - h / 2) - 8,
        9,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = RED;
    ctx.fillRect(cx - w / 2 + 6, cy + h / 2 - 20, w - 12, 12);
  } else if (rank === QUEEN) {
    const w = 110;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy + 26);
    ctx.quadraticCurveTo(cx - w / 2, cy - 10, cx - w / 4, cy - 14);
    ctx.lineTo(cx, cy - 40);
    ctx.lineTo(cx + w / 4, cy - 14);
    ctx.quadraticCurveTo(cx + w / 2, cy - 10, cx + w / 2, cy + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COURT_BLUE;
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Jack: a soft cap with a feather.
    ctx.fillStyle = COURT_BLUE;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 66, 34, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COURT_GOLD;
    ctx.fillRect(cx - 66, cy + 6, 132, 16);
    ctx.strokeRect(cx - 66, cy + 6, 132, 16);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx + 34, cy - 10);
    ctx.quadraticCurveTo(cx + 80, cy - 40, cx + 92, cy - 76);
    ctx.stroke();
  }
  ctx.restore();
}

const FRAME = { x: 102, y: 86, w: WIDTH - 204, h: HEIGHT - 172 };

/** Top half of a court card; drawn twice (once rotated) for the double-headed look. */
function drawCourtHalf(ctx: CanvasRenderingContext2D, card: Card) {
  const color = suitColor(card.suit);
  drawPip(ctx, card.suit, FRAME.x + 42, FRAME.y + 48, 50);
  drawHeadwear(ctx, card.rank, WIDTH / 2, FRAME.y + 92);

  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `bold 150px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(RANK_LABELS[card.rank], WIDTH / 2, MID_Y - 34);
  ctx.restore();
}

function drawCourt(ctx: CanvasRenderingContext2D, card: Card) {
  const color = suitColor(card.suit);
  ctx.save();
  ctx.fillStyle = "#f5eedd";
  ctx.beginPath();
  ctx.roundRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h, 10);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = COURT_GOLD;
  ctx.beginPath();
  ctx.roundRect(FRAME.x + 9, FRAME.y + 9, FRAME.w - 18, FRAME.h - 18, 6);
  ctx.stroke();

  // The band across the middle where the two halves meet.
  ctx.fillStyle = COURT_BLUE;
  ctx.fillRect(FRAME.x + 9, MID_Y - 7, FRAME.w - 18, 14);
  ctx.fillStyle = COURT_GOLD;
  ctx.fillRect(FRAME.x + 9, MID_Y - 2, FRAME.w - 18, 4);
  ctx.restore();

  drawCourtHalf(ctx, card);
  ctx.save();
  ctx.translate(WIDTH, HEIGHT);
  ctx.rotate(Math.PI);
  drawCourtHalf(ctx, card);
  ctx.restore();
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

  drawIndex(ctx, card);
  ctx.save();
  ctx.translate(WIDTH, HEIGHT);
  ctx.rotate(Math.PI);
  drawIndex(ctx, card);
  ctx.restore();

  if (card.rank >= JACK) {
    drawCourt(ctx, card);
  } else if (card.rank === 1) {
    drawPip(
      ctx,
      card.suit,
      WIDTH / 2,
      MID_Y,
      card.suit === "spades" ? 280 : 210,
    );
  } else {
    for (const [x, y] of pipLayout(card.rank)) {
      drawPip(ctx, card.suit, x, y, 96, y > MID_Y + 1);
    }
  }
}

const faceCache = new Map<string, CanvasTexture>();

export function faceTexture(card: Card): CanvasTexture {
  const key = `${card.suit}-${card.rank}`;
  const cached = faceCache.get(key);
  if (cached) return cached;
  const [el, ctx] = canvas();
  drawFace(ctx, card);
  const tex = texture(el);
  faceCache.set(key, tex);
  return tex;
}

let backCache: CanvasTexture | null = null;

export function backTexture(): CanvasTexture {
  if (backCache) return backCache;
  const [el, ctx] = canvas();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = WINE;
  ctx.beginPath();
  ctx.roundRect(22, 22, WIDTH - 44, HEIGHT - 44, 22);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(40, 40, WIDTH - 80, HEIGHT - 80, 16);
  ctx.clip();
  ctx.strokeStyle = GOLD;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 3;
  for (let d = -HEIGHT; d < WIDTH + HEIGHT; d += 40) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + HEIGHT, HEIGHT);
    ctx.moveTo(d, HEIGHT);
    ctx.lineTo(d + HEIGHT, 0);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(40, 40, WIDTH - 80, HEIGHT - 80, 16);
  ctx.stroke();

  ctx.fillStyle = WINE;
  ctx.beginPath();
  ctx.arc(WIDTH / 2, MID_Y, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = `bold 124px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("L", WIDTH / 2, MID_Y + 6);

  backCache = texture(el);
  return backCache;
}

export function feltTexture(): CanvasTexture {
  const size = 1024;
  const [el, ctx] = canvas(size, size);
  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.05,
    size / 2,
    size / 2,
    size * 0.62,
  );
  gradient.addColorStop(0, "#2b6a53");
  gradient.addColorStop(0.55, "#1f5241");
  gradient.addColorStop(1, "#0f2a21");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return texture(el);
}
