import {
  at,
  BLUE,
  bothSides,
  CREAM,
  eye,
  GOLD,
  INK,
  ink,
  MAROON,
  OCHRE,
  ovalPath,
  type Pen,
  RED,
  shape,
  spot,
  within,
} from "./art-kit";

/**
 * The cheaper half of the yard, each posing for the café wall in their Sunday best. Every
 * animal is drawn around the middle of its head, the point (0, 0): the bust runs down to
 * y = 400, and the head alone is what an icon shows.
 */

const HACKLE = "#cf9443";
const FEATHER_GREEN = "#3a5549";

/** The rooster looks left, chest out: a medal for getting everyone up in the morning. */
export function roosterBust(pen: Pen) {
  // Tail plumes behind the back.
  shape(
    pen,
    FEATHER_GREEN,
    "M 70 400 C 120 250 150 130 226 26 C 262 90 258 230 220 400 Z",
  );
  shape(
    pen,
    "#567257",
    "M 60 400 C 100 280 120 190 170 104 C 206 170 206 290 186 400 Z",
  );
  ink(pen, "M 96 392 C 124 290 146 200 172 134", 2.5);
  ink(pen, "M 206 390 C 230 280 236 160 226 70", 2.5);

  shape(
    pen,
    MAROON,
    "M -60 40 C -150 130 -200 230 -196 400 L 150 400 C 150 270 110 120 66 30 Z",
  );
  // Little feathers on the chest.
  for (const [x, y] of [
    [-150, 260],
    [-112, 236],
    [-168, 316],
    [-124, 300],
    [-78, 280],
    [-150, 366],
    [-100, 352],
    [-46, 330],
    [6, 300],
    [-60, 384],
    [0, 366],
    [54, 330],
    [60, 384],
    [100, 300],
  ] as const) {
    ink(pen, `M ${x - 12} ${y} q 12 18 24 0`, 2.5, "#c98a5e");
  }

  // The cape of long golden feathers around the neck.
  shape(
    pen,
    HACKLE,
    "M -58 -70 C -72 10 -116 66 -156 116 L -122 116 L -134 170 L -92 142 L -92 202 L -48 160 L -34 224 L 0 170 L 26 220 L 46 162 L 80 194 L 86 136 L 122 156 L 112 104 L 142 104 C 104 40 78 0 64 -70 Z",
  );
  for (const d of [
    "M -52 10 Q -80 70 -112 104",
    "M -30 30 Q -50 90 -78 128",
    "M -8 34 Q -18 100 -32 142",
    "M 14 32 Q 18 100 16 144",
    "M 34 24 Q 46 90 62 128",
    "M 52 6 Q 74 70 100 96",
  ]) {
    ink(pen, d, 2.5, "#8a5522");
  }

  // The medal, on the colours of the country.
  at(pen, -104, 214, 1, 0.12, () => {
    const ribbon = "M -21 0 H 21 V 46 L 0 62 L -21 46 Z";
    within(pen, ribbon, () => {
      shape(pen, INK, "M -21 0 H -7 V 70 H -21 Z", 0);
      shape(pen, GOLD, "M -7 0 H 7 V 70 H -7 Z", 0);
      shape(pen, RED, "M 7 0 H 21 V 70 H 7 Z", 0);
    });
    ink(pen, ribbon, 3);
    shape(pen, GOLD, ovalPath(0, 84, 25));
    shape(
      pen,
      "#f0d58a",
      "M 0 68 L 5 80 L 17 81 L 8 89 L 11 101 L 0 94 L -11 101 L -8 89 L -17 81 L -5 80 Z",
      2,
    );
  });
}

