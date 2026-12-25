/**
 * The drawing tools of the Koehandel cards: the ink, paper and wear of the café deck (the same
 * recipe as cardTextures.ts), and shapes that are written as SVG paths.
 */
export const CARD_ART_WIDTH = 512;
export const CARD_ART_HEIGHT = 717;
/** The square an animal's head is drawn in. */
export const ICON_SIZE = 256;

export const PAPER = "#f6eedb";
export const PAPER_EDGE = "#bfae8a";
export const INK = "#221a14";
export const RED = "#a33a2c";
export const MAROON = "#6e2f22";
export const BLUE = "#3d5878";
export const OLIVE = "#5f7a4a";
export const OCHRE = "#c4963f";
export const GOLD = "#dcb04e";
export const CREAM = "#f1e7d2";
export const SERIF = 'Alegreya, Georgia, "Times New Roman", serif';

export type Ctx = CanvasRenderingContext2D;

/** Where an animal is drawn, and how: finely on a card, or boldly on an icon of 20 pixels. */
export interface Pen {
  ctx: Ctx;
  /** Multiplies every line: 1 on a card, more on an icon. */
  weight: number;
  /** On an icon the small details are left out: at 20 pixels they are only noise. */
  icon: boolean;
}

/** A small seeded random generator, so a card looks the same every time it is drawn. */
export function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Outlines a path in ink; `width` is the thickness on a card. */
export function ink(
  pen: Pen,
  path: Path2D | string,
  width = 3,
  color: string = INK,
) {
  const { ctx } = pen;
  ctx.lineWidth = width * pen.weight;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(typeof path === "string" ? new Path2D(path) : path);
}

/** Fills a path in a colour and outlines it in ink, like a printed woodcut. */
export function shape(
  pen: Pen,
  fill: string,
  path: Path2D | string,
  width = 4,
) {
  const p = typeof path === "string" ? new Path2D(path) : path;
  pen.ctx.fillStyle = fill;
  pen.ctx.fill(p);
  if (width > 0) ink(pen, p, width);
}

export function ovalPath(
  x: number,
  y: number,
  rx: number,
  ry = rx,
  turn = 0,
): Path2D {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  return path;
}

/** A spot of colour without an outline. */
export function spot(
  pen: Pen,
  fill: string,
  x: number,
  y: number,
  rx: number,
  ry = rx,
  turn = 0,
) {
  shape(pen, fill, ovalPath(x, y, rx, ry, turn), 0);
}

/** Draws only what falls inside a path: patches, stripes and shadows on a body. */
export function within(pen: Pen, path: Path2D | string, draw: () => void) {
  pen.ctx.save();
  pen.ctx.clip(typeof path === "string" ? new Path2D(path) : path);
  draw();
  pen.ctx.restore();
}

/** The same thing twice, the second time mirrored: ears, horns, shoulders. */
export function bothSides(pen: Pen, draw: () => void) {
  draw();
  pen.ctx.save();
  pen.ctx.scale(-1, 1);
  draw();
  pen.ctx.restore();
}

/** Draws at another spot, size and angle. */
export function at(
  pen: Pen,
  x: number,
  y: number,
  scale: number,
  turn: number,
  draw: () => void,
) {
  pen.ctx.save();
  pen.ctx.translate(x, y);
  pen.ctx.rotate(turn);
  pen.ctx.scale(scale, scale);
  draw();
  pen.ctx.restore();
}

interface Eye {
  x: number;
  y: number;
  r: number;
  iris?: string;
  /** The colour of the eyelid. */
  lid: string;
  /** How far the lid hangs over the eye, 0 to 1: most of an animal's character. */
  closed?: number;
  /** Where it looks, -1 to 1 each way. */
  look?: readonly [number, number];
  /** The angle of the lid: stern when it slopes to the nose, sad the other way. */
  slope?: number;
  pupil?: "round" | "slit" | "bar";
}

/** A big cartoon eye with a lid. */
export function eye(
  pen: Pen,
  {
    x,
    y,
    r,
    iris = "#8a5a2c",
    lid,
    closed = 0.3,
    look = [0, 0],
    slope = 0,
    pupil = "round",
  }: Eye,
) {
  const ball = ovalPath(0, 0, r);
  const white = pupil === "round" ? "#fbf6e6" : iris;
  at(pen, x, y, 1, 0, () => {
    shape(pen, white, ball, 0);
    within(pen, ball, () => {
      const ix = look[0] * r * 0.42;
      const iy = look[1] * r * 0.42 + r * 0.1;
      if (pupil === "round") {
        spot(pen, iris, ix, iy, r * 0.62);
        spot(pen, INK, ix, iy, r * (pen.icon ? 0.5 : 0.36));
      } else if (pupil === "slit") {
        spot(pen, INK, ix, iy, r * 0.24, r * 0.8);
      } else {
        const bar = new Path2D();
        bar.roundRect(ix - r * 0.6, iy - r * 0.23, r * 1.2, r * 0.46, r * 0.2);
        shape(pen, INK, bar, 0);
      }
      spot(pen, "#fffdf4", ix + r * 0.22, iy - r * 0.22, r * 0.15);
      at(pen, 0, -r + 2 * r * closed, 1, slope, () => {
        const half = new Path2D();
        half.rect(-r * 2, -r * 3, r * 4, r * 3);
        shape(pen, lid, half, 0);
        ink(pen, `M ${-r * 2} 0 H ${r * 2}`, 4);
      });
    });
    ink(pen, ball, 3.5);
  });
}

