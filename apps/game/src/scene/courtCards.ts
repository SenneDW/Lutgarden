import { type Card, isRed, KING, QUEEN, type Suit } from "@lutgarden/engine";
import {
  isJoker,
  type Joker,
  type Card as PlayingCard,
} from "@lutgarden/presidenten";
import { drawPip } from "./suits";

/**
 * The boer, dame, heer and joker as on a well-printed deck: four inks on white stock, every surface
 * modelled with a soft tone and fine engraved lines, and two halves that meet along a sash.
 * Our own figures, drawn with canvas paths in a panel of 312 × 592: a half is 296 high.
 */
export const COURT_WIDTH = 312;
export const COURT_HEIGHT = 592;
const CX = COURT_WIDTH / 2;
const MID = COURT_HEIGHT / 2;
/** How far the sash between the halves drops from the middle to the side of the panel. */
const SLANT = 38;

const INK = "#1b1718";
const RED = "#c3242e";
const BLUE = "#27467f";
const GOLD = "#e3ad3b";
const WHITE = "#f7f4ec";
const FLESH = "#f4dac3";
const GREEN = "#3f6b4a";

type Ctx = CanvasRenderingContext2D;
/** A cubic curve: start, two handles, end. */
type Curve = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** How each suit's court is dressed: no two of the twelve are the same. */
interface Dress {
  main: string;
  second: string;
  lining: string;
  hair: { heer: string; dame: string; boer: string };
  motif: "suit" | "lattice" | "rings" | "stripes";
}
const DRESS: Record<Suit, Dress> = {
  hearts: {
    main: RED,
    second: BLUE,
    lining: GOLD,
    hair: { heer: "#c99a4b", dame: "#d6a24a", boer: "#b9793a" },
    motif: "suit",
  },
  diamonds: {
    main: RED,
    second: GREEN,
    lining: GOLD,
    hair: { heer: "#d9d4c8", dame: "#a9532b", boer: "#d3a04c" },
    motif: "lattice",
  },
  spades: {
    main: BLUE,
    second: RED,
    lining: GOLD,
    hair: { heer: "#cfccc6", dame: "#4a3228", boer: "#4b3428" },
    motif: "rings",
  },
  clubs: {
    main: BLUE,
    second: GOLD,
    lining: RED,
    hair: { heer: "#6b4630", dame: "#8b4d2b", boer: "#84502e" },
    motif: "suit",
  },
};

const path = (draw: (p: Path2D) => void): Path2D => {
  const p = new Path2D();
  draw(p);
  return p;
};
const m = (side: number, x: number) => CX + side * x;

function line(ctx: Ctx, p: Path2D, width: number, color = INK) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(p);
}

/** Draws inside a path only. */
function within(ctx: Ctx, p: Path2D, draw: () => void) {
  ctx.save();
  ctx.clip(p);
  draw();
  ctx.restore();
}

/**
 * A surface: its colour, whatever pattern lies on it, light from the left and shade on the
 * right between `x0` and `x1`, and an ink outline.
 */
function surface(
  ctx: Ctx,
  p: Path2D,
  color: string,
  [x0, x1]: readonly [number, number],
  { width = 2.2, shade = 0.34, pattern }: SurfaceOptions = {},
) {
  ctx.fillStyle = color;
  ctx.fill(p);
  within(ctx, p, () => {
    pattern?.();
    const light = ctx.createLinearGradient(x0, 0, x1, 0);
    light.addColorStop(0, "rgba(30, 14, 30, 0.1)");
    light.addColorStop(0.24, "rgba(255, 250, 235, 0.2)");
    light.addColorStop(0.5, "rgba(255, 250, 235, 0)");
    light.addColorStop(1, `rgba(30, 14, 34, ${shade})`);
    ctx.fillStyle = light;
    ctx.fillRect(x0 - 20, -20, x1 - x0 + 40, COURT_HEIGHT);
  });
  if (width > 0) line(ctx, p, width);
}
interface SurfaceOptions {
  width?: number;
  shade?: number;
  pattern?: () => void;
}

const between = (a: Curve, b: Curve, t: number) =>
  a.map((v, i) => v + ((b[i] ?? v) - v) * t) as unknown as Curve;
const curve = (p: Path2D, c: Curve) => {
  p.moveTo(c[0], c[1]);
  p.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]);
};

/**
 * Hair, a beard, a feather: everything between two curves, with fine lines that run along
 * with both, the way an engraver draws it.
 */
function strands(
  ctx: Ctx,
  a: Curve,
  b: Curve,
  color: string,
  count: number,
  width = 1.9,
) {
  const p = path((q) => {
    curve(q, a);
    q.lineTo(b[6], b[7]);
    q.bezierCurveTo(b[4], b[5], b[2], b[3], b[0], b[1]);
    q.closePath();
  });
  const xs = [a[0], a[2], a[6], b[0], b[2], b[6]];
  surface(ctx, p, color, [Math.min(...xs), Math.max(...xs)], {
    width: 0,
    shade: 0.3,
  });
  within(ctx, p, () => {
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const dark = i % 3 !== 0;
      line(
        ctx,
        path((q) => curve(q, between(a, b, t))),
        dark ? 0.95 : 1.3,
        dark ? "rgba(27, 20, 18, 0.62)" : "rgba(255, 246, 222, 0.5)",
      );
    }
  });
  line(ctx, p, width);
}

/** Where a lock of hair runs: x from the middle of the panel, y, and half its width there. */
type Spine = readonly (readonly [number, number, number])[];

/**
 * A loose lock of long hair that waves along its spine and tapers to a point. The hairs run
 * along with it, but not all from end to end, so that it looks combed and not striped.
 */
function lock(ctx: Ctx, side: number, spine: Spine, color: string) {
  const last = spine.length - 1;
  const at = (i: number) => spine[Math.min(last, Math.max(0, i))] ?? [0, 0, 0];
  /** The point at knot `i`, `t` of the half width to the side of the spine. */
  const beside = (i: number, t: number) => {
    const [x, y, half] = at(i);
    const [dx, dy] = [at(i + 1)[0] - at(i - 1)[0], at(i + 1)[1] - at(i - 1)[1]];
    const long = Math.hypot(dx, dy) || 1;
    return [
      m(side, x + (dy / long) * half * t),
      y - (dx / long) * half * t,
    ] as const;
  };
  /** A smooth line through the knots, onwards from where the path is. */
  const run = (p: Path2D, t: number, from: number, to: number) => {
    const step = Math.sign(to - from);
    for (let i = from; i !== to; i += step) {
      const inside = (k: number) => Math.min(last, Math.max(0, k));
      const [a, b, c, d] = [i - step, i, i + step, i + 2 * step].map((k) =>
        beside(inside(k), t),
      ) as [Point, Point, Point, Point];
      p.bezierCurveTo(
        b[0] + (c[0] - a[0]) / 6,
        b[1] + (c[1] - a[1]) / 6,
        c[0] - (d[0] - b[0]) / 6,
        c[1] - (d[1] - b[1]) / 6,
        c[0],
        c[1],
      );
    }
  };
  const shape = path((p) => {
    p.moveTo(...beside(0, -1));
    run(p, -1, 0, last);
    p.lineTo(...beside(last, 1));
    run(p, 1, last, 0);
    p.closePath();
  });
  const xs = spine.flatMap(([x, , half]) => [
    m(side, x - half),
    m(side, x + half),
  ]);
  surface(ctx, shape, color, [Math.min(...xs), Math.max(...xs)], { width: 0 });
  within(ctx, shape, () => {
    for (let i = 1; i < 8; i++) {
      const t = (i / 8) * 2 - 1;
      const light = i % 3 === 0;
      line(
        ctx,
        path((p) => {
          const from = (i * 2) % 3;
          p.moveTo(...beside(from, t));
          run(p, t, from, last - (i % 2));
        }),
        light ? 1.4 : 0.9,
        light ? "rgba(255, 222, 170, 0.34)" : "rgba(27, 16, 14, 0.5)",
      );
    }
  });
  line(ctx, shape, 1.9);
}
type Point = readonly [number, number];