export function roosterHead(pen: Pen) {
  // The comb.
  shape(
    pen,
    RED,
    "M 70 -84 C 112 -112 112 -160 72 -146 C 94 -206 48 -224 34 -174 C 34 -246 -20 -250 -18 -180 C -40 -232 -84 -208 -60 -152 C -86 -152 -86 -118 -58 -104 Z",
  );
  shape(
    pen,
    HACKLE,
    "M -70 -72 C -70 -118 -40 -146 2 -146 C 44 -146 72 -118 72 -72 C 72 -40 66 -18 72 12 C 36 34 -30 34 -58 10 C -60 -20 -70 -44 -70 -72 Z",
  );
  // The wattles, the far one first.
  shape(
    pen,
    "#8b2f24",
    "M -40 -34 C -20 -20 -12 32 -30 40 C -52 40 -56 -4 -48 -34 Z",
  );
  shape(pen, RED, "M -62 -40 C -90 -20 -98 36 -72 48 C -44 50 -38 6 -38 -36 Z");
  // Beak, open in the middle of a morning speech.
  shape(pen, MAROON, "M -58 -62 L -128 -46 L -112 -28 L -54 -36 Z", 0);
  shape(pen, "#d98a7a", "M -60 -46 C -84 -58 -104 -48 -112 -36 L -60 -34 Z", 2);
  shape(
    pen,
    GOLD,
    "M -56 -42 C -80 -36 -104 -34 -122 -36 C -112 -16 -78 -12 -50 -26 Z",
  );
  shape(
    pen,
    GOLD,
    "M -56 -106 C -100 -116 -146 -92 -156 -52 C -128 -66 -94 -66 -54 -60 Z",
  );
  ink(pen, "M -104 -88 L -94 -84", 4);

  // Red cheek with a big, stern eye.
  shape(
    pen,
    RED,
    "M -62 -104 C -34 -136 30 -124 30 -78 C 30 -40 -20 -26 -56 -48 Z",
    pen.icon ? 0 : 3,
  );
  shape(pen, CREAM, ovalPath(40, -46, 12, 18, 0.2), 3);
  eye(pen, {
    x: -14,
    y: -84,
    r: pen.icon ? 30 : 25,
    iris: "#b0702a",
    lid: "#8b2f24",
    closed: 0.26,
    look: [-0.7, 0],
    slope: -0.24,
  });
}

const GOOSE_WHITE = "#f4ecda";
const GOOSE_SHADE = "#cfccc0";

/** The goose looks right and down on everyone, in pearls and her best hat. */
export function gooseBust(pen: Pen) {
  const body =
    "M -58 -20 C -62 40 -34 90 -66 150 C -104 212 -204 220 -224 400 L 214 400 C 204 280 142 226 92 178 C 44 126 50 40 50 -20 Z";
  shape(pen, GOOSE_WHITE, body, 0);
  within(pen, body, () => {
    shape(
      pen,
      GOOSE_SHADE,
      "M -38 -50 C -30 40 -10 90 -40 160 C -80 230 -160 250 -176 410 L -260 410 L -240 100 L -90 -50 Z",
      0,
    );
  });
  ink(
    pen,
    "M -58 -20 C -62 40 -34 90 -66 150 C -104 212 -204 220 -224 400 M 214 400 C 204 280 142 226 92 178 C 44 126 50 40 50 -20",
    4,
  );
  for (const [x, y] of [
    [-60, 262],
    [-14, 246],
    [34, 252],
    [-100, 310],
    [-48, 312],
    [6, 300],
    [60, 306],
    [106, 296],
    [-80, 366],
    [-22, 364],
    [36, 356],
    [92, 354],
    [144, 340],
  ] as const) {
    ink(pen, `M ${x - 15} ${y} q 15 22 30 0`, 2.5, "#9d968a");
  }
  // A string of pearls, and a second one because she can.
  const pearls = (y: number, half: number, drop: number, size: number) => {
    const count = Math.round(half / (size * 0.95));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = -half + t * half * 2 + 6;
      const py = y + Math.sin(t * Math.PI) * drop;
      shape(pen, "#fbf7ee", ovalPath(x, py, size), 2.5);
      spot(pen, "#ffffff", x - size * 0.3, py - size * 0.3, size * 0.25);
    }
  };
  pearls(120, 58, 36, 9);
  pearls(140, 70, 66, 10);
}

