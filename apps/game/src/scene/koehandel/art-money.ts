import type { MoneyValue } from "@lutgarden/koehandel";
import {
  at,
  bothSides,
  bothWays,
  CARD_ART_HEIGHT,
  CARD_ART_WIDTH,
  CREAM,
  type Ctx,
  GOLD,
  INK,
  ink,
  OCHRE,
  ovalPath,
  type Pen,
  paper,
  random,
  SERIF,
  shape,
  spot,
  wear,
  within,
} from "./art-kit";

/**
 * The money: old banknotes, printed in one colour per value with fine curling lines, and in
 * the middle what the note buys. The more it is worth, the fuller the picture.
 */

const MIDDLE = { x: CARD_ART_WIDTH / 2, y: CARD_ART_HEIGHT / 2 };

/** The ink of each note, and its darker shade. */
const NOTE_INK: Record<MoneyValue, readonly [string, string]> = {
  0: ["#8a8377", "#5f594f"],
  10: ["#b06a35", "#7d4520"],
  50: ["#4f7d55", "#2f5337"],
  100: ["#3f6791", "#264562"],
  200: ["#7c5590", "#533662"],
  500: ["#a33a2c", "#6e2419"],
};

/** The curling lines banknotes are printed with: circles that sway, each a little further on. */
export function lace(
  ctx: Ctx,
  x: number,
  y: number,
  radius: number,
  sway: number,
  petals: number,
  color: string,
  lines = 9,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < lines; i++) {
    const shift = (i / lines) * Math.PI * 2;
    ctx.beginPath();
    for (let step = 0; step <= 180; step++) {
      const a = (step / 180) * Math.PI * 2;
      const r = radius + Math.sin(a * petals + shift) * sway;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function coin(pen: Pen, x: number, y: number, r: number) {
  shape(pen, GOLD, ovalPath(x, y, r), 4);
  ink(pen, ovalPath(x, y, r * 0.78), 2.5, "#8d6a22");
  // A small crown.
  at(pen, x, y, r / 30, 0, () => {
    shape(
      pen,
      "#8d6a22",
      "M -13 9 L -15 -8 L -7 -1 L 0 -13 L 7 -1 L 15 -8 L 13 9 Z",
      0,
    );
  });
  ink(
    pen,
    `M ${x - r * 0.62} ${y - r * 0.6} A ${r * 0.88} ${r * 0.88} 0 0 1 ${x} ${y - r * 0.88}`,
    3,
    "#f6e3a8",
  );
}

/** Coins on top of each other, seen a little from above. */
function pile(pen: Pen, x: number, bottom: number, r: number, count: number) {
  const thick = r * 0.34;
  for (let i = 0; i < count; i++) {
    const y = bottom - i * thick;
    const dx = [0, 3, -2, 4, -3, 1, 3][i % 7] ?? 0;
    const side = new Path2D();
    side.ellipse(x + dx, y, r, r * 0.4, 0, 0, Math.PI);
    side.lineTo(x + dx - r, y - thick);
    side.ellipse(x + dx, y - thick, r, r * 0.4, 0, Math.PI, 0, true);
    side.closePath();
    shape(pen, OCHRE, side, 3.5);
    shape(pen, GOLD, ovalPath(x + dx, y - thick, r, r * 0.4), 3.5);
  }
  const top = bottom - count * thick;
  const dx = [0, 3, -2, 4, -3, 1, 3][(count - 1) % 7] ?? 0;
  ink(pen, ovalPath(x + dx, top, r * 0.72, r * 0.27), 2.5, "#8d6a22");
}

const BURLAP = "#cda873";
const BURLAP_DARK = "#a67f4b";

/** A full money bag, tied with a rope. */
function bag(pen: Pen, x: number, y: number, scale: number, turn = 0) {
  at(pen, x, y, scale, turn, () => {
    // The gathered top.
    shape(
      pen,
      BURLAP,
      "M -22 -72 C -40 -92 -52 -112 -44 -122 C -30 -128 -26 -114 -16 -118 C -8 -130 8 -130 14 -118 C 24 -114 32 -128 46 -120 C 52 -108 38 -90 22 -72 Z",
    );
    const belly =
      "M -20 -74 C -60 -50 -104 0 -104 52 C -104 96 -60 104 0 104 C 60 104 104 96 104 52 C 104 0 60 -50 20 -74 Z";
    shape(pen, BURLAP, belly);
    within(pen, belly, () => {
      spot(pen, "rgba(120, 84, 40, 0.3)", 70, 60, 60, 90);
      const rnd = random(12);
      for (let i = 0; i < 46; i++) {
        const px = -96 + rnd() * 192;
        const py = -50 + rnd() * 150;
        ink(pen, `M ${px} ${py} l 8 0 m -4 -4 l 0 8`, 1.3, BURLAP_DARK);
      }
    });
    ink(pen, belly, 4);
    ink(
      pen,
      "M -14 -62 C -30 -40 -44 -24 -52 -4 M 4 -62 C 6 -44 4 -30 8 -14 M 18 -62 C 34 -44 46 -28 58 -12",
      3,
      BURLAP_DARK,
    );
    ink(pen, "M -28 -74 Q 0 -62 28 -74", 13);
    ink(pen, "M -28 -74 Q 0 -62 28 -74", 7, "#e9d7ab");
    ink(
      pen,
      "M 22 -70 C 40 -62 44 -44 38 -34 M 24 -72 C 48 -70 58 -58 56 -46",
      5,
    );
    coin(pen, -4, 34, 36);
  });
}

/** Nothing: a bag that has gone flat, a patch, and the moth that lived in it. */
function emptyBag(pen: Pen) {
  const { x, y } = MIDDLE;
  at(pen, x - 8, y + 34, 1.24, 0, () => {
    const sack =
      "M -70 -44 C -50 -58 40 -62 66 -46 C 60 -20 84 10 104 44 C 122 78 96 92 40 88 C 0 94 -40 86 -78 90 C -116 90 -122 66 -100 42 C -80 14 -62 -14 -70 -44 Z";
    shape(pen, BURLAP, sack);
    within(pen, sack, () => {
      spot(pen, "rgba(120, 84, 40, 0.3)", 70, 70, 80, 50);
      const rnd = random(8);
      for (let i = 0; i < 40; i++) {
        const px = -104 + rnd() * 208;
        const py = -30 + rnd() * 116;
        ink(pen, `M ${px} ${py} l 8 0 m -4 -4 l 0 8`, 1.3, BURLAP_DARK);
      }
    });
    ink(pen, sack, 4);
    // The mouth of the bag hangs open.
    shape(
      pen,
      "#4a3421",
      "M -70 -44 C -50 -64 44 -68 66 -46 C 44 -30 -46 -28 -70 -44 Z",
    );
    ink(
      pen,
      "M -44 -18 C -40 4 -52 22 -62 40 M 30 -20 C 34 2 50 18 62 34 M -10 -22 Q -6 -4 -12 10",
      3,
      BURLAP_DARK,
    );
    // A patch, sewn on crooked.
    at(pen, 10, 44, 1, 0.16, () => {
      shape(pen, "#8f9c8a", "M -26 -22 L 24 -26 L 28 20 L -22 24 Z", 3);
      ink(
        pen,
        "M -32 -12 H -20 M -32 6 H -20 M -8 -30 V -18 M 12 -31 V -19 M 20 -8 H 34 M 22 10 H 34 M -4 16 V 30 M 14 14 V 28",
        2.5,
      );
    });
  });
  // The moth and the way it came.
  ink(
    pen,
    `M ${x - 8} ${y - 30} C ${x + 60} ${y - 70} ${x - 50} ${y - 90} ${x + 10} ${y - 122}`,
    0.01,
  );
  pen.ctx.save();
  pen.ctx.setLineDash([3, 11]);
  ink(
    pen,
    `M ${x - 6} ${y - 34} C ${x + 70} ${y - 54} ${x - 66} ${y - 88} ${x + 14} ${y - 112}`,
    4,
  );
  pen.ctx.restore();
  at(pen, x + 36, y - 140, 1.15, 0.35, () => {
    bothSides(pen, () => {
      shape(
        pen,
        "#d9cdb0",
        "M 3 -4 C 20 -34 50 -34 52 -20 C 52 0 24 10 3 6 Z",
        3,
      );
      shape(pen, "#bfae8a", "M 3 4 C 22 6 38 18 32 30 C 20 38 6 24 2 12 Z", 3);
      spot(pen, INK, 34, -18, 4);
      ink(pen, "M 2 -14 C 6 -26 12 -30 18 -30", 2.5);
    });
    shape(pen, "#8a7350", ovalPath(0, 2, 6, 17), 3);
  });
}

const PICTURES: Record<MoneyValue, (pen: Pen) => void> = {
  0: emptyBag,
  10: (pen) => coin(pen, MIDDLE.x, MIDDLE.y, 92),
  50: (pen) => {
    const { x, y } = MIDDLE;
    pile(pen, x + 52, y + 74, 62, 6);
    pile(pen, x - 58, y + 96, 62, 3);
  },
  100: (pen) => bag(pen, MIDDLE.x, MIDDLE.y + 10, 1.3),
  200: (pen) => {
    const { x, y } = MIDDLE;
    bag(pen, x + 58, y - 40, 0.98, 0.1);
    bag(pen, x - 50, y + 44, 1.06, -0.06);
  },
  500: (pen) => {
    const { x, y } = MIDDLE;
    bag(pen, x - 2, y - 70, 0.94);
    bag(pen, x - 82, y + 30, 0.84, -0.12);
    bag(pen, x + 82, y + 30, 0.84, 0.12);
    pile(pen, x - 4, y + 118, 44, 4);
    coin(pen, x - 70, y + 122, 25);
    coin(pen, x + 66, y + 124, 25);
  },
};

/** The size digits are measured at, before they are stretched into place. */
const DIGIT_SIZE = 200;

/**
 * A value, centred in a box. The café's typeface has digits that dance up and down, so a 1000
 * is hardly higher than a small letter. Here every digit is stretched to the full height, like
 * the wooden type on a market poster.
 */
export function drawValue(
  ctx: Ctx,
  value: number,
  box: { x: number; y: number; w: number; h: number },
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `700 ${DIGIT_SIZE}px ${SERIF}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const digits = [...String(value)].map((digit) => {
    const m = ctx.measureText(digit);
    return {
      digit,
      left: m.actualBoundingBoxLeft,
      bottom: m.actualBoundingBoxDescent,
      width: m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
      height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
    };
  });
  const gap = 10;
  const total =
    digits.reduce((sum, d) => sum + d.width, 0) + gap * (digits.length - 1);
  // Never wider than the digits really are at this height.
  const sx = Math.min(box.w / total, (box.h / DIGIT_SIZE) * 1.5);
  let x = box.x + (box.w - total * sx) / 2;
  for (const d of digits) {
    ctx.save();
    ctx.translate(x + d.left * sx, box.y + box.h);
    ctx.scale(sx, box.h / d.height);
    ctx.fillText(d.digit, 0, -d.bottom);
    ctx.restore();
    x += (d.width + gap) * sx;
  }
  ctx.restore();
}

export function drawMoneyCard(ctx: Ctx, value: MoneyValue) {
  const [color, dark] = NOTE_INK[value];
  const pen: Pen = { ctx, weight: 1, icon: false };
  const [w, h] = [CARD_ART_WIDTH, CARD_ART_HEIGHT];
  paper(ctx, 200 + value);

  // The printed field with its curling lines.
  const field = new Path2D();
  field.roundRect(26, 26, w - 52, h - 52, 18);
  shape(pen, color, field, 0);
  within(pen, field, () => {
    const pale = "rgba(246, 238, 219, 0.3)";
    for (const r of [236, 286, 336, 386]) {
      lace(ctx, MIDDLE.x, MIDDLE.y, r, 26, 24, pale, 6);
    }
  });
  ink(pen, field, 5, dark);

  // The oval window in the middle, with a woven edge.
  const window = ovalPath(MIDDLE.x, MIDDLE.y, 196, 222);
  shape(pen, "#f3e9d2", window, 0);
  within(pen, window, () => {
    lace(ctx, MIDDLE.x, MIDDLE.y, 120, 60, 9, `${color}55`, 8);
  });
  ink(pen, window, 10, dark);
  ink(pen, window, 4, CREAM);
  PICTURES[value](pen);

  bothWays(ctx, () => {
    drawValue(ctx, value, { x: 43, y: 48, w: 122, h: 88 }, dark);
    drawValue(ctx, value, { x: 40, y: 44, w: 122, h: 88 }, "#fbf5e4");
  });
  wear(ctx, 300 + value);
}

/** The back of the money: a blue banknote with a single coin. */
export function drawMoneyBack(ctx: Ctx) {
  const pen: Pen = { ctx, weight: 1, icon: false };
  const [w, h] = [CARD_ART_WIDTH, CARD_ART_HEIGHT];
  paper(ctx, 401);
  const field = new Path2D();
  field.roundRect(34, 34, w - 68, h - 68, 18);
  shape(pen, "#2f4d66", field, 0);
  within(pen, field, () => {
    for (const r of [150, 200, 250, 300, 350, 400]) {
      lace(ctx, MIDDLE.x, MIDDLE.y, r, 28, 18, "rgba(241, 231, 210, 0.42)", 6);
    }
  });
  const frame = new Path2D();
  frame.roundRect(52, 52, w - 104, h - 104, 10);
  ink(pen, frame, 5, CREAM);
  shape(pen, "#2f4d66", ovalPath(MIDDLE.x, MIDDLE.y, 118), 0);
  lace(ctx, MIDDLE.x, MIDDLE.y, 102, 14, 16, CREAM, 6);
  coin(pen, MIDDLE.x, MIDDLE.y, 70);
  wear(ctx, 402);
}