/** A curl at the end of a lock: a little rolled-up spiral. */
function curl(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  side: number,
  c: string,
) {
  const disc = path((p) => p.arc(x, y, r, 0, Math.PI * 2));
  surface(ctx, disc, c, [x - r, x + r], { width: 1.8, shade: 0.3 });
  line(
    ctx,
    path((p) => {
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const a = -Math.PI / 2 + side * t * Math.PI * 3.4;
        const q = r * (0.82 - t * 0.68);
        const [px, py] = [x + Math.cos(a) * q, y + Math.sin(a) * q];
        if (i === 0) p.moveTo(px, py);
        else p.lineTo(px, py);
      }
    }),
    1.1,
  );
}

/** The pattern woven into a robe. */
function weave(ctx: Ctx, card: Card, color: string, ink: string) {
  const { motif } = DRESS[card.suit];
  const step = motif === "stripes" ? 16 : 30;
  ctx.save();
  if (motif === "lattice") {
    const p = path((q) => {
      for (let d = -420; d < 760; d += step) {
        q.moveTo(d, 100);
        q.lineTo(d + 190, 420);
        q.moveTo(d, 100);
        q.lineTo(d - 190, 420);
      }
    });
    line(ctx, p, 1.6, color);
  }
  for (let row = 0; row < 12; row++) {
    for (let col = -1; col < 13; col++) {
      const x = CX + (col - 5.5) * step + (row % 2 ? step / 2 : 0);
      const y = 158 + row * step * 0.62;
      if (motif === "suit") drawPip(ctx, card.suit, color, x, y, 11.5);
      else if (motif === "lattice") continue;
      else {
        const ring = path((p) => p.arc(x, y, 6.4, 0, Math.PI * 2));
        line(ctx, ring, 2, color);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  // Folds: long soft lines from the shoulders down.
  for (const side of [-1, 1]) {
    for (const [x0, x1, w, a] of [
      [70, 74, 9, 0.2],
      [98, 112, 12, 0.24],
      [52, 46, 5, 0.18],
      [120, 138, 6, 0.2],
    ] as const) {
      const fold = path((p) => {
        p.moveTo(m(side, x0), 176);
        p.bezierCurveTo(
          m(side, x0 + 8),
          230,
          m(side, x1 - 6),
          290,
          m(side, x1),
          380,
        );
      });
      line(ctx, fold, w, `rgba(20, 10, 26, ${a})`);
      line(ctx, fold, 1.2, ink);
    }
  }
}

function eyes(ctx: Ctx, y: number, apart: number, iris: string, lash: number) {
  for (const side of [-1, 1]) {
    const x = m(side, apart);
    const eye = path((p) => {
      p.moveTo(x - 8.5, y + 1);
      p.quadraticCurveTo(x - 1, y - 7, x + 8.5, y + (side > 0 ? 0 : 1));
      p.quadraticCurveTo(x, y + 5, x - 8.5, y + 1);
    });
    ctx.fillStyle = "#fffdf6";
    ctx.fill(eye);
    within(ctx, eye, () => {
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.arc(x - 0.8, y - 0.6, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x - 0.8, y - 0.6, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillRect(x - 2.8, y - 3, 1.7, 1.7);
    });
    line(
      ctx,
      path((p) => {
        p.moveTo(x - 9, y + 1.5);
        p.quadraticCurveTo(x - 1, y - 7.2, x + 9, y + 0.5);
      }),
      lash,
    );
    line(
      ctx,
      path((p) => {
        p.moveTo(x - 7, y - 6);
        p.quadraticCurveTo(x, y - 11, x + 7.5, y - 5.5);
        p.moveTo(x - 6, y + 4.4);
        p.quadraticCurveTo(x, y + 7.2, x + 6.5, y + 3.8);
      }),
      0.8,
      "rgba(80, 40, 30, 0.75)",
    );
  }
}

interface Features {
  half: number;
  iris: string;
  brow: string;
  lips: string;
  soft: boolean;
  /** How far out the jaw runs, as a part of the half width. */
  jaw?: number;
}

/** A face seen from the front, lit from the left. The chin is at y = 156. */
function face(
  ctx: Ctx,
  { half, iris, brow, lips, soft, jaw = 0.82 }: Features,
) {
  const h = half;
  const p = path((q) => {
    q.moveTo(CX - h, 96);
    q.bezierCurveTo(CX - h - 1, 122, CX - h * jaw, 138, CX - 11, 153);
    q.quadraticCurveTo(CX, 160, CX + 11, 153);
    q.bezierCurveTo(CX + h * jaw, 138, CX + h + 1, 122, CX + h, 96);
    q.bezierCurveTo(CX + h, 58, CX - h, 58, CX - h, 96);
  });
  surface(ctx, p, FLESH, [CX - h, CX + h], { shade: 0.2, width: 1.9 });
  within(ctx, p, () => {
    for (const side of [-1, 1]) {
      const [x, y] = [m(side, h * 0.62), 126];
      const blush = ctx.createRadialGradient(x, y, 0, x, y, 13);
      blush.addColorStop(0, `rgba(205, 70, 60, ${soft ? 0.36 : 0.24})`);
      blush.addColorStop(1, "rgba(205, 70, 60, 0)");
      ctx.fillStyle = blush;
      ctx.fillRect(x - 14, y - 14, 28, 28);
    }
    // Engraved shade down the far cheek.
    const hatch = path((q) => {
      for (let i = 0; i < 9; i++) {
        const y = 112 + i * 4.6;
        q.moveTo(CX + h + 1, y - 3);
        q.lineTo(CX + h * (0.74 - i * 0.025), y + 1.5);
      }
    });
    line(ctx, hatch, 0.75, "rgba(110, 55, 40, 0.6)");
  });
  eyes(ctx, 109, h * 0.43, iris, soft ? 2.5 : 2.1);
  for (const side of [-1, 1]) {
    const x = m(side, h * 0.43);
    const lift = soft ? 1.5 : 0;
    ctx.fillStyle = brow;
    ctx.fill(
      path((q) => {
        q.moveTo(x - side * 9, 98 - lift);
        q.quadraticCurveTo(x + side * 1, 91 - lift * 2, x + side * 11, 98);
        q.quadraticCurveTo(
          x + side * 1,
          (soft ? 93.5 : 95.5) - lift * 2,
          x - side * 9,
          (soft ? 100 : 101.5) - lift,
        );
      }),
    );
  }
  // The nose: one line down the shaded side, the tip and the nostrils.
  ctx.fillStyle = "rgba(150, 80, 55, 0.2)";
  ctx.fill(
    path((q) => {
      q.moveTo(CX + 2, 103);
      q.quadraticCurveTo(CX + 4, 118, CX + 8, 127);
      q.lineTo(CX + 1, 130);
      q.closePath();
    }),
  );
  line(
    ctx,
    path((q) => {
      q.moveTo(CX + 4.5, 101);
      q.bezierCurveTo(CX + 2.5, 112, CX + 4.5, 119, CX + 7.6, 125);
      q.quadraticCurveTo(CX + 8.4, 129.5, CX + 3.5, 129);
      q.quadraticCurveTo(CX, 132, CX - 3.5, 129);
      q.quadraticCurveTo(CX - 7.4, 129, CX - 6.2, 125);
    }),
    1.35,
    "#5b2f25",
  );
  // The mouth.
  const w = soft ? 9.5 : 10.5;
  ctx.fillStyle = lips;
  ctx.fill(
    path((q) => {
      q.moveTo(CX - w, 140);
      q.quadraticCurveTo(CX - 4, 135.4, CX, 137.4);
      q.quadraticCurveTo(CX + 4, 135.4, CX + w, 140);
      q.quadraticCurveTo(CX, soft ? 149 : 146, CX - w, 140);
    }),
  );
  line(
    ctx,
    path((q) => {
      q.moveTo(CX - w - 1, 139.6);
      q.quadraticCurveTo(CX - 3, 141.8, CX, 140.6);
      q.quadraticCurveTo(CX + 3, 141.8, CX + w + 1, 139.4);
    }),
    1.2,
    "#5a1a1c",
  );
}

function neck(ctx: Ctx, half: number) {
  const p = path((q) => {
    q.moveTo(CX - half, 138);
    q.quadraticCurveTo(CX - half + 1, 166, CX - half - 10, 178);
    q.lineTo(CX + half + 10, 178);
    q.quadraticCurveTo(CX + half - 1, 166, CX + half, 138);
    q.closePath();
  });
  surface(ctx, p, FLESH, [CX - half - 6, CX + half + 6], { shade: 0.42 });
}

/** The robe: wide shoulders that run on to the sash. */
function robe(ctx: Ctx, card: Card, wide: number) {
  const dress = DRESS[card.suit];
  const p = path((q) => {
    q.moveTo(CX - 24, 160);
    q.bezierCurveTo(CX - 62, 164, CX - wide + 6, 172, CX - wide, 208);
    q.quadraticCurveTo(CX - wide - 14, 280, CX - wide - 16, 400);
    q.lineTo(CX + wide + 16, 400);
    q.quadraticCurveTo(CX + wide + 14, 280, CX + wide, 208);
    q.bezierCurveTo(CX + wide - 6, 172, CX + 62, 164, CX + 24, 160);
    q.closePath();
  });
  surface(ctx, p, dress.main, [CX - wide - 10, CX + wide + 10], {
    width: 2.6,
    pattern: () =>
      weave(ctx, card, "rgba(236, 187, 84, 0.92)", "rgba(20, 10, 20, 0.7)"),
  });
}

/** A strip down the front, with an edge of gold. */
function front(ctx: Ctx, color: string, top: number, a: number, b: number) {
  const strip = (extra: number) =>
    path((q) => {
      q.moveTo(CX - a - extra, top);
      q.lineTo(CX - b - extra, 400);
      q.lineTo(CX + b + extra, 400);
      q.lineTo(CX + a + extra, top);
      q.closePath();
    });
  surface(ctx, strip(5), GOLD, [CX - b, CX + b], { width: 1.9 });
  surface(ctx, strip(0), color, [CX - b, CX + b], { width: 1.5 });
}

function gem(ctx: Ctx, x: number, y: number, r: number, color: string) {
  const p = path((q) => q.arc(x, y, r, 0, Math.PI * 2));
  surface(ctx, p, color, [x - r, x + r], { width: 1.2 });
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

/** A crown on the head: a bowed band with jewels and leaves of gold standing on it. */
function crown(
  ctx: Ctx,
  half: number,
  base: number,
  tall: number,
  cap: string | null,
) {
  const band = 15;
  const bow = 9;
  const rim = (y: number, x: number) => y + bow * (1 - (x / half) ** 2);
  if (cap) {
    const velvet = path((q) => {
      q.moveTo(CX - half + 2, base - band);
      q.bezierCurveTo(
        CX - half - 6,
        base - tall * 1.05,
        CX - 14,
        base - tall * 1.12,
        CX,
        base - tall * 0.92,
      );
      q.bezierCurveTo(
        CX + 14,
        base - tall * 1.12,
        CX + half + 6,
        base - tall * 1.05,
        CX + half - 2,
        base - band,
      );
      q.quadraticCurveTo(CX, base + bow, CX - half + 2, base - band);
    });
    surface(ctx, velvet, cap, [CX - half, CX + half]);
    line(
      ctx,
      path((q) => {
        for (const x of [-26, -13, 13, 26]) {
          q.moveTo(CX + x * 1.05, base - band);
          q.quadraticCurveTo(
            CX + x * 1.3,
            base - tall * 0.7,
            CX + x * 0.6,
            base - tall,
          );
        }
      }),
      1,
      "rgba(20, 8, 16, 0.65)",
    );
  }
  // Five leaves, the outer ones leaning outwards; the middle one stands in front.
  for (const i of [-2, 2, -1, 1, 0]) {
    const x = i * half * 0.46;
    const size = (i === 0 ? 0.78 : i % 2 ? 0.5 : 0.66) * tall;
    ctx.save();
    ctx.translate(CX + x, rim(base - band, x) + 2);
    ctx.rotate(i * 0.13);
    const leaf = path((q) => {
      const s = size;
      q.moveTo(-s * 0.14, 0);
      q.bezierCurveTo(
        -s * 0.1,
        -s * 0.3,
        -s * 0.36,
        -s * 0.3,
        -s * 0.34,
        -s * 0.52,
      );
      q.bezierCurveTo(
        -s * 0.3,
        -s * 0.66,
        -s * 0.14,
        -s * 0.56,
        -s * 0.13,
        -s * 0.5,
      );
      q.quadraticCurveTo(-s * 0.18, -s * 0.8, 0, -s);
      q.quadraticCurveTo(s * 0.18, -s * 0.8, s * 0.13, -s * 0.5);
      q.bezierCurveTo(
        s * 0.14,
        -s * 0.56,
        s * 0.3,
        -s * 0.66,
        s * 0.34,
        -s * 0.52,
      );
      q.bezierCurveTo(s * 0.36, -s * 0.3, s * 0.1, -s * 0.3, s * 0.14, 0);
      q.closePath();
    });
    surface(ctx, leaf, GOLD, [-size * 0.3, size * 0.34], { width: 1.8 });
    line(
      ctx,
      path((q) => {
        q.moveTo(0, -4);
        q.lineTo(0, -size * 0.72);
      }),
      0.9,
      "rgba(80, 45, 10, 0.8)",
    );
    ctx.restore();
    if (i !== 1 && i !== -1) {
      const tip = size + 2;
      gem(
        ctx,
        CX + x + Math.sin(i * 0.13) * tip,
        rim(base - band, x) - Math.cos(i * 0.13) * tip,
        i === 0 ? 4.6 : 3.8,
        WHITE,
      );
    }
  }
  const ring = path((q) => {
    q.moveTo(CX - half, base - band);
    q.quadraticCurveTo(CX, base - band + bow * 2, CX + half, base - band);
    q.lineTo(CX + half - 2, base);
    q.quadraticCurveTo(CX, base + bow * 2, CX - half + 2, base);
    q.closePath();
  });
  surface(ctx, ring, GOLD, [CX - half, CX + half]);
  for (const i of [-2, -1, 0, 1, 2]) {
    const x = i * half * 0.38;
    const y = rim(base - band / 2, x);
    if (i % 2) gem(ctx, CX + x, y, 3.2, WHITE);
    else gem(ctx, CX + x, y, 4.4, i === 0 ? RED : BLUE);
  }
}

/** A fist around something upright at `x`: four fingers in front, the thumb across them. */
function fist(ctx: Ctx, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const back = path((q) => q.roundRect(-15, -17, 27, 36, 10));
  surface(ctx, back, FLESH, [-15, 16], { width: 1.8 });
  for (let i = 0; i < 4; i++) {
    const top = -16 + i * 8.4;
    const finger = path((q) =>
      q.roundRect(-13 + (i === 3 ? 2 : 0), top, 28 - i * 1.4, 9, 4.5),
    );
    surface(ctx, finger, FLESH, [-13, 17], { width: 1.4, shade: 0.24 });
    line(
      ctx,
      path((q) => {
        q.moveTo(10 - i, top + 2.6);
        q.quadraticCurveTo(12.4 - i, top + 4.4, 10 - i, top + 6.2);
      }),
      0.7,
      "rgba(110, 55, 40, 0.8)",
    );
  }
  const thumb = path((q) => {
    q.moveTo(-15, 4);
    q.bezierCurveTo(-18, -8, -11, -15, -3, -20);
    q.quadraticCurveTo(4, -22, 4, -16);
    q.quadraticCurveTo(-3, -10, -5, 0);
    q.quadraticCurveTo(-9, 9, -15, 4);
  });
  surface(ctx, thumb, FLESH, [-17, 5], { width: 1.5, shade: 0.18 });
  ctx.restore();
}

/** The forearm that comes up in front of the robe, with a turned-back cuff. */
function sleeve(ctx: Ctx, x: number, y: number, color: string, cuff: string) {
  const arm = path((q) => {
    q.moveTo(x - 17, y + 12);
    q.bezierCurveTo(x - 30, y + 40, x - 46, y + 60, x - 44, 400);
    q.lineTo(x + 44, 400);
    q.bezierCurveTo(x + 40, y + 80, x + 28, y + 40, x + 17, y + 12);
    q.closePath();
  });
  surface(ctx, arm, color, [x - 40, x + 36], { width: 2.3, shade: 0.4 });
  within(ctx, arm, () => {
    line(
      ctx,
      path((q) => {
        for (const [a, b] of [
          [-9, -24],
          [0, -4],
          [9, 18],
        ] as const) {
          q.moveTo(x + a, y + 24);
          q.quadraticCurveTo(x + a * 1.2, y + 60, x + b, y + 110);
        }
      }),
      1.1,
      "rgba(20, 8, 16, 0.7)",
    );
  });
  const band = path((q) => {
    q.moveTo(x - 23, y + 14);
    q.quadraticCurveTo(x, y + 24, x + 23, y + 14);
    q.lineTo(x + 28, y + 31);
    q.quadraticCurveTo(x, y + 42, x - 28, y + 31);
    q.closePath();
  });
  surface(ctx, band, cuff, [x - 26, x + 26]);
}

/** White fur with its little black tails. */
function ermine(ctx: Ctx) {
  const p = path((q) => {
    q.moveTo(CX - 26, 160);
    q.bezierCurveTo(CX - 84, 164, CX - 130, 180, CX - 136, 216);
    q.quadraticCurveTo(CX - 139, 236, CX - 128, 246);
    q.quadraticCurveTo(CX - 110, 236, CX - 96, 237);
    q.quadraticCurveTo(CX - 70, 224, CX - 54, 236);
    q.quadraticCurveTo(CX - 30, 226, CX, 246);
    q.quadraticCurveTo(CX + 30, 226, CX + 54, 236);
    q.quadraticCurveTo(CX + 70, 224, CX + 96, 237);
    q.quadraticCurveTo(CX + 110, 236, CX + 128, 246);
    q.quadraticCurveTo(CX + 139, 236, CX + 136, 216);
    q.bezierCurveTo(CX + 130, 180, CX + 84, 164, CX + 26, 160);
    q.closePath();
  });
  surface(ctx, p, WHITE, [CX - 136, CX + 136], { width: 2.4, shade: 0.26 });
  for (const side of [-1, 1]) {
    for (const [x, y, turn] of [
      [44, 186, 0.1],
      [74, 192, 0.22],
      [104, 200, 0.36],
      [58, 214, 0.12],
      [90, 219, 0.26],
      [120, 226, 0.4],
    ] as const) {
      ctx.save();
      ctx.translate(m(side, x), y);
      ctx.rotate(-side * turn);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(4.6, 5, 0, 8);
      ctx.quadraticCurveTo(-4.6, 5, 0, -7);
      ctx.fill();
      for (const d of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.arc(d, -9 - (d === 0 ? 2 : 0), 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

const steel: Paint = "#c9ced4";
type Paint = string;

/** A pole, a grip or a blade standing upright at `x`. */
function upright(
  ctx: Ctx,
  x: number,
  top: number,
  half: number,
  color: Paint,
  bottom = 400,
) {
  const p = path((q) => q.rect(x - half, top, half * 2, bottom - top));
  surface(ctx, p, color, [x - half, x + half], { width: 1.7, shade: 0.45 });
}

/** What the heer holds: every suit something else. */
function regalia(ctx: Ctx, suit: Suit, x: number) {
  if (suit === "spades" || suit === "hearts") {
    // A sword, point up.
    const blade = path((q) => {
      q.moveTo(x, 12);
      q.lineTo(x + 7.5, 32);
      q.lineTo(x + 7.5, 186);
      q.lineTo(x - 7.5, 186);
      q.lineTo(x - 7.5, 32);
      q.closePath();
    });
    surface(ctx, blade, steel, [x - 8, x + 8], { width: 1.9, shade: 0.5 });
    line(
      ctx,
      path((q) => {
        q.moveTo(x, 26);
        q.lineTo(x, 180);
      }),
      1,
      "rgba(30, 30, 40, 0.8)",
    );
    const guard = path((q) => {
      q.moveTo(x - 30, 178);
      q.quadraticCurveTo(x, 194, x + 30, 178);
      q.quadraticCurveTo(x + 36, 184, x + 29, 190);
      q.quadraticCurveTo(x, 206, x - 29, 190);
      q.quadraticCurveTo(x - 36, 184, x - 30, 178);
    });
    upright(ctx, x, 192, 6, "#6e2f22", 262);
    surface(ctx, guard, GOLD, [x - 32, x + 32]);
    gem(ctx, x, 192, 4.4, suit === "hearts" ? BLUE : RED);
    return;
  }
  // A sceptre: a gold rod with a crowned head.
  upright(ctx, x, 60, 5.4, GOLD);
  for (const y of [82, 90, 172]) {
    const knot = path((q) => q.roundRect(x - 9, y, 18, 6, 3));
    surface(ctx, knot, GOLD, [x - 9, x + 9], { width: 1.5 });
  }
  if (suit === "clubs") {
    const ball = path((q) => q.arc(x, 56, 18, 0, Math.PI * 2));
    surface(ctx, ball, BLUE, [x - 18, x + 18], { shade: 0.5 });
    const ring = path((q) => {
      q.rect(x - 19, 52.5, 38, 7);
      q.rect(x - 3.5, 38, 7, 16);
    });
    surface(ctx, ring, GOLD, [x - 18, x + 18], { width: 1.3 });
    const cross = path((q) => {
      q.rect(x - 2.6, 14, 5.2, 24);
      q.rect(x - 9, 21, 18, 5.2);
    });
    surface(ctx, cross, GOLD, [x - 9, x + 9], { width: 1.4 });
    return;
  }
  ctx.save();
  ctx.translate(x, 46);
  for (const turn of [-0.9, 0.9, 0]) {
    ctx.save();
    ctx.rotate(turn);
    const leaf = path((q) => {
      q.moveTo(0, 16);
      q.bezierCurveTo(-18, 0, -10, -22, 0, -34);
      q.bezierCurveTo(10, -22, 18, 0, 0, 16);
    });
    surface(ctx, leaf, GOLD, [-12, 13], { width: 1.8 });
    ctx.restore();
  }
  ctx.restore();
  gem(ctx, x, 60, 5.6, RED);
}

function heer(ctx: Ctx, card: Card) {
  const dress = DRESS[card.suit];
  const hair = dress.hair.heer;
  robe(ctx, card, 134);
  front(ctx, dress.second, 200, 26, 40);
  ermine(ctx);
  // Hair to the shoulders, rolled up at the ends.
  for (const side of [-1, 1]) {
    strands(
      ctx,
      [m(side, 24), 76, m(side, 36), 104, m(side, 28), 140, m(side, 36), 172],
      [m(side, 34), 70, m(side, 72), 92, m(side, 68), 140, m(side, 60), 172],
      hair,
      9,
    );
    curl(ctx, m(side, 55), 172, 11.5, side, hair);
    curl(ctx, m(side, 38), 177, 9.5, -side, hair);
  }
  const old = card.suit === "spades" || card.suit === "diamonds";
  face(ctx, {
    half: 32,
    iris: old ? "#3c5f86" : "#6b4424",
    brow: old ? "#8f8a80" : hair,
    lips: "#b8464a",
    soft: false,
  });
  // The beard in two halves that part in the middle, and the moustache over it.
  for (const side of [-1, 1]) {
    strands(
      ctx,
      [m(side, 33), 112, m(side, 38), 152, m(side, 30), 190, m(side, 5), 222],
      [m(side, 3), 147, m(side, 6), 166, m(side, 3), 196, m(side, 0), 214],
      hair,
      13,
    );
  }
  for (const side of [-1, 1]) {
    strands(
      ctx,
      [m(side, 0.5), 131, m(side, 12), 128, m(side, 20), 142, m(side, 35), 136],
      [m(side, 0.5), 138, m(side, 12), 143, m(side, 22), 152, m(side, 35), 136],
      hair,
      5,
      1.6,
    );
  }
  crown(ctx, 42, 78, 58, dress.second === GOLD ? RED : dress.second);

  const x = CX + 108;
  regalia(ctx, card.suit, x);
  sleeve(ctx, x, 226, dress.second, WHITE);
  fist(ctx, x, 224, 1.02);
}

/** The flower in the dame's hand, a different one for every suit. */
function flower(ctx: Ctx, suit: Suit, x: number) {
  // Up into the heart of the flower, which is drawn over its end.
  const stem = path((q) => {
    q.moveTo(x, 400);
    q.bezierCurveTo(x - 3, 250, x + 5, 170, x, 74);
  });
  line(ctx, stem, 6.4);
  line(ctx, stem, 3.4, GREEN);
  for (const [side, y] of [
    [1, 150],
    [-1, 176],
  ] as const) {
    const leaf = path((q) => {
      q.moveTo(x + side * 2, y + 12);
      q.quadraticCurveTo(x + side * 6, y - 10, x + side * 28, y - 18);
      q.quadraticCurveTo(x + side * 24, y + 8, x + side * 2, y + 12);
    });
    const xs = [x + side * 2, x + side * 28].sort((a, b) => a - b);
    surface(ctx, leaf, GREEN, xs as [number, number], { width: 1.6 });
    line(
      ctx,
      path((q) => {
        q.moveTo(x + side * 4, y + 10);
        q.quadraticCurveTo(x + side * 14, y - 4, x + side * 25, y - 15);
      }),
      0.9,
    );
  }
  const petal = (turn: number, long: number, wide: number, color: string) => {
    ctx.save();
    ctx.rotate(turn);
    const p = path((q) => {
      q.moveTo(0, 4);
      q.bezierCurveTo(-wide, -long * 0.2, -wide, -long, 0, -long);
      q.bezierCurveTo(wide, -long, wide, -long * 0.2, 0, 4);
    });
    surface(ctx, p, color, [-wide * 0.8, wide * 0.8], { width: 1.6 });
    line(
      ctx,
      path((q) => {
        q.moveTo(0, -4);
        q.lineTo(0, -long * 0.66);
      }),
      0.8,
      "rgba(40, 10, 16, 0.6)",
    );
    ctx.restore();
  };
  /** The green cup that holds the petals of a flower seen from the side. */
  const cup = () => {
    const p = path((q) => {
      q.moveTo(-8, -3);
      q.quadraticCurveTo(0, 3, 8, -3);
      q.quadraticCurveTo(7, 7, 2.4, 13);
      q.lineTo(-2.4, 13);
      q.quadraticCurveTo(-7, 7, -8, -3);
    });
    surface(ctx, p, GREEN, [-8, 8], { width: 1.6 });
  };
  ctx.save();
  ctx.translate(x, 66);
  if (suit === "hearts") {
    // A rose, petals round petals.
    for (let i = 0; i < 6; i++) petal((i / 6) * Math.PI * 2, 25, 15, RED);
    for (let i = 0; i < 5; i++) petal((i / 5) * Math.PI * 2 + 0.5, 16, 10, RED);
    gem(ctx, 0, 0, 5.2, GOLD);
  } else if (suit === "diamonds") {
    // A tulip.
    ctx.translate(0, 14);
    for (const t of [-0.5, 0.5]) petal(t, 42, 15, RED);
    petal(0, 46, 16, GOLD);
    cup();
  } else if (suit === "spades") {
    // A lily.
    ctx.translate(0, 6);
    for (const t of [-1.25, 1.25, -0.62, 0.62]) petal(t, 34, 9, WHITE);
    petal(0, 38, 11, WHITE);
    for (const d of [-0.3, 0, 0.3]) {
      ctx.save();
      ctx.rotate(d);
      gem(ctx, 0, -20, 2.4, GOLD);
      ctx.restore();
    }
    cup();
  } else {
    // A daisy.
    for (let i = 0; i < 10; i++) petal((i / 10) * Math.PI * 2, 26, 7.5, WHITE);
    gem(ctx, 0, 0, 8, GOLD);
  }
  ctx.restore();
}

function dame(ctx: Ctx, card: Card) {
  const dress = DRESS[card.suit];
  const hair = dress.hair.dame;
  // The hair that falls behind the shoulders.
  for (const side of [-1, 1]) {
    lock(
      ctx,
      side,
      [
        [14, 66, 14],
        [32, 84, 20],
        [38, 112, 21],
        [40, 142, 22],
        [48, 172, 22],
        [56, 206, 20],
      ],
      hair,
    );
  }
  robe(ctx, card, 118);
  // Bare neck and shoulders in a wide neckline with a lace edge.
  const chest = path((q) => {
    q.moveTo(CX - 17, 150);
    q.bezierCurveTo(CX - 18, 168, CX - 46, 168, CX - 62, 176);
    q.quadraticCurveTo(CX - 40, 212, CX, 214);
    q.quadraticCurveTo(CX + 40, 212, CX + 62, 176);
    q.bezierCurveTo(CX + 46, 168, CX + 18, 168, CX + 17, 150);
    q.closePath();
  });
  front(ctx, dress.second, 206, 24, 36);
  line(
    ctx,
    path((q) => {
      for (let y = 226; y < 340; y += 17) {
        q.moveTo(CX - 13, y);
        q.lineTo(CX + 13, y + 12);
        q.moveTo(CX + 13, y);
        q.lineTo(CX - 13, y + 12);
      }
    }),
    2.6,
    dress.second === GOLD ? RED : GOLD,
  );
  surface(ctx, chest, FLESH, [CX - 60, CX + 62], { shade: 0.26, width: 1.8 });
  neckShade(ctx);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = CX - 63 + t * 126;
    const y = 177 + Math.sin(t * Math.PI) * 38;
    const scallop = path((q) => q.arc(x, y, 7.4, 0, Math.PI * 2));
    surface(ctx, scallop, WHITE, [x - 8, x + 8], { width: 1.4, shade: 0.16 });
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  face(ctx, {
    half: 29.5,
    iris: card.suit === "spades" ? "#5a3d22" : "#3b6a73",
    brow: "#5b3424",
    lips: RED,
    soft: true,
  });
  // Parted in the middle, with two long waves on each side that fall over the shoulders.
  for (const side of [-1, 1]) {
    lock(
      ctx,
      side,
      [
        [26, 62, 8],
        [42, 82, 10],
        [48, 108, 10],
        [48, 134, 11],
        [57, 158, 12],
        [61, 182, 11],
        [66, 207, 6],
        [63, 224, 0],
      ],
      hair,
    );
    lock(
      ctx,
      side,
      [
        [0, 62, 9],
        [17, 66, 9],
        [31, 84, 9],
        [36, 108, 8],
        [35, 132, 10],
        [43, 156, 11],
        [40, 182, 10],
        [47, 208, 7],
        [43, 232, 0],
      ],
      hair,
    );
  }
  // Pearls round the neck, with a drop.
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    gem(ctx, CX - 20 + t * 40, 166 + Math.sin(t * Math.PI) * 13, 3, WHITE);
  }
  const drop = path((q) => {
    q.moveTo(CX, 182);
    q.quadraticCurveTo(CX + 7, 194, CX, 199);
    q.quadraticCurveTo(CX - 7, 194, CX, 182);
  });
  surface(ctx, drop, dress.main, [CX - 5, CX + 5], { width: 1.4 });
  crown(ctx, 33, 66, 42, null);

  const x = CX + 106;
  flower(ctx, card.suit, x);
  sleeve(ctx, x, 226, dress.main, dress.lining);
  fist(ctx, x, 224, 0.88);
}

/** The shadow of the chin on the neck. */
function neckShade(ctx: Ctx) {
  const p = path((q) => {
    q.moveTo(CX - 17, 146);
    q.quadraticCurveTo(CX, 178, CX + 17, 146);
    q.closePath();
  });
  ctx.fillStyle = "rgba(120, 60, 40, 0.26)";
  ctx.fill(p);
}

/** What the boer carries over his shoulder. */
function weapon(ctx: Ctx, suit: Suit, x: number) {
  upright(ctx, x, 60, 4.8, "#8a5a33");
  if (suit === "spades" || suit === "diamonds") {
    // A halberd: a point, an axe blade and a hook.
    const blade = path((q) => {
      q.moveTo(x - 5, 66);
      q.quadraticCurveTo(x - 20, 70, x - 34, 54);
      q.quadraticCurveTo(x - 40, 84, x - 28, 110);
      q.quadraticCurveTo(x - 18, 92, x - 5, 94);
      q.closePath();
    });
    surface(ctx, blade, steel, [x - 38, x - 4], { shade: 0.42 });
    const hook = path((q) => {
      q.moveTo(x + 5, 70);
      q.quadraticCurveTo(x + 20, 70, x + 27, 88);
      q.quadraticCurveTo(x + 16, 82, x + 5, 86);
      q.closePath();
    });
    surface(ctx, hook, steel, [x + 4, x + 26], { shade: 0.42 });
  }
  const point = path((q) => {
    q.moveTo(x, 8);
    q.quadraticCurveTo(x + 13, 40, x + 6, 64);
    q.lineTo(x - 6, 64);
    q.quadraticCurveTo(x - 13, 40, x, 8);
  });
  surface(ctx, point, steel, [x - 10, x + 11], { shade: 0.5 });
  line(
    ctx,
    path((q) => {
      q.moveTo(x, 18);
      q.lineTo(x, 60);
    }),
    1,
  );
  const collar = path((q) => q.roundRect(x - 8.5, 60, 17, 8, 3));
  surface(ctx, collar, GOLD, [x - 8, x + 8], { width: 1.5 });
  if (suit === "hearts" || suit === "clubs") {
    // A tassel under the point.
    for (const side of [-1, 1]) {
      strands(
        ctx,
        [x, 68, x + side * 2, 80, x + side * 2, 90, x + side * 1, 104],
        [
          x + side * 6,
          68,
          x + side * 15,
          78,
          x + side * 14,
          92,
          x + side * 13,
          102,
        ],
        suit === "hearts" ? RED : GOLD,
        5,
        1.5,
      );
    }
  }
}

function boer(ctx: Ctx, card: Card) {
  const dress = DRESS[card.suit];
  const hair = dress.hair.boer;
  neck(ctx, 15);
  robe(ctx, card, 124);
  front(ctx, dress.second, 184, 17, 26);
  for (let y = 206; y < 340; y += 20) {
    gem(ctx, CX, y, 4.8, dress.second === GOLD ? RED : GOLD);
  }
  // Puffed shoulders with slashes that show the lining.
  for (const side of [-1, 1]) {
    const puff = path((q) =>
      q.ellipse(m(side, 98), 206, 38, 34, side * 0.35, 0, Math.PI * 2),
    );
    const xs = [m(side, 62), m(side, 134)].sort((a, b) => a - b);
    surface(ctx, puff, dress.second, xs as [number, number], { width: 2.3 });
    for (const d of [-22, -7, 8, 23]) {
      const slash = path((q) => {
        const x = m(side, 98) + d;
        q.moveTo(x, 182 + Math.abs(d) * 0.3);
        q.quadraticCurveTo(x + 6.5, 206, x + side * 2, 230 - Math.abs(d) * 0.3);
        q.quadraticCurveTo(x - 6.5, 206, x, 182 + Math.abs(d) * 0.3);
      });
      surface(ctx, slash, WHITE, [m(side, 98) + d - 6, m(side, 98) + d + 6], {
        width: 1.4,
      });
    }
  }
  // A pleated white ruff.
  for (const row of [1, 0]) {
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = CX - 48 + t * 96;
      const y = 164 + row * 9 + Math.sin(t * Math.PI) * 13;
      const pleat = path((q) => q.ellipse(x, y, 5.6, 10, 0, 0, Math.PI * 2));
      surface(ctx, pleat, WHITE, [x - 6, x + 6], { width: 1.3, shade: 0.3 });
    }
  }
  // Straight hair to the jaw, turned out at the ends.
  for (const side of [-1, 1]) {
    strands(
      ctx,
      [m(side, 22), 74, m(side, 33), 100, m(side, 26), 130, m(side, 32), 150],
      [m(side, 30), 66, m(side, 58), 92, m(side, 44), 130, m(side, 62), 146],
      hair,
      9,
    );
  }
  face(ctx, {
    half: 30,
    iris: "#4b6b3c",
    brow: hair === "#d3a04c" ? "#8d6228" : "#4a2d1e",
    lips: "#b9645a",
    soft: false,
    jaw: 0.98,
  });
  for (const side of [-1, 1]) {
    strands(
      ctx,
      [m(side, 1), 131, m(side, 8), 129, m(side, 14), 136, m(side, 23), 131],
      [m(side, 1), 136, m(side, 8), 137, m(side, 16), 143, m(side, 23), 131],
      hair,
      4,
      1.3,
    );
  }
  for (const side of [-1, 1]) {
    strands(
      ctx,
      [m(side, 2), 80, m(side, 14), 80, m(side, 26), 86, m(side, 30), 104],
      [m(side, 2), 62, m(side, 24), 60, m(side, 38), 78, m(side, 36), 108],
      hair,
      7,
    );
  }
  // The plume, then the velvet cap over its quill.
  strands(
    ctx,
    [CX - 6, 54, CX - 34, 8, CX - 74, 6, CX - 96, 40],
    [CX - 14, 64, CX - 42, 32, CX - 72, 34, CX - 96, 40],
    WHITE,
    7,
    1.7,
  );
  line(
    ctx,
    path((q) => {
      for (let i = 1; i < 15; i++) {
        const t = i / 15;
        const x = CX - 14 - t * 76;
        const y = 54 - Math.sin(t * 2.6) * 36 + t * 6;
        q.moveTo(x, y);
        q.lineTo(x - 7, y - 6 + t * 5);
      }
    }),
    0.9,
  );
  ctx.save();
  ctx.translate(CX + 2, 62);
  ctx.rotate(-0.1);
  const cap = path((q) => {
    q.moveTo(-42, 2);
    q.bezierCurveTo(-58, -20, -28, -42, 4, -38);
    q.bezierCurveTo(40, -40, 62, -16, 42, 4);
    q.quadraticCurveTo(0, 14, -42, 2);
  });
  surface(ctx, cap, dress.main, [-46, 48], { width: 2.4 });
  line(
    ctx,
    path((q) => {
      q.moveTo(-26, -4);
      q.quadraticCurveTo(-30, -20, -10, -30);
      q.moveTo(6, -4);
      q.quadraticCurveTo(10, -22, 0, -32);
      q.moveTo(30, -4);
      q.quadraticCurveTo(36, -18, 20, -30);
    }),
    1.1,
    "rgba(20, 8, 16, 0.7)",
  );
  const brim = path((q) => {
    q.moveTo(-44, 0);
    q.quadraticCurveTo(0, 13, 44, 1);
    q.lineTo(43, 12);
    q.quadraticCurveTo(0, 25, -43, 11);
    q.closePath();
  });
  surface(ctx, brim, GOLD, [-44, 44], { width: 2 });
  gem(ctx, -14, 11, 5.4, dress.second === GOLD ? BLUE : dress.second);
  ctx.restore();

  const x = CX + 112;
  weapon(ctx, card.suit, x);
  sleeve(ctx, x, 230, dress.main, dress.lining);
  fist(ctx, x, 228, 0.96);
}

/** A round bell with its slot. */
function bell(ctx: Ctx, x: number, y: number, r: number) {
  const p = path((q) => q.arc(x, y, r, 0, Math.PI * 2));
  surface(ctx, p, GOLD, [x - r, x + r], { width: 1.7 });
  line(
    ctx,
    path((q) => {
      q.moveTo(x - r * 0.55, y + r * 0.25);
      q.lineTo(x + r * 0.55, y + r * 0.25);
      q.moveTo(x, y + r * 0.25);
      q.lineTo(x, y + r * 0.8);
    }),
    1.3,
  );
}

/** The fool: half one colour, half the other, with a cap of three horns full of bells. */
function fool(ctx: Ctx, card: Joker) {
  const [one, two] = card.joker === "red" ? [RED, GOLD] : [BLUE, WHITE];
  neck(ctx, 15);
  for (const side of [-1, 1]) {
    const p = path((q) => {
      q.moveTo(CX, 160);
      q.lineTo(m(side, 24), 160);
      q.bezierCurveTo(m(side, 62), 164, m(side, 118), 172, m(side, 124), 208);
      q.quadraticCurveTo(m(side, 138), 280, m(side, 140), 400);
      q.lineTo(CX, 400);
      q.closePath();
    });
    const [color, other] = side < 0 ? [one, two] : [two, one];
    surface(
      ctx,
      p,
      color,
      [Math.min(CX, m(side, 134)), Math.max(CX, m(side, 134))],
      {
        width: 2.5,
        pattern: () => {
          // A diamond pattern in the colour of the other half.
          for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 4; col++) {
              const x = m(side, 22 + col * 38 + (row % 2 ? 19 : 0));
              const y = 178 + row * 27;
              const lozenge = path((q) => {
                q.moveTo(x, y - 17);
                q.lineTo(x + 10, y);
                q.lineTo(x, y + 17);
                q.lineTo(x - 10, y);
                q.closePath();
              });
              ctx.fillStyle = other;
              ctx.fill(lozenge);
              line(ctx, lozenge, 1);
            }
          }
        },
      },
    );
  }
  for (let y = 236; y < 340; y += 24) bell(ctx, CX, y, 7);
  // A collar of points, each with a bell at the end.
  for (const i of [-2.5, 2.5, -1.5, 1.5, -0.5, 0.5]) {
    const tip = [CX + i * 41, 226 - Math.abs(i) * 4] as const;
    const point = path((q) => {
      q.moveTo(CX + i * 15 - 12, 158);
      q.lineTo(CX + i * 15 + 12, 158);
      q.quadraticCurveTo(tip[0] + 12, 190, tip[0], tip[1]);
      q.quadraticCurveTo(tip[0] - 14, 190, CX + i * 15 - 12, 158);
    });
    const color = Math.round(i + 2.5) % 2 ? one : two;
    surface(ctx, point, color, [tip[0] - 16, tip[0] + 16], { width: 2 });
    bell(ctx, tip[0], tip[1] + 6, 6.5);
  }
  face(ctx, {
    half: 31,
    iris: "#4b6b3c",
    brow: "#4a2d1e",
    lips: "#c04a48",
    soft: false,
  });
  // A wide grin with dimples.
  const grin = path((q) => {
    q.moveTo(CX - 18, 134);
    q.quadraticCurveTo(CX, 143, CX + 18, 134);
    q.quadraticCurveTo(CX, 160, CX - 18, 134);
  });
  ctx.fillStyle = "#fffaf0";
  ctx.fill(grin);
  line(ctx, grin, 1.8, "#7a1d20");
  line(
    ctx,
    path((q) => {
      for (const side of [-1, 1]) {
        q.moveTo(m(side, 17), 130);
        q.quadraticCurveTo(m(side, 22), 133, m(side, 20), 138);
      }
    }),
    1.3,
    "#5b2f25",
  );
  // The cap: a horn to each side, one on top, and a rolled edge round the face.
  for (const side of [-1, 1]) {
    const horn = path((q) => {
      q.moveTo(CX, 88);
      q.lineTo(m(side, 35), 98);
      q.bezierCurveTo(m(side, 58), 84, m(side, 82), 96, m(side, 92), 128);
      q.bezierCurveTo(m(side, 104), 70, m(side, 74), 38, m(side, 36), 44);
      q.quadraticCurveTo(m(side, 14), 46, CX, 58);
      q.closePath();
    });
    const xs = [m(side, 0), m(side, 98)].sort((a, b) => a - b);
    surface(ctx, horn, side < 0 ? two : one, xs as [number, number]);
    line(
      ctx,
      path((q) => {
        q.moveTo(m(side, 26), 58);
        q.bezierCurveTo(m(side, 60), 52, m(side, 80), 74, m(side, 88), 104);
        q.moveTo(m(side, 34), 74);
        q.quadraticCurveTo(m(side, 60), 70, m(side, 76), 88);
      }),
      1,
      "rgba(20, 8, 16, 0.6)",
    );
    bell(ctx, m(side, 92), 134, 9);
  }
  const top = path((q) => {
    q.moveTo(CX - 27, 88);
    q.bezierCurveTo(CX - 32, 52, CX - 14, 34, CX + 10, 24);
    q.bezierCurveTo(CX + 12, 48, CX + 30, 58, CX + 27, 88);
    q.closePath();
  });
  surface(ctx, top, GREEN, [CX - 28, CX + 28]);
  bell(ctx, CX + 11, 20, 9);
  const roll = path((q) => {
    q.moveTo(CX - 37, 102);
    q.bezierCurveTo(CX - 34, 72, CX + 34, 72, CX + 37, 102);
    q.lineTo(CX + 32, 105);
    q.bezierCurveTo(CX + 26, 86, CX - 26, 86, CX - 32, 105);
    q.closePath();
  });
  surface(ctx, roll, WHITE, [CX - 36, CX + 36], { width: 1.9 });

  // His stick: a star on a striped rod, with ribbons.
  const x = CX + 112;
  upright(ctx, x, 60, 5, WHITE);
  line(
    ctx,
    path((q) => {
      for (let y = 66; y < 240; y += 13) {
        q.moveTo(x - 4, y + 7);
        q.lineTo(x + 4, y);
      }
    }),
    3.6,
    one,
  );
  for (const side of [-1, 1]) {
    strands(
      ctx,
      [x, 66, x + side * 8, 84, x + side * 6, 100, x + side * 12, 122],
      [
        x + side * 4,
        62,
        x + side * 24,
        78,
        x + side * 14,
        100,
        x + side * 25,
        116,
      ],
      side < 0 ? one : two,
      3,
      1.5,
    );
  }
  const star = path((q) => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 11 : 25;
      q.lineTo(x + Math.cos(a) * r, 46 + Math.sin(a) * r);
    }
    q.closePath();
  });
  surface(ctx, star, GOLD, [x - 24, x + 24]);
  gem(ctx, x, 46, 5.4, one);
  sleeve(ctx, x, 230, one, WHITE);
  fist(ctx, x, 228, 0.96);
}

/** The sash where the halves meet, from the middle to the right-hand side. */
function sash(ctx: Ctx, card: PlayingCard, color: string) {
  const lining = isJoker(card) ? GOLD : DRESS[card.suit].lining;
  ctx.save();
  ctx.translate(CX, MID);
  ctx.rotate(-Math.atan2(SLANT, CX));
  const half = CX * 1.2;
  const bar = (h: number) => path((q) => q.rect(-0.5, -h, half, h * 2));
  ctx.fillStyle = INK;
  ctx.fill(bar(17.5));
  ctx.fillStyle = lining;
  ctx.fill(bar(15.6));
  ctx.fillStyle = INK;
  ctx.fill(bar(11.6));
  ctx.fillStyle = WHITE;
  ctx.fill(bar(10.4));
  for (let x = 26; x < half; x += 26) {
    if (isJoker(card)) gem(ctx, x, 0, 4.6, color);
    else drawPip(ctx, card.suit, color, x, 0, 14);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x - 13, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Only the upper half of a boer, dame, heer or joker, on nothing: as on the box of a game. */
export function drawFigure(ctx: Ctx, card: PlayingCard) {
  if (isJoker(card)) fool(ctx, card);
  else if (card.rank === KING) heer(ctx, card);
  else if (card.rank === QUEEN) dame(ctx, card);
  else boer(ctx, card);
}

/**
 * The whole picture of a boer, dame, heer or joker in a panel of COURT_WIDTH × COURT_HEIGHT, with its
 * frame. The second half is the first one turned round.
 */
export function drawCourt(ctx: Ctx, card: PlayingCard) {
  const red = isJoker(card) ? card.joker === "red" : isRed(card.suit);
  const color = red ? RED : INK;
  const twice = (draw: () => void) => {
    draw();
    ctx.save();
    ctx.translate(COURT_WIDTH, COURT_HEIGHT);
    ctx.rotate(Math.PI);
    draw();
    ctx.restore();
  };
  const frame = path((q) => q.rect(0, 0, COURT_WIDTH, COURT_HEIGHT));
  within(ctx, frame, () => {
    twice(() => {
      const half = path((q) => {
        q.moveTo(0, 0);
        q.lineTo(COURT_WIDTH, 0);
        q.lineTo(COURT_WIDTH, MID - SLANT);
        q.lineTo(0, MID + SLANT);
        q.closePath();
      });
      within(ctx, half, () => drawFigure(ctx, card));
      if (!isJoker(card)) drawPip(ctx, card.suit, color, 28, 33, 40);
    });
    twice(() => sash(ctx, card, color));
    gem(ctx, CX, MID, 8.5, red ? RED : BLUE);
  });
  line(ctx, frame, 2.6, color);
}