export function gooseHead(pen: Pen) {
  const head =
    "M -58 -20 C -64 -64 -82 -84 -80 -118 C -76 -168 -40 -190 4 -188 C 52 -186 76 -156 72 -118 C 70 -90 48 -72 50 -20";
  shape(pen, GOOSE_WHITE, `${head} Z`, 0);
  within(pen, `${head} Z`, () => {
    shape(
      pen,
      GOOSE_SHADE,
      "M -92 -130 C -62 -90 -42 -70 -37 -10 L -92 -10 Z",
      0,
    );
  });
  ink(pen, pen.icon ? `${head} Z` : head, 4);

  // The bill, turned down at the end.
  shape(
    pen,
    "#d6803a",
    "M 58 -156 C 104 -156 148 -132 182 -98 C 190 -80 176 -66 158 -72 C 118 -80 84 -82 58 -88 C 46 -110 46 -136 58 -156 Z",
  );
  shape(
    pen,
    "#b5622a",
    "M 182 -98 C 190 -80 176 -66 158 -72 C 154 -84 164 -100 182 -98 Z",
    3,
  );
  ink(pen, "M 62 -108 C 96 -112 130 -96 154 -84", 3.5);
  if (!pen.icon) ink(pen, "M 104 -132 L 118 -126", 4.5);

  spot(pen, "rgba(163, 58, 44, 0.24)", 8, -76, 24, 17);
  eye(pen, {
    x: 20,
    y: -122,
    r: pen.icon ? 30 : 24,
    iris: "#4c6d86",
    lid: "#d8cdb6",
    closed: 0.46,
    look: [0.5, 0.3],
    slope: 0.12,
  });
  if (!pen.icon) {
    // Lashes, and an eyebrow that has seen better places.
    ink(pen, "M -3 -128 L -14 -138 M 2 -136 L -7 -149", 3.5);
    ink(pen, "M 0 -160 Q 20 -172 42 -160", 4);
  }

  // The hat, a little to one side.
  at(pen, -8, -176, 1, -0.16, () => {
    shape(pen, BLUE, "M -62 4 C -66 -72 -30 -96 4 -96 C 40 -96 66 -70 62 4 Z");
    shape(pen, OCHRE, "M -63 -26 Q 0 -44 63 -26 L 62 4 Q 0 -12 -62 4 Z", 3.5);
    shape(pen, BLUE, "M -96 14 C -60 -14 60 -14 96 14 C 60 24 -60 24 -96 14 Z");
    // A flower with a leaf behind it.
    shape(pen, "#5f7a4a", ovalPath(-64, -46, 24, 10, 0.7), 3);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      shape(
        pen,
        RED,
        ovalPath(-38 + Math.cos(a) * 15, -26 + Math.sin(a) * 15, 12),
        2.5,
      );
    }
    shape(pen, GOLD, ovalPath(-38, -26, 9), 2.5);
  });
}

const CAT_BLACK = "#453d3c";

/** The cat, in the suit it was born in, has no idea where the mouse went. */
export function catBust(pen: Pen) {
  shape(
    pen,
    CAT_BLACK,
    "M -70 60 C -150 100 -204 200 -210 400 L 204 400 C 198 200 146 100 70 60 Z",
  );
  // The arms, and the white shirt front.
  ink(pen, "M -128 236 C -112 290 -112 340 -122 400", 3, "#1d1716");
  ink(pen, "M 124 236 C 110 290 110 340 120 400", 3, "#1d1716");
  shape(
    pen,
    CREAM,
    "M -74 96 C -84 180 -62 300 0 400 C 62 300 84 180 74 96 Z",
    3.5,
  );
  for (const y of [204, 252, 300]) {
    shape(pen, GOLD, ovalPath(0, y, 8), 2.5);
  }
  // Bow tie.
  at(pen, 0, 142, 1, 0.05, () => {
    bothSides(pen, () => {
      shape(
        pen,
        RED,
        "M 0 -12 C 34 -44 66 -44 76 -34 C 84 -10 84 14 76 36 C 62 44 34 42 0 14 Z",
      );
      ink(pen, "M 18 -8 L 48 -16 M 18 8 L 48 18", 2.5);
    });
    shape(pen, MAROON, ovalPath(0, 0, 17, 20));
  });
}

