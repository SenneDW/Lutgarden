import type { Suit } from "@lutgarden/engine";

/** A suit symbol as a path in a box from -0.5 to 0.5, the same on every card. */
export function suitPath(ctx: CanvasRenderingContext2D, suit: Suit) {
  ctx.beginPath();
  if (suit === "hearts") {
    ctx.moveTo(0, 0.5);
    ctx.bezierCurveTo(-0.09, 0.33, -0.47, 0.1, -0.47, -0.2);
    ctx.bezierCurveTo(-0.47, -0.39, -0.35, -0.5, -0.225, -0.5);
    ctx.bezierCurveTo(-0.1, -0.5, -0.02, -0.41, 0, -0.29);
    ctx.bezierCurveTo(0.02, -0.41, 0.1, -0.5, 0.225, -0.5);
    ctx.bezierCurveTo(0.35, -0.5, 0.47, -0.39, 0.47, -0.2);
    ctx.bezierCurveTo(0.47, 0.1, 0.09, 0.33, 0, 0.5);
  } else if (suit === "diamonds") {
    ctx.moveTo(0, -0.5);
    ctx.quadraticCurveTo(0.17, -0.2, 0.38, 0);
    ctx.quadraticCurveTo(0.17, 0.2, 0, 0.5);
    ctx.quadraticCurveTo(-0.17, 0.2, -0.38, 0);
    ctx.quadraticCurveTo(-0.17, -0.2, 0, -0.5);
  } else if (suit === "spades") {
    ctx.moveTo(0, -0.5);
    ctx.bezierCurveTo(-0.09, -0.33, -0.47, -0.12, -0.47, 0.13);
    ctx.bezierCurveTo(-0.47, 0.29, -0.35, 0.36, -0.24, 0.36);
    ctx.bezierCurveTo(-0.13, 0.36, -0.05, 0.31, -0.03, 0.22);
    ctx.quadraticCurveTo(-0.04, 0.41, -0.19, 0.5);
    ctx.lineTo(0.19, 0.5);
    ctx.quadraticCurveTo(0.04, 0.41, 0.03, 0.22);
    ctx.bezierCurveTo(0.05, 0.31, 0.13, 0.36, 0.24, 0.36);
    ctx.bezierCurveTo(0.35, 0.36, 0.47, 0.29, 0.47, 0.13);
    ctx.bezierCurveTo(0.47, -0.12, 0.09, -0.33, 0, -0.5);
  } else {
    ctx.arc(0, -0.26, 0.225, 0, Math.PI * 2);
    ctx.moveTo(-0.025, 0.1);
    ctx.arc(-0.25, 0.1, 0.225, 0, Math.PI * 2);
    ctx.moveTo(0.475, 0.1);
    ctx.arc(0.25, 0.1, 0.225, 0, Math.PI * 2);
    ctx.moveTo(-0.12, -0.12);
    ctx.lineTo(0.12, -0.12);
    ctx.lineTo(0.08, 0.24);
    ctx.lineTo(-0.08, 0.24);
    ctx.closePath();
    // The same way round as the leaves, or the overlaps would be left open.
    ctx.moveTo(0.03, 0.1);
    ctx.quadraticCurveTo(0.04, 0.41, 0.19, 0.5);
    ctx.lineTo(-0.19, 0.5);
    ctx.quadraticCurveTo(-0.04, 0.41, -0.03, 0.1);
    ctx.closePath();
  }
}

export function drawPip(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  color: string,
  x: number,
  y: number,
  size: number,
  turned = false,
) {
  ctx.save();
  ctx.translate(x, y);
  if (turned) ctx.rotate(Math.PI);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  suitPath(ctx, suit);
  ctx.fill("nonzero");
  ctx.restore();
}
