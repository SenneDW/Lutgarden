import { type Card, isRed, KING, QUEEN } from "@lutgarden/engine";

/**
 * The jack, queen and king as simple folk-style portraits in the café deck's muted colours,
 * drawn with canvas paths. Each figure is the top half of the card, upright, in a box of
 * `width` × `height`; the card draws it twice, the second time upside down.
 */

const INK = "#221a14";
const SKIN = "#f1dcc0";
const CHEEK = "rgba(163, 58, 44, 0.22)";
const RED = "#a33a2c";
const BLUE = "#3d5878";
const OLIVE = "#5f7a4a";
const OCHRE = "#c4963f";
const MAROON = "#6e2f22";
const CREAM = "#f6eedb";
const GREY = "#ddd6c7";
const BROWN = "#5a3a22";
const AUBURN = "#8a4a2a";
const WOOD = "#7a4e2c";

type Ctx = CanvasRenderingContext2D;

interface Box {
  /** Horizontal centre. */
  cx: number;
  /** Bottom of the half, where the figure meets its mirror image. */
  h: number;
}

/** Fills a path in a colour and outlines it in ink, like a printed woodcut. */
function shape(ctx: Ctx, fill: string, draw: () => void, line = 3) {
  ctx.beginPath();
  draw();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

function stroke(ctx: Ctx, color: string, width: number, draw: () => void) {
  ctx.beginPath();
  draw();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

function dot(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function neck(ctx: Ctx, { cx }: Box) {
  shape(ctx, SKIN, () => ctx.rect(cx - 13, 126, 26, 34));
}

/**
 * Rounded shoulders and a robe whose sides run straight down to the middle of the card, so
 * the two halves meet as one body instead of a ball. The seams mark the arms.
 */
function robe(ctx: Ctx, { cx, h }: Box, color: string) {
  shape(ctx, color, () => {
    ctx.moveTo(cx - 26, 150);
    ctx.quadraticCurveTo(cx - 78, 150, cx - 104, 172);
    ctx.quadraticCurveTo(cx - 120, 186, cx - 120, 214);
    ctx.lineTo(cx - 122, h + 6);
    ctx.lineTo(cx + 122, h + 6);
    ctx.lineTo(cx + 120, 214);
    ctx.quadraticCurveTo(cx + 120, 186, cx + 104, 172);
    ctx.quadraticCurveTo(cx + 78, 150, cx + 26, 150);
    ctx.closePath();
  });
  stroke(ctx, INK, 2.5, () => {
    for (const side of [-1, 1]) {
      ctx.moveTo(cx + side * 100, 178);
      ctx.quadraticCurveTo(cx + side * 82, 222, cx + side * 86, h + 6);
    }
  });
}

/** A band down the front of the robe. */
function placket(
  ctx: Ctx,
  { cx, h }: Box,
  color: string,
  top: number,
  narrow: number,
  wide: number,
) {
  shape(ctx, color, () => {
    ctx.moveTo(cx - narrow, top);
    ctx.lineTo(cx + narrow, top);
    ctx.lineTo(cx + wide, h + 6);
    ctx.lineTo(cx - wide, h + 6);
    ctx.closePath();
  });
}

function face(ctx: Ctx, cx: number, cy: number) {
  shape(ctx, SKIN, () => ctx.ellipse(cx, cy, 31, 38, 0, 0, Math.PI * 2));
  dot(ctx, cx - 17, cy + 12, 7, CHEEK);
  dot(ctx, cx + 17, cy + 12, 7, CHEEK);
  ctx.fillStyle = INK;
  for (const x of [cx - 12, cx + 12]) {
    ctx.beginPath();
    ctx.ellipse(x, cy - 4, 3, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  stroke(ctx, INK, 2.5, () => {
    ctx.moveTo(cx - 19, cy - 13);
    ctx.lineTo(cx - 7, cy - 15);
    ctx.moveTo(cx + 7, cy - 15);
    ctx.lineTo(cx + 19, cy - 13);
  });
  stroke(ctx, INK, 2.2, () => {
    ctx.moveTo(cx - 1, cy - 4);
    ctx.lineTo(cx - 4, cy + 10);
    ctx.lineTo(cx + 2, cy + 11);
  });
  stroke(ctx, RED, 2.5, () => {
    ctx.arc(cx, cy + 15, 7, Math.PI * 0.2, Math.PI * 0.8);
  });
}

/** A crown or tiara with `points` points, resting on the head at `base`. */
function crown(
  ctx: Ctx,
  cx: number,
  base: number,
  half: number,
  peak: number,
  points: number,
  cap: boolean,
) {
  const band = 14;
  const top = base - band;
  if (cap) {
    shape(ctx, MAROON, () => {
      ctx.moveTo(cx - half * 0.85, top);
      ctx.quadraticCurveTo(cx, top - peak * 1.5, cx + half * 0.85, top);
      ctx.closePath();
    });
  }
  const step = (half * 2) / points;
  const tips: [number, number][] = [];
  shape(ctx, OCHRE, () => {
    ctx.moveTo(cx - half, top + 1);
    for (let i = 0; i < points; i++) {
      const tip: [number, number] = [cx - half + (i + 0.5) * step, top - peak];
      tips.push(tip);
      ctx.lineTo(tip[0], tip[1]);
      ctx.lineTo(
        cx - half + (i + 1) * step,
        i === points - 1 ? top + 1 : top - peak * 0.3,
      );
    }
    ctx.closePath();
  });
  shape(ctx, OCHRE, () => ctx.rect(cx - half, top, half * 2, band));
  for (const [x, y] of tips) {
    shape(ctx, OCHRE, () => ctx.arc(x, y, 4.5, 0, Math.PI * 2), 2);
  }
  for (let i = 0; i < points; i++) {
    dot(
      ctx,
      cx - half + (i + 0.5) * step,
      top + band / 2,
      3.5,
      i % 2 ? BLUE : RED,
    );
  }
}

/** A hand holding something at (x, y). */
function hand(ctx: Ctx, x: number, y: number) {
  shape(ctx, SKIN, () => ctx.ellipse(x, y, 13, 10, 0, 0, Math.PI * 2));
  stroke(ctx, INK, 1.8, () => {
    ctx.moveTo(x - 5, y - 6);
    ctx.lineTo(x - 5, y + 4);
    ctx.moveTo(x + 2, y - 7);
    ctx.lineTo(x + 2, y + 5);
  });
}

/** The king: grey beard, crown, an ermine collar and a sceptre. */
function king(ctx: Ctx, b: Box, robeColor: string, trim: string) {
  const { cx, h } = b;
  const fy = 104;
  neck(ctx, b);
  robe(ctx, b, robeColor);
  placket(ctx, b, trim, 152, 20, 30);
  for (let y = 182; y < h; y += 26) dot(ctx, cx, y, 4.5, CREAM);

  // Ermine collar across the shoulders, with its little black tails.
  shape(ctx, CREAM, () => {
    ctx.moveTo(cx - 114, 194);
    ctx.quadraticCurveTo(cx, 138, cx + 114, 194);
    ctx.quadraticCurveTo(cx + 118, 214, cx + 104, 218);
    ctx.quadraticCurveTo(cx, 170, cx - 104, 218);
    ctx.quadraticCurveTo(cx - 118, 214, cx - 114, 194);
    ctx.closePath();
  });
  for (const t of [-0.75, -0.4, 0, 0.4, 0.75]) {
    const x = cx + t * 104;
    const y = 180 + Math.abs(t) * 22;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + 3, y + 3);
    ctx.lineTo(x - 3, y + 3);
    ctx.closePath();
    ctx.fill();
  }

  // Grey hair at the temples, the face, then the beard and moustache over it.
  for (const side of [-1, 1]) {
    shape(ctx, GREY, () => {
      ctx.moveTo(cx + side * 26, fy - 26);
      ctx.quadraticCurveTo(cx + side * 42, fy - 6, cx + side * 32, fy + 14);
      ctx.lineTo(cx + side * 24, fy - 4);
      ctx.closePath();
    });
  }
  face(ctx, cx, fy);
  shape(ctx, GREY, () => {
    ctx.moveTo(cx - 31, fy + 2);
    ctx.quadraticCurveTo(cx - 36, fy + 52, cx, fy + 76);
    ctx.quadraticCurveTo(cx + 36, fy + 52, cx + 31, fy + 2);
    ctx.quadraticCurveTo(cx + 24, fy + 22, cx + 10, fy + 24);
    ctx.lineTo(cx - 10, fy + 24);
    ctx.quadraticCurveTo(cx - 24, fy + 22, cx - 31, fy + 2);
    ctx.closePath();
  });
  stroke(ctx, INK, 1.6, () => {
    for (const x of [-16, -6, 6, 16]) {
      ctx.moveTo(cx + x, fy + 34);
      ctx.quadraticCurveTo(cx + x * 1.2, fy + 50, cx + x * 0.5, fy + 64);
    }
  });
  dot(ctx, cx, fy + 29, 4, RED);
  shape(
    ctx,
    GREY,
    () => {
      ctx.moveTo(cx, fy + 15);
      ctx.quadraticCurveTo(cx - 14, fy + 12, cx - 24, fy + 24);
      ctx.quadraticCurveTo(cx - 10, fy + 22, cx, fy + 21);
      ctx.quadraticCurveTo(cx + 10, fy + 22, cx + 24, fy + 24);
      ctx.quadraticCurveTo(cx + 14, fy + 12, cx, fy + 15);
      ctx.closePath();
    },
    2,
  );

  crown(ctx, cx, fy - 30, 38, 26, 3, true);

  // The sceptre, held in the right hand.
  shape(ctx, OCHRE, () => ctx.rect(cx + 92, 52, 9, h));
  shape(ctx, OCHRE, () => ctx.arc(cx + 96.5, 42, 13, 0, Math.PI * 2));
  dot(ctx, cx + 96.5, 42, 4.5, RED);
  hand(ctx, cx + 96, 214);
}

/** The queen: long hair, a small tiara, a laced bodice and a flower. */
function queen(ctx: Ctx, b: Box, robeColor: string, bodice: string) {
  const { cx, h } = b;
  const fy = 108;
  shape(ctx, AUBURN, () => {
    ctx.moveTo(cx - 36, fy - 18);
    ctx.quadraticCurveTo(cx - 56, fy + 40, cx - 46, fy + 74);
    ctx.lineTo(cx + 46, fy + 74);
    ctx.quadraticCurveTo(cx + 56, fy + 40, cx + 36, fy - 18);
    ctx.quadraticCurveTo(cx, fy - 60, cx - 36, fy - 18);
    ctx.closePath();
  });
  neck(ctx, b);
  robe(ctx, b, robeColor);
  shape(ctx, CREAM, () => {
    ctx.moveTo(cx - 36, 156);
    ctx.lineTo(cx + 36, 156);
    ctx.lineTo(cx + 27, 188);
    ctx.lineTo(cx - 27, 188);
    ctx.closePath();
  });
  placket(ctx, b, bodice, 188, 27, 42);
  stroke(ctx, CREAM, 2.5, () => {
    for (let y = 198; y < h - 6; y += 18) {
      ctx.moveTo(cx - 9, y);
      ctx.lineTo(cx + 9, y + 12);
      ctx.moveTo(cx + 9, y);
      ctx.lineTo(cx - 9, y + 12);
    }
  });
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const x = cx - 28 + t * 56;
    const y = 160 + Math.sin(t * Math.PI) * 14;
    shape(ctx, OCHRE, () => ctx.arc(x, y, 3.2, 0, Math.PI * 2), 1.4);
  }

  face(ctx, cx, fy);
  shape(ctx, AUBURN, () => {
    ctx.moveTo(cx - 33, fy - 4);
    ctx.quadraticCurveTo(cx - 32, fy - 44, cx, fy - 41);
    ctx.quadraticCurveTo(cx + 32, fy - 44, cx + 33, fy - 4);
    ctx.quadraticCurveTo(cx + 18, fy - 26, cx, fy - 25);
    ctx.quadraticCurveTo(cx - 18, fy - 26, cx - 33, fy - 4);
    ctx.closePath();
  });
  crown(ctx, cx, fy - 30, 28, 15, 3, false);

  // A flower on a long stem, held in the right hand.
  stroke(ctx, INK, 7, () => {
    ctx.moveTo(cx + 92, h + 6);
    ctx.quadraticCurveTo(cx + 88, 150, cx + 96, 92);
  });
  stroke(ctx, OLIVE, 4, () => {
    ctx.moveTo(cx + 92, h + 6);
    ctx.quadraticCurveTo(cx + 88, 150, cx + 96, 92);
  });
  shape(
    ctx,
    OLIVE,
    () => {
      ctx.ellipse(cx + 106, 150, 14, 6, -0.6, 0, Math.PI * 2);
    },
    2,
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    shape(
      ctx,
      RED,
      () => {
        ctx.arc(
          cx + 96 + Math.cos(a) * 11,
          80 + Math.sin(a) * 11,
          9,
          0,
          Math.PI * 2,
        );
      },
      2,
    );
  }
  shape(ctx, OCHRE, () => ctx.arc(cx + 96, 80, 6, 0, Math.PI * 2), 2);
  hand(ctx, cx + 92, 206);
}

/** The jack: a young face, a beret with a feather, a tunic and a staff. */
function jack(ctx: Ctx, b: Box, tunic: string, trim: string) {
  const { cx, h } = b;
  const fy = 110;
  neck(ctx, b);
  robe(ctx, b, tunic);
  placket(ctx, b, trim, 154, 14, 22);
  for (let y = 184; y < h; y += 24) {
    shape(ctx, OCHRE, () => ctx.arc(cx, y, 4.5, 0, Math.PI * 2), 1.6);
  }
  shape(ctx, CREAM, () => {
    ctx.moveTo(cx - 36, 152);
    ctx.quadraticCurveTo(cx - 32, 180, cx, 172);
    ctx.quadraticCurveTo(cx + 32, 180, cx + 36, 152);
    ctx.quadraticCurveTo(cx, 162, cx - 36, 152);
    ctx.closePath();
  });

  for (const side of [-1, 1]) {
    shape(ctx, BROWN, () => {
      ctx.moveTo(cx + side * 30, fy - 24);
      ctx.quadraticCurveTo(cx + side * 44, fy + 4, cx + side * 34, fy + 24);
      ctx.lineTo(cx + side * 25, fy + 6);
      ctx.closePath();
    });
  }
  face(ctx, cx, fy);
  shape(ctx, BROWN, () => {
    ctx.moveTo(cx - 32, fy - 10);
    ctx.quadraticCurveTo(cx - 28, fy - 40, cx, fy - 39);
    ctx.quadraticCurveTo(cx + 28, fy - 40, cx + 32, fy - 10);
    ctx.quadraticCurveTo(cx + 6, fy - 26, cx - 32, fy - 10);
    ctx.closePath();
  });

  // A feather in the beret, then the beret itself, tilted.
  shape(
    ctx,
    CREAM,
    () => {
      ctx.moveTo(cx - 16, fy - 44);
      ctx.quadraticCurveTo(cx - 44, fy - 98, cx - 86, fy - 86);
      ctx.quadraticCurveTo(cx - 52, fy - 76, cx - 16, fy - 44);
      ctx.closePath();
    },
    2.5,
  );
  stroke(ctx, INK, 1.6, () => {
    ctx.moveTo(cx - 18, fy - 48);
    ctx.quadraticCurveTo(cx - 46, fy - 88, cx - 80, fy - 86);
  });
  ctx.save();
  ctx.translate(cx + 4, fy - 40);
  ctx.rotate(-0.12);
  shape(ctx, trim, () => ctx.ellipse(0, -4, 48, 17, 0, 0, Math.PI * 2));
  shape(ctx, OCHRE, () => ctx.rect(-36, 6, 72, 9), 2.5);
  ctx.restore();

  // A staff with a spear point, held in the right hand.
  shape(ctx, WOOD, () => ctx.rect(cx + 92, 44, 9, h));
  shape(ctx, GREY, () => {
    ctx.moveTo(cx + 96.5, 10);
    ctx.lineTo(cx + 108, 46);
    ctx.lineTo(cx + 85, 46);
    ctx.closePath();
  });
  hand(ctx, cx + 96, 210);
}

/**
 * The top half of a court card. Red suits wear mostly red and black suits mostly blue, so a
 * glance at the figure already tells the colour.
 */
export function drawCourtFigure(
  ctx: Ctx,
  card: Card,
  width: number,
  height: number,
) {
  const box = { cx: width / 2, h: height };
  const main = isRed(card.suit) ? RED : BLUE;
  const other = isRed(card.suit) ? BLUE : RED;
  if (card.rank === KING) king(ctx, box, main, other);
  else if (card.rank === QUEEN) queen(ctx, box, main, other);
  else jack(ctx, box, OLIVE, main);
}