export function catHead(pen: Pen) {
  // Ears, the left one with a bite taken out in a fight it won.
  const ear =
    "M -122 -14 C -132 -70 -126 -124 -108 -156 C -80 -146 -44 -122 -22 -92 Z";
  bothSides(pen, () => {
    shape(pen, CAT_BLACK, ear);
    shape(
      pen,
      "#c98a82",
      "M -104 -56 C -110 -90 -106 -114 -98 -128 C -78 -118 -62 -104 -48 -88 Z",
      pen.icon ? 0 : 3,
    );
  });

  const face =
    "M 0 -104 C 78 -108 134 -56 136 8 C 138 72 76 112 0 112 C -76 112 -138 72 -136 8 C -134 -56 -78 -108 0 -104 Z";
  shape(pen, CAT_BLACK, face);
  // White blaze and muzzle.
  within(pen, face, () => {
    shape(
      pen,
      CREAM,
      "M -8 -76 C -2 -84 6 -84 10 -76 C 14 -30 26 -4 62 10 C 102 26 100 100 46 116 L -46 116 C -100 100 -102 26 -62 10 C -26 -4 -14 -30 -8 -76 Z",
      0,
    );
  });
  ink(pen, face, 4);

  // The mouse's tail, still hanging out of the corner.
  if (!pen.icon) {
    const tail =
      "M -52 72 C -78 96 -48 118 -70 142 C -86 158 -106 144 -100 124";
    ink(pen, tail, 12);
    ink(pen, tail, 6.5, "#d99a8c");
  }
  // A very satisfied mouth.
  ink(
    pen,
    "M 0 44 C -2 74 -44 82 -70 50 M 0 44 C 2 74 44 82 74 46 M -78 54 Q -70 50 -66 42 M 68 38 Q 74 46 84 48",
    4.5,
  );
  shape(
    pen,
    "#c97b72",
    "M -17 20 C -10 14 10 14 17 20 C 14 34 6 42 0 44 C -6 42 -14 34 -17 20 Z",
    3.5,
  );

  // Half-closed eyes that look the other way.
  const gaze = {
    y: -22,
    r: pen.icon ? 38 : 33,
    iris: "#c9c152",
    lid: CAT_BLACK,
    look: [0.75, 0],
    pupil: "slit",
  } as const;
  eye(pen, { ...gaze, x: -58, closed: 0.42, slope: 0.1 });
  eye(pen, { ...gaze, x: 58, closed: 0.3, slope: -0.1 });

  if (pen.icon) return;
  bothSides(pen, () => {
    for (const d of [
      "M 72 30 C 110 18 140 14 176 16",
      "M 76 44 C 116 42 146 46 178 56",
      "M 72 58 C 106 66 132 78 156 96",
    ]) {
      ink(pen, d, 5.5);
      ink(pen, d, 2.5, "#fbf6e6");
    }
    for (const [x, y] of [
      [30, 48],
      [44, 40],
      [46, 56],
    ] as const) {
      spot(pen, INK, x, y, 2.6);
    }
  });
}

const DOG_WHITE = "#f3e8d0";
const DOG_BROWN = "#7a4c2a";
const TWEED = "#6d7560";

/** The dog has worked hard, wants nothing and would like your chips. */
export function dogBust(pen: Pen) {
  const body =
    "M -76 70 C -160 110 -206 210 -212 400 L 206 400 C 200 210 156 110 76 70 Z";
  shape(pen, DOG_BROWN, body);
  within(pen, body, () => {
    shape(
      pen,
      DOG_WHITE,
      "M -70 90 C -100 200 -70 320 -40 420 L 40 420 C 74 320 100 200 70 90 Z",
      3.5,
    );
    for (const d of [
      "M -34 250 q 6 20 -4 36",
      "M 0 270 q 6 22 -4 40",
      "M 34 246 q 4 22 -6 38",
      "M -14 330 q 6 20 -4 36",
      "M 22 336 q 6 20 -4 36",
    ]) {
      ink(pen, d, 2.5, "#9d8b6c");
    }
  });
  ink(pen, "M -132 230 C -118 290 -118 340 -128 400", 3);
  ink(pen, "M 128 230 C 114 290 114 340 124 400", 3);
  // Collar with a tag.
  shape(
    pen,
    BLUE,
    "M -96 122 C -50 170 50 170 96 122 L 102 152 C 52 204 -52 204 -102 152 Z",
  );
  shape(pen, GOLD, ovalPath(4, 206, 24));
  at(pen, 4, 206, 1, -0.3, () => {
    ink(pen, "M -9 0 H 9", 5);
    for (const [x, y] of [
      [-10, -3],
      [-10, 3],
      [10, -3],
      [10, 3],
    ] as const) {
      spot(pen, INK, x, y, 4);
    }
  });
}