/** Speckles and a slightly darker rim, like card stock that has been played with for years. */
export function ageing(ctx: Ctx, seed: number) {
  const rnd = random(seed);
  const [w, h] = [CARD_ART_WIDTH, CARD_ART_HEIGHT];
  ctx.save();
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle =
      rnd() < 0.6 ? "rgba(90, 60, 30, 0.05)" : "rgba(255, 255, 255, 0.08)";
    const size = 1 + rnd() * 2.2;
    ctx.fillRect(rnd() * w, rnd() * h, size, size);
  }
  const rim = ctx.createRadialGradient(
    w / 2,
    h / 2,
    h * 0.3,
    w / 2,
    h / 2,
    h * 0.72,
  );
  rim.addColorStop(0, "rgba(140, 105, 60, 0)");
  rim.addColorStop(1, "rgba(140, 105, 60, 0.16)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Dirty corners, where thumbs hold the card. */
function grubbyCorners(ctx: Ctx, rnd: () => number) {
  const [w, h] = [CARD_ART_WIDTH, CARD_ART_HEIGHT];
  for (const [x, y] of [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ] as const) {
    const grime = ctx.createRadialGradient(x, y, 0, x, y, 160 + rnd() * 70);
    grime.addColorStop(0, `rgba(110, 78, 40, ${0.13 + rnd() * 0.06})`);
    grime.addColorStop(1, "rgba(110, 78, 40, 0)");
    ctx.fillStyle = grime;
    ctx.fillRect(0, 0, w, h);
  }
}

/** The edges: rubbed brown and uneven, with pale chips where the surface has worn off. */
function rubbedEdges(ctx: Ctx, rnd: () => number) {
  const [w, h] = [CARD_ART_WIDTH, CARD_ART_HEIGHT];
  const edge = (along: number, depth: number, side: number) => {
    if (side === 0) return [along * w, depth] as const;
    if (side === 1) return [along * w, h - depth] as const;
    if (side === 2) return [depth, along * h] as const;
    return [w - depth, along * h] as const;
  };
  for (let i = 0; i < 450; i++) {
    const [x, y] = edge(rnd(), rnd() ** 2 * 22, i % 4);
    ctx.fillStyle = `rgba(120, 88, 50, ${0.03 + rnd() * 0.06})`;
    ctx.beginPath();
    ctx.arc(x, y, 3 + rnd() * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 80; i++) {
    // Most of the chips are near the corners.
    const nearCorner = rnd() < 0.5 ? rnd() ** 2 : 1 - rnd() ** 2;
    const [x, y] = edge(
      rnd() < 0.6 ? nearCorner : rnd(),
      rnd() ** 2 * 10,
      i % 4,
    );
    const r = 1.5 + rnd() * 3.5;
    ctx.fillStyle = `rgba(255, 253, 244, ${0.3 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (1 + rnd() * 2), r, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A fold across the card: a dark line with a pale ridge beside it. */
function crease(ctx: Ctx, rnd: () => number) {
  const [w, h] = [CARD_ART_WIDTH, CARD_ART_HEIGHT];
  const fromLeft = rnd() < 0.5;
  const y1 = h * (0.15 + rnd() * 0.7);
  const y2 = y1 + (rnd() - 0.5) * h * 0.5;
  const x1 = fromLeft ? 0 : w * (0.2 + rnd() * 0.3);
  const x2 = fromLeft ? w * (0.5 + rnd() * 0.5) : w;
  ctx.lineCap = "round";
  for (const [color, width, drop] of [
    ["rgba(85, 60, 35, 0.18)", 3, 0],
    ["rgba(255, 253, 244, 0.3)", 2.5, 3.5],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + drop);
    ctx.lineTo(x2, y2 + drop);
    ctx.stroke();
  }
}

/** Goes on top of a finished card: years of play at a café table. Different per seed. */
export function wear(ctx: Ctx, seed: number) {
  const rnd = random(seed * 31 + 5);
  ctx.save();
  grubbyCorners(ctx, rnd);
  rubbedEdges(ctx, rnd);
  if (rnd() < 0.4) crease(ctx, rnd);
  ctx.restore();
}

/** An empty card: old paper with the thin edge all cards of the café have. */
export function paper(ctx: Ctx, seed: number) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_ART_WIDTH, CARD_ART_HEIGHT);
  ageing(ctx, seed);
  ctx.strokeStyle = PAPER_EDGE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(9, 9, CARD_ART_WIDTH - 18, CARD_ART_HEIGHT - 18, 30);
  ctx.stroke();
}

/** Draws something upright, and again upside down for whoever sits across the table. */
export function bothWays(ctx: Ctx, draw: () => void) {
  draw();
  ctx.save();
  ctx.translate(CARD_ART_WIDTH, CARD_ART_HEIGHT);
  ctx.rotate(Math.PI);
  draw();
  ctx.restore();
}