export function dogHead(pen: Pen) {
  const face =
    "M 0 -128 C 70 -130 106 -88 104 -30 C 104 4 94 24 100 56 C 102 112 54 138 0 138 C -54 138 -102 112 -100 56 C -94 24 -104 4 -104 -30 C -106 -88 -70 -130 0 -128 Z";
  shape(pen, DOG_WHITE, face);
  within(pen, face, () => {
    shape(
      pen,
      "#a8703f",
      "M 22 -140 C 24 -70 14 -30 40 2 C 66 26 100 16 130 10 V -140 Z",
      0,
    );
  });
  ink(pen, face, 4);

  // Tongue, then the two big lips over it.
  shape(
    pen,
    "#cf7c70",
    "M 10 100 C 6 152 16 184 40 184 C 66 182 68 142 58 96 Z",
  );
  if (!pen.icon) ink(pen, "M 34 128 Q 34 150 38 164", 3);
  shape(
    pen,
    "#fbf4e2",
    "M 0 4 C 48 -6 94 34 90 84 C 86 128 28 134 0 108 C -28 134 -86 128 -90 84 C -94 34 -48 -6 0 4 Z",
  );
  ink(pen, "M 0 56 V 108", 4);
  shape(
    pen,
    "#2c2320",
    "M -36 14 C -34 -8 34 -8 36 14 C 36 38 14 56 0 58 C -14 56 -36 38 -36 14 Z",
  );
  spot(pen, "rgba(255, 250, 235, 0.75)", -12, 10, 10, 5, -0.3);
  if (!pen.icon) {
    bothSides(pen, () => {
      for (const [x, y] of [
        [42, 66],
        [58, 76],
        [44, 88],
      ] as const) {
        spot(pen, INK, x, y, 3);
      }
    });
  }

  // Sad eyes with bags under them.
  bothSides(pen, () => {
    if (!pen.icon) ink(pen, "M 26 -8 Q 48 8 74 -8", 3);
  });
  const gaze = { y: -40, r: pen.icon ? 28 : 24, look: [0, -0.5] } as const;
  eye(pen, { ...gaze, x: -46, lid: "#d9caa8", closed: 0.3, slope: -0.28 });
  eye(pen, { ...gaze, x: 48, lid: "#7d5129", closed: 0.3, slope: 0.28 });

  // Ears like floor cloths.
  bothSides(pen, () => {
    shape(
      pen,
      DOG_BROWN,
      "M 78 -104 C 140 -108 172 -50 170 40 C 168 112 132 140 110 106 C 92 70 98 10 82 -40 Z",
    );
    if (!pen.icon) ink(pen, "M 124 -40 C 140 0 144 40 138 80", 2.5, "#55331b");
  });

  // The flat cap he never takes off.
  const cap =
    "M -108 -92 C -116 -164 -40 -192 22 -184 C 92 -178 130 -138 112 -90 C 60 -112 -50 -114 -108 -92 Z";
  shape(pen, TWEED, cap);
  if (!pen.icon) {
    within(pen, cap, () => {
      for (let x = -200; x < 200; x += 26) {
        ink(pen, `M ${x} -200 L ${x + 60} -80`, 2, "rgba(246, 238, 219, 0.45)");
        ink(pen, `M ${x + 60} -200 L ${x} -80`, 2, "rgba(34, 26, 20, 0.4)");
      }
    });
    ink(pen, cap, 4);
    shape(pen, TWEED, ovalPath(16, -184, 14, 7, 0.1), 3);
  }
  shape(
    pen,
    "#5b6350",
    "M -116 -82 C -70 -118 64 -120 116 -86 C 96 -64 40 -78 -8 -76 C -56 -74 -96 -60 -116 -82 Z",
  );
}

const WOOL = "#f2e9d5";
const SHEEP_FACE = "#76594b";

/** Curly wool: a row of round tufts with one outline around them all. */
function wool(
  pen: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  tufts: number,
  size: number,
) {
  const all = (grow: number, color: string) => {
    for (let i = 0; i < tufts; i++) {
      const a = (i / tufts) * Math.PI * 2;
      const r = size * (i % 2 ? 1 : 0.84) + grow;
      spot(pen, color, x + Math.cos(a) * rx, y + Math.sin(a) * ry, r);
    }
    spot(pen, color, x, y, rx + grow, ry + grow);
  };
  all(4 * pen.weight, INK);
  all(0, WOOL);
}

function curl(pen: Pen, x: number, y: number, size: number) {
  ink(
    pen,
    `M ${x - size} ${y} a ${size} ${size} 0 1 1 ${size} ${size} a ${size * 0.5} ${size * 0.5} 0 0 1 0 ${-size}`,
    2.5,
    "#a99a80",
  );
}

/** The sheep knits. Out of what, nobody asks. */
export function sheepBust(pen: Pen) {
  wool(pen, 0, 330, 176, 150, 16, 46);
  wool(pen, 0, 160, 74, 70, 10, 40);
  for (const [x, y] of [
    [-150, 260],
    [-172, 330],
    [-104, 330],
    [-138, 376],
    [150, 264],
    [106, 326],
    [172, 336],
    [138, 384],
    [-60, 378],
    [66, 376],
  ] as const) {
    curl(pen, x, y, 12);
  }
  // A striped scarf, still on its needle at the bottom.
  const hanging = "M -48 190 L 34 190 L 40 400 L -44 400 Z";
  shape(pen, RED, hanging);
  within(pen, hanging, () => {
    for (let y = 218; y < 400; y += 56) {
      shape(pen, CREAM, `M -60 ${y} H 60 V ${y + 24} H -60 Z`, 0);
    }
    for (let x = -36; x < 44; x += 16) {
      ink(pen, `M ${x} 190 V 400`, 1.6, "rgba(34, 26, 20, 0.35)");
    }
  });
  ink(pen, hanging, 4);
  const around =
    "M -102 116 C -50 160 50 160 102 116 C 122 142 116 178 98 192 C 40 224 -40 224 -98 192 C -116 178 -122 142 -102 116 Z";
  shape(pen, RED, around);
  within(pen, around, () => {
    for (const x of [-86, -28, 28, 86]) {
      shape(
        pen,
        CREAM,
        `M ${x - 13} 90 Q ${x * 1.06 - 13} 160 ${x * 0.92 - 13} 240 H ${x * 0.92 + 13} Q ${x * 1.06 + 13} 160 ${x + 13} 90 Z`,
        0,
      );
    }
  });
  ink(pen, around, 4);
}

export function sheepHead(pen: Pen) {
  bothSides(pen, () => {
    shape(
      pen,
      SHEEP_FACE,
      "M 66 -34 C 110 -64 158 -44 174 -2 C 150 26 104 26 70 4 Z",
    );
    shape(
      pen,
      "#b98d7c",
      "M 92 -28 C 118 -40 144 -28 154 -8 C 136 6 110 4 92 -6 Z",
      0,
    );
  });

  // Two needles through the wool on top.
  if (!pen.icon) {
    const needle = (turn: number, knob: string) =>
      at(pen, 0, -140, 1, turn, () => {
        shape(pen, "#d8c39a", "M -4 -112 H 4 V 96 H -4 Z", 3);
        shape(pen, knob, ovalPath(0, -118, 13), 3.5);
      });
    needle(-0.62, RED);
    needle(0.62, BLUE);
  }

  const face =
    "M 0 -96 C 62 -96 92 -56 88 -4 C 84 58 54 122 0 124 C -54 122 -84 58 -88 -4 C -92 -56 -62 -96 0 -96 Z";
  shape(pen, SHEEP_FACE, face);
  spot(pen, "#977868", 0, 70, 50, 40);
  // Nose and a prim little mouth.
  shape(
    pen,
    "#3a2923",
    "M -24 44 C -14 36 14 36 24 44 C 20 60 8 66 0 68 C -8 66 -20 60 -24 44 Z",
    3,
  );
  ink(pen, "M 0 68 V 84 M -26 86 C -18 96 -6 94 0 84 C 6 94 18 96 26 86", 4);

  wool(pen, 0, -112, 78, 34, 11, pen.icon ? 34 : 30);
  if (!pen.icon) {
    curl(pen, -48, -120, 11);
    curl(pen, 4, -136, 12);
    curl(pen, 52, -112, 11);
    curl(pen, -8, -96, 9);
  }

  // Eyes behind reading glasses, looking over them.
  const gaze = {
    y: -14,
    r: pen.icon ? 30 : 21,
    lid: "#5b4238",
    closed: 0.3,
    look: [0, 0.4],
  } as const;
  eye(pen, { ...gaze, x: -38 });
  eye(pen, { ...gaze, x: 38 });
  if (pen.icon) return;
  const glass = (x: number) => {
    spot(pen, "rgba(255, 253, 244, 0.22)", x, -8, 34, 32);
    ink(pen, ovalPath(x, -8, 34, 32), 8);
    ink(pen, ovalPath(x, -8, 34, 32), 4, GOLD);
  };
  glass(-40);
  glass(40);
  const bridge = "M -8 -14 Q 0 -22 8 -14 M -74 -14 L -92 -24 M 74 -14 L 92 -24";
  ink(pen, bridge, 8);
  ink(pen, bridge, 4, GOLD);
}
