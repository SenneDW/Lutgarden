import {
  at,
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
import { coin } from "./art-money";

/** The dearer half of the yard. See art-small-animals.ts for how an animal is drawn. */

const GOAT_WHITE = "#f1e8d6";
const GOAT_BROWN = "#8a5f3f";
const HORN = "#c9b48a";

/** The goat got loose and found something to eat. */
export function goatBust(pen: Pen) {
  const body =
    "M -62 60 C -116 110 -186 210 -194 400 L 188 400 C 180 210 116 110 62 60 Z";
  shape(pen, GOAT_WHITE, body);
  within(pen, body, () => {
    shape(
      pen,
      GOAT_BROWN,
      "M -220 180 C -150 170 -110 230 -120 300 C -126 350 -100 380 -90 420 L -240 420 Z",
      3,
    );
    shape(
      pen,
      GOAT_BROWN,
      "M 220 150 C 150 160 130 210 142 260 C 150 310 110 350 100 420 L 240 420 Z",
      3,
    );
    for (const d of [
      "M -60 250 q -4 22 4 40",
      "M -30 300 q -4 24 4 44",
      "M 34 290 q 6 22 -2 42",
      "M 66 240 q 6 20 -2 38",
      "M 60 340 q 6 20 -2 38",
      "M -64 350 q -4 20 4 36",
    ]) {
      ink(pen, d, 2.5, "#a8987a");
    }
  });
  ink(pen, body, 4);
  // The rope it bit through.
  const rope =
    "M -92 128 C -50 176 50 176 92 128 M 40 158 C 66 190 60 226 84 256";
  ink(pen, rope, 20);
  ink(pen, rope, 13, "#c2a26a");
  for (let i = 0; i < 9; i++) {
    const x = -76 + i * 19;
    const y = 164 - (x / 92) ** 2 * 28;
    ink(pen, `M ${x - 4} ${y - 6} L ${x + 4} ${y + 5}`, 2.5, "#7d6134");
  }
  ink(
    pen,
    "M 52 184 L 64 180 M 56 208 L 70 204 M 62 230 L 76 224",
    2.5,
    "#7d6134",
  );
  ink(pen, "M 84 256 L 78 276 M 84 256 L 90 278 M 84 256 L 102 270", 5);
  ink(
    pen,
    "M 84 256 L 78 276 M 84 256 L 90 278 M 84 256 L 102 270",
    2.5,
    "#c2a26a",
  );
}

export function goatHead(pen: Pen) {
  // Horns that sweep up and out; shorter on an icon, where the face needs the room.
  bothSides(pen, () => {
    const horn = pen.icon
      ? "M -62 -92 C -64 -130 -86 -154 -126 -176 C -70 -188 -14 -160 -6 -104 Z"
      : "M -58 -92 C -58 -150 -78 -190 -112 -226 C -60 -226 -14 -176 -8 -104 Z";
    shape(pen, HORN, horn);
    if (pen.icon) return;
    within(pen, horn, () => {
      for (const d of [
        "M -64 -118 Q -36 -132 -4 -122",
        "M -66 -140 Q -42 -154 -12 -144",
        "M -72 -160 Q -50 -174 -24 -168",
        "M -80 -180 Q -62 -192 -40 -188",
        "M -92 -200 Q -78 -208 -62 -206",
      ]) {
        ink(pen, d, 3, "#7f6a42");
      }
    });
    ink(pen, horn, 4);
  });
  // Ears.
  bothSides(pen, () => {
    shape(
      pen,
      GOAT_BROWN,
      "M 66 -74 C 110 -104 158 -82 172 -44 C 140 -20 98 -22 66 -42 Z",
    );
    shape(
      pen,
      "#d3a48f",
      "M 88 -68 C 116 -84 142 -70 152 -50 C 132 -38 108 -40 88 -52 Z",
      0,
    );
  });
  // The beard, under the chin.
  shape(
    pen,
    "#ddcfb2",
    pen.icon
      ? "M -40 100 C -46 140 -28 166 4 188 C 32 164 48 140 40 100 Z"
      : "M -40 104 C -52 150 -34 190 -26 214 L -14 184 C -8 210 2 228 10 240 L 16 192 L 32 214 C 40 180 48 140 40 104 Z",
  );
  if (!pen.icon) {
    ink(
      pen,
      "M -18 130 Q -20 160 -14 180 M 6 134 Q 10 170 10 200 M 26 130 Q 28 160 24 184",
      2.5,
      "#9f8f6e",
    );
  }

  const face =
    "M 0 -122 C 56 -122 86 -88 80 -40 C 76 6 60 38 56 74 C 52 116 30 132 0 132 C -30 132 -52 116 -56 74 C -60 38 -76 6 -80 -40 C -86 -88 -56 -122 0 -122 Z";
  shape(pen, GOAT_WHITE, face);
  within(pen, face, () => {
    bothSides(pen, () => {
      shape(
        pen,
        GOAT_BROWN,
        "M 20 -130 C 26 -80 22 -40 34 -4 C 42 30 48 50 90 40 V -130 Z",
        0,
      );
    });
    spot(pen, "#d9b3a2", 0, 104, 50, 44);
  });
  ink(pen, face, 4);

  // Nose, and a jaw that goes the other way than the rest.
  ink(
    pen,
    "M -26 76 C -18 66 -10 74 -4 84 M 26 76 C 18 66 10 74 4 84 M 0 84 V 98",
    5,
  );
  // What is left of a banknote.
  if (!pen.icon) {
    at(pen, -76, 124, 1, -0.4, () => {
      const note =
        "M 34 -30 H -66 V -16 C -56 -14 -54 -4 -64 0 C -72 8 -60 14 -66 24 V 32 H 34 Z";
      shape(pen, "#b9cbb0", note);
      ink(pen, "M 26 -22 H -46 V 24 H 26", 2, OLIVE_INK);
      ink(pen, ovalPath(-14, 1, 15), 2.5, OLIVE_INK);
      pen.ctx.fillStyle = OLIVE_INK;
      pen.ctx.font = "700 24px Alegreya, Georgia, serif";
      pen.ctx.textAlign = "center";
      pen.ctx.textBaseline = "middle";
      pen.ctx.fillText("50", -14, 3);
    });
  }
  ink(pen, "M -40 100 C -8 114 22 116 34 96", 5);

  // Eyes that disagree.
  const gaze = {
    y: -44,
    r: pen.icon ? 32 : 27,
    iris: "#dcb64a",
    pupil: "bar",
  } as const;
  eye(pen, {
    ...gaze,
    x: -48,
    lid: "#6e4a30",
    closed: 0.14,
    look: [-0.5, -0.4],
  });
  eye(pen, {
    ...gaze,
    x: 48,
    lid: "#6e4a30",
    closed: 0.4,
    look: [0.4, 0.3],
    slope: 0.12,
  });
  // A tuft between the horns.
  shape(
    pen,
    CREAM,
    "M -34 -104 C -44 -138 -20 -152 -10 -138 C -4 -158 20 -154 20 -136 C 38 -146 48 -120 36 -102 C 30 -78 20 -72 14 -84 C 8 -66 -4 -64 -8 -80 C -18 -70 -32 -82 -34 -104 Z",
    3.5,
  );
}

const OLIVE_INK = "#44603a";
const DONKEY_GREY = "#9a948d";
const DONKEY_DARK = "#554c49";

/** The donkey brings money, and never lets you forget it. */
export function donkeyBust(pen: Pen) {
  const body =
    "M -72 60 C -130 110 -196 210 -204 400 L 198 400 C 190 210 130 110 72 60 Z";
  shape(pen, DONKEY_GREY, body);
  // A dotted neckerchief.
  const scarf =
    "M -108 116 C -56 172 56 172 108 116 C 128 140 118 172 92 184 C 66 200 46 250 0 292 C -46 250 -66 200 -92 184 C -118 172 -128 140 -108 116 Z";
  shape(pen, RED, scarf);
  within(pen, scarf, () => {
    for (let row = 0; row < 7; row++) {
      for (let col = -4; col <= 4; col++) {
        const x = col * 34 + (row % 2) * 17;
        spot(pen, CREAM, x, 140 + row * 25, 5.5);
      }
    }
  });
  ink(pen, scarf, 4);
  ink(pen, "M -92 184 C -50 214 50 214 92 184", 3.5);
}

/** One up, one that gave up. Dark at the tips, or this would be a rabbit. */
function donkeyEars(pen: Pen) {
  const up =
    "M -50 -124 C -88 -160 -124 -226 -110 -304 C -68 -286 -24 -214 -20 -140 Z";
  const down =
    "M 20 -140 C 26 -192 64 -238 112 -244 C 164 -242 194 -194 200 -128 C 168 -142 142 -168 128 -190 C 116 -160 88 -136 50 -124 Z";
  for (const [ear, tip] of [
    [up, "M -140 -262 Q -100 -250 -60 -270 V -320 H -140 Z"],
    [down, "M 158 -160 Q 176 -176 206 -174 V -110 H 158 Z"],
  ] as const) {
    shape(pen, DONKEY_GREY, ear, 0);
    within(pen, ear, () => shape(pen, DONKEY_DARK, tip, 0));
    ink(pen, ear, 4);
  }
  shape(
    pen,
    "#c9a494",
    "M -48 -140 C -76 -172 -100 -214 -100 -256 C -72 -232 -44 -190 -34 -146 Z",
    0,
  );
  shape(
    pen,
    "#c9a494",
    "M 36 -142 C 46 -184 74 -214 104 -222 C 112 -216 116 -208 114 -196 C 104 -168 84 -148 52 -136 Z",
    0,
  );
  ink(pen, "M 128 -190 C 122 -202 116 -208 104 -212", 4);
}

export function donkeyHead(pen: Pen) {
  // Shorter ears on an icon, where the face needs the room.
  if (pen.icon) at(pen, 0, -30, 0.76, 0, () => donkeyEars(pen));
  else donkeyEars(pen);

  // A long face with a pale muzzle and pale rings round the eyes.
  const face =
    "M 0 -146 C 56 -146 86 -110 82 -56 C 78 -12 62 22 74 66 C 98 104 92 168 0 170 C -92 168 -98 104 -74 66 C -62 22 -78 -12 -82 -56 C -86 -110 -56 -146 0 -146 Z";
  shape(pen, DONKEY_GREY, face);
  within(pen, face, () => {
    spot(pen, "#ece2cf", 0, 122, 106, 76);
    spot(pen, "#ece2cf", -42, -58, 38, 35);
    spot(pen, "#ece2cf", 42, -58, 38, 35);
  });
  ink(pen, face, 4);
  bothSides(pen, () => {
    shape(pen, "#5d4d48", ovalPath(-36, 72, 9, 15, 0.45), 3);
  });

  // All teeth, and a coin between them.
  const grin =
    "M -66 100 C -34 114 34 114 66 100 C 68 138 38 156 0 156 C -38 156 -68 138 -66 100 Z";
  shape(pen, "#fbf4e0", grin);
  within(pen, grin, () => {
    if (!pen.icon) ink(pen, "M -70 130 C -30 138 30 138 70 130", 3);
    for (const x of [-42, -21, 0, 21, 42]) ink(pen, `M ${x} 98 V 160`, 3);
  });
  ink(pen, grin, 4.5);
  coin(pen, 22, 132, pen.icon ? 34 : 29);

  const gaze = { y: -62, r: pen.icon ? 31 : 26, lid: "#857d76" } as const;
  eye(pen, { ...gaze, x: -42, closed: 0.16, look: [0.6, 0.2] });
  eye(pen, { ...gaze, x: 42, closed: 0.4, look: [0.6, 0.2], slope: 0.1 });
  if (!pen.icon) ink(pen, "M -70 -98 Q -46 -116 -22 -100", 6, DONKEY_DARK);

  // A stiff brush of a mane.
  shape(
    pen,
    DONKEY_DARK,
    "M -34 -122 C -46 -150 -36 -178 -24 -190 L -16 -168 L -4 -200 L 6 -170 L 20 -194 L 24 -164 L 40 -176 C 46 -150 40 -130 30 -116 L 18 -128 L 8 -94 L -6 -124 L -18 -98 L -24 -126 Z",
    3.5,
  );
}

const PINK = "#e6aba0";
const PINK_DARK = "#cd8278";

/** The pig is in property. */
export function pigBust(pen: Pen) {
  const jacket =
    "M -92 80 C -176 104 -226 214 -230 400 L 224 400 C 220 214 176 104 92 80 Z";
  shape(pen, "#3f4650", jacket);
  // Shirt, waistcoat and the lapels over them.
  shape(pen, CREAM, "M -76 92 L 76 92 L 40 300 L -40 300 Z", 3);
  shape(pen, "#8a5f3f", "M -64 190 L 0 262 L 64 190 L 78 400 L -78 400 Z", 3.5);
  for (const y of [296, 336, 376]) shape(pen, GOLD, ovalPath(0, y, 7), 2.5);
  bothSides(pen, () => {
    shape(
      pen,
      "#30363f",
      "M 70 96 L 118 118 L 128 210 L 104 216 L 112 240 L 62 400 L 44 400 Z",
      3.5,
    );
  });
  // The watch chain.
  const chain = "M 0 316 C 22 346 50 344 66 316";
  ink(pen, chain, 8);
  ink(pen, chain, 4, GOLD);
  // Bow tie, under all those chins.
  at(pen, 0, 160, 1, -0.04, () => {
    bothSides(pen, () => {
      shape(
        pen,
        MAROON,
        "M 0 -10 C 30 -36 58 -36 66 -28 C 72 -8 72 12 66 30 C 54 36 30 34 0 12 Z",
      );
    });
    shape(pen, RED, ovalPath(0, 1, 14, 17));
  });
}

export function pigHead(pen: Pen) {
  const face =
    "M 0 -112 C 84 -112 128 -66 134 -8 C 150 28 142 92 92 116 C 60 136 -60 136 -92 116 C -142 92 -150 28 -134 -8 C -128 -66 -84 -112 0 -112 Z";
  shape(pen, PINK, face);
  if (!pen.icon) {
    ink(pen, "M -84 124 C -50 156 50 156 84 124", 4);
    ink(pen, "M -58 96 C -30 118 30 118 58 96", 3, "#a8645b");
  }
  spot(pen, "rgba(163, 58, 44, 0.22)", -92, 42, 28, 20);
  spot(pen, "rgba(163, 58, 44, 0.22)", 92, 42, 28, 20);
  // Smug mouth, then the snout on top.
  ink(pen, "M -62 62 C -40 92 40 92 66 58 M 60 52 Q 70 56 74 66", 5);
  shape(pen, PINK_DARK, ovalPath(0, 34, 62, 44));
  spot(pen, "#e0988d", 0, 24, 46, 24);
  shape(pen, "#5a2f2a", ovalPath(-22, 34, 10, 17, 0.1), 2.5);
  shape(pen, "#5a2f2a", ovalPath(22, 34, 10, 17, -0.1), 2.5);
  if (!pen.icon)
    ink(
      pen,
      "M -30 -16 Q 0 -26 30 -16 M -20 -28 Q 0 -34 20 -28",
      2.5,
      "#a8645b",
    );

  const gaze = {
    y: -40,
    r: pen.icon ? 27 : 21,
    iris: "#4c6d86",
    lid: PINK_DARK,
  } as const;
  eye(pen, { ...gaze, x: -58, closed: 0.4, look: [0.3, 0.5], slope: 0.1 });
  eye(pen, { ...gaze, x: 58, closed: 0.24, look: [-0.2, 0.5] });

  // Ears that fold over.
  bothSides(pen, () => {
    shape(
      pen,
      PINK,
      "M 74 -92 C 96 -136 134 -152 160 -146 C 170 -110 160 -62 140 -34 C 122 -44 116 -66 74 -92 Z",
    );
    shape(
      pen,
      PINK_DARK,
      "M 104 -98 C 120 -120 138 -130 150 -128 C 154 -102 148 -76 138 -58 C 128 -70 120 -84 104 -98 Z",
      0,
    );
  });

  if (!pen.icon) {
    // The monocle on its chain.
    const ring = ovalPath(58, -40, 35);
    spot(pen, "rgba(255, 253, 244, 0.2)", 58, -40, 34);
    const chain = "M 90 -26 C 122 20 110 90 118 150 C 122 176 116 196 108 210";
    ink(pen, chain, 6);
    ink(pen, chain, 2.5, GOLD);
    ink(pen, ring, 9);
    ink(pen, ring, 4.5, GOLD);
    ink(pen, "M -82 -78 Q -60 -90 -36 -80", 4.5);
  }

  // A top hat, slightly too small.
  at(pen, 4, -96, 1, -0.07, () => {
    shape(
      pen,
      "#3a3432",
      "M -56 0 C -58 -50 -64 -90 -70 -126 C -30 -140 30 -140 70 -126 C 64 -90 58 -50 56 0 Z",
    );
    shape(pen, RED, "M -58 -34 Q 0 -20 58 -34 L 56 0 Q 0 14 -56 0 Z", 3.5);
    shape(
      pen,
      "#3a3432",
      "M -100 2 C -96 -12 -70 -6 -56 0 Q 0 14 56 0 C 70 -6 96 -12 100 2 C 80 30 -80 30 -100 2 Z",
    );
    if (!pen.icon)
      ink(pen, "M -44 -118 C -40 -94 -38 -70 -38 -50", 4, "#6b625d");
  });
}

const COW_WHITE = "#f5eddc";
const COW_BLACK = "#3b3331";
const MUZZLE = "#e2a89a";

/** The cow. This whole business is named after her, and she could not care less. */
export function cowBust(pen: Pen) {
  const body =
    "M -84 60 C -150 100 -222 200 -230 400 L 224 400 C 216 200 150 100 84 60 Z";
  shape(pen, COW_WHITE, body);
  within(pen, body, () => {
    shape(
      pen,
      COW_BLACK,
      "M -260 160 C -190 130 -140 180 -150 240 C -160 290 -110 320 -120 420 L -260 420 Z",
      3,
    );
    shape(
      pen,
      COW_BLACK,
      "M 260 110 C 190 90 110 130 122 190 C 132 240 190 230 196 290 C 200 340 160 370 160 420 L 270 420 Z",
      3,
    );
    shape(
      pen,
      COW_BLACK,
      "M -70 330 C -40 300 0 330 -6 370 C -10 410 -70 420 -86 390 C -96 370 -88 346 -70 330 Z",
      3,
    );
  });
  ink(pen, body, 4);
  // A leather strap with a bell.
  const strap =
    "M -112 116 C -60 178 60 178 112 116 L 120 146 C 62 212 -62 212 -120 146 Z";
  shape(pen, "#8f5530", strap);
  ink(pen, "M -110 136 C -58 192 58 192 110 136", 2, "#e0b98a");
  shape(pen, INK, "M -12 176 H 12 V 206 H -12 Z", 0);
  shape(
    pen,
    GOLD,
    "M -26 204 C -26 192 26 192 26 204 C 30 236 42 262 50 284 C 20 296 -20 296 -50 284 C -42 262 -30 236 -26 204 Z",
  );
  ink(pen, "M -46 272 C -18 282 18 282 46 272", 3);
  spot(pen, "rgba(255, 253, 244, 0.5)", -16, 236, 6, 20, 0.2);
  shape(pen, OCHRE, ovalPath(2, 296, 10));
}

export function cowHead(pen: Pen) {
  // Horns.
  bothSides(pen, () => {
    const horn =
      "M 44 -128 C 80 -128 94 -152 82 -206 C 126 -184 134 -114 86 -94 C 70 -88 52 -90 44 -96 Z";
    shape(pen, "#e6d6b0", horn, 0);
    within(pen, horn, () => {
      shape(pen, "#6b5847", "M 70 -220 H 140 V -170 Q 108 -162 80 -172 Z", 0);
    });
    ink(pen, horn, 4);
  });
  // Ears straight out to the side.
  bothSides(pen, () => {
    shape(
      pen,
      COW_BLACK,
      "M 84 -84 C 126 -112 176 -94 190 -52 C 158 -18 112 -26 84 -48 Z",
    );
    shape(
      pen,
      MUZZLE,
      "M 106 -76 C 134 -90 162 -78 170 -56 C 148 -40 122 -44 106 -56 Z",
      0,
    );
  });

  const face =
    "M 0 -134 C 66 -134 106 -104 102 -48 C 100 -8 86 20 88 60 L -88 60 C -86 20 -100 -8 -102 -48 C -106 -104 -66 -134 0 -134 Z";
  shape(pen, COW_WHITE, face);
  within(pen, face, () => {
    shape(
      pen,
      COW_BLACK,
      "M -120 -140 L -18 -140 C -10 -100 -30 -70 -22 -34 C -18 4 -50 26 -70 20 C -90 14 -110 20 -130 20 Z",
      0,
    );
    shape(
      pen,
      COW_BLACK,
      "M 120 -140 L 36 -140 C 20 -110 40 -84 28 -50 C 20 -14 48 0 72 -4 C 96 -8 110 0 130 0 Z",
      0,
    );
  });
  ink(pen, face, 4);

  // The big soft muzzle.
  shape(
    pen,
    MUZZLE,
    "M 0 14 C 66 6 114 44 112 86 C 108 130 56 146 0 146 C -56 146 -108 130 -112 86 C -114 44 -66 6 0 14 Z",
  );
  shape(pen, "#6d3a34", ovalPath(-46, 62, 15, 20, 0.4), 3);
  shape(pen, "#6d3a34", ovalPath(46, 62, 15, 20, -0.4), 3);
  ink(pen, "M -70 102 C -40 122 40 124 78 98", 5);
  if (!pen.icon) {
    ink(pen, "M 72 90 Q 82 94 86 104", 4);
    for (const [x, y] of [
      [-14, 88],
      [4, 96],
      [18, 84],
      [-2, 74],
    ] as const) {
      spot(pen, "#a8645b", x, y, 3);
    }
    // A daisy for after dinner.
    const stem = "M -52 112 C -86 118 -118 104 -138 74";
    ink(pen, stem, 10);
    ink(pen, stem, 5, "#6d8a4c");
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      shape(
        pen,
        "#fdf9ec",
        ovalPath(-146 + Math.cos(a) * 21, 58 + Math.sin(a) * 21, 15, 7.5, a),
        2.5,
      );
    }
    shape(pen, GOLD, ovalPath(-146, 58, 12), 3);
  }

  // Heavy lids and long lashes.
  const gaze = {
    y: -44,
    r: pen.icon ? 32 : 27,
    lid: "#8d7a72",
    closed: 0.44,
    look: [0.1, 0.4],
  } as const;
  eye(pen, { ...gaze, x: -56, slope: 0.08 });
  eye(pen, { ...gaze, x: 60, slope: -0.08 });
  if (!pen.icon) {
    bothSides(pen, () => {
      ink(
        pen,
        "M 82 -56 Q 92 -58 98 -68 M 76 -66 Q 85 -70 89 -81 M 68 -72 Q 75 -78 76 -89",
        4.5,
        "#b5a197",
      );
    });
  }

  // Curls between the horns.
  shape(
    pen,
    COW_BLACK,
    "M -52 -116 C -70 -140 -50 -166 -30 -156 C -26 -180 4 -182 8 -162 C 26 -178 52 -164 44 -142 C 64 -136 60 -108 40 -110 C 30 -88 10 -88 2 -102 C -10 -84 -30 -88 -32 -104 C -40 -98 -48 -104 -52 -116 Z",
    3.5,
  );
  if (!pen.icon) {
    ink(
      pen,
      "M -30 -138 q 10 -8 16 4 M 12 -140 q 12 -8 16 6 M -8 -122 q 10 -6 14 6",
      2.5,
      "#8d7a72",
    );
  }
}

const CHESTNUT = "#ad6036";
const BLOND = "#e8cb8a";
const BLOND_DARK = "#b08c45";

/** The horse is the dearest of them all, and has hired someone for the hair. */
export function horseBust(pen: Pen) {
  const body =
    "M 0 -20 C 0 60 -30 130 -90 210 C -130 266 -150 330 -152 400 L 220 400 C 226 250 200 60 120 -90 Z";
  shape(pen, CHESTNUT, body);
  ink(pen, "M -40 250 C 0 270 40 330 44 400", 3, "#7a3f20");
  // The mane falls over the neck in waves.
  shape(
    pen,
    BLOND,
    "M 44 -196 C 110 -200 150 -150 156 -100 C 196 -70 210 -20 200 24 C 232 60 238 120 218 160 C 236 200 234 256 206 292 C 184 330 136 330 122 296 C 88 286 80 246 98 218 C 68 196 70 150 92 128 C 62 104 66 58 90 36 C 62 10 66 -40 84 -60 C 60 -90 40 -140 44 -196 Z",
  );
  for (const d of [
    "M 84 -168 C 124 -130 112 -90 134 -50 C 156 -10 134 20 146 60 C 158 100 138 130 150 170 C 160 210 142 240 154 290",
    "M 110 -140 C 156 -96 144 -50 170 -10 C 190 30 166 60 184 100 C 198 140 176 170 190 210 C 196 240 186 262 180 288",
    "M 100 -60 C 112 -30 100 10 112 40 C 124 74 104 104 116 140 C 126 172 112 200 122 236",
  ]) {
    ink(pen, d, 3, BLOND_DARK);
  }
  // First prize, naturally.
  at(pen, 26, 236, 1, -0.06, () => {
    shape(
      pen,
      "#3f5f96",
      "M -26 18 L -44 118 L -20 100 L -4 122 L 0 24 Z",
      3.5,
    );
    shape(pen, "#2f4a78", "M 26 18 L 44 118 L 20 100 L 4 122 L 0 24 Z", 3.5);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      shape(
        pen,
        i % 2 ? "#4d6fa8" : "#3f5f96",
        ovalPath(Math.cos(a) * 36, Math.sin(a) * 36, 15, 11, a),
        2.5,
      );
    }
    shape(pen, GOLD, ovalPath(0, 0, 33));
    ink(pen, ovalPath(0, 0, 25), 2, "#8d6a22");
    ink(pen, "M -8 -8 L 2 -15 V 15 M -8 15 H 12", 6, "#6e4d12");
  });
}

export function horseHead(pen: Pen) {
  // The far ear.
  shape(
    pen,
    "#8c4a27",
    "M -4 -178 C -26 -214 -20 -250 -4 -272 C 20 -248 30 -216 26 -184 Z",
  );
  const face =
    "M 52 -196 C 10 -214 -40 -198 -56 -160 C -76 -106 -112 -44 -148 -2 C -180 32 -184 78 -158 94 C -148 98 -146 100 -146 106 C -142 128 -108 124 -92 98 C -52 76 -10 76 34 56 C 84 34 106 -30 98 -92 C 92 -142 80 -180 52 -196 Z";
  shape(pen, CHESTNUT, face);
  within(pen, face, () => {
    // Blaze down the nose, and a soft grey-pink muzzle.
    shape(
      pen,
      COW_WHITE,
      "M -20 -220 C -34 -170 -70 -100 -104 -48 C -130 -8 -150 10 -190 30 L -220 -60 L -90 -230 Z",
      0,
    );
    shape(
      pen,
      "#cf9c86",
      "M -190 -10 C -150 0 -120 30 -106 70 C -100 90 -96 110 -90 140 L -210 140 Z",
      0,
    );
  });
  ink(pen, face, 4);
  // Nostril, a proud mouth and the cheek.
  shape(pen, "#5a2f26", ovalPath(-146, 40, 10, 15, 0.7), 3);
  ink(
    pen,
    "M -156 92 C -130 92 -116 80 -104 62 M -108 56 Q -98 58 -96 68",
    4.5,
  );
  if (!pen.icon) ink(pen, "M 60 -40 C 58 0 34 28 0 38", 3, "#7a3f20");

  // The bridle.
  if (!pen.icon) {
    const straps =
      "M -58 34 C -84 28 -104 4 -112 -36 M -46 40 C -10 -10 20 -70 34 -190 M 36 -170 C 16 -176 -20 -180 -52 -160";
    ink(pen, straps, 15);
    ink(pen, straps, 9, RED);
    ink(pen, ovalPath(-50, 36, 12), 9);
    ink(pen, ovalPath(-50, 36, 12), 4.5, GOLD);
  }

  eye(pen, {
    x: -16,
    y: -98,
    r: pen.icon ? 30 : 25,
    lid: "#8c4a27",
    closed: 0.36,
    look: [-0.6, 0.1],
    slope: -0.14,
  });
  if (!pen.icon) {
    ink(pen, "M -44 -106 L -54 -114 M -42 -116 L -50 -126", 3.5);
  }

  // The near ear, and a fringe that took all morning.
  shape(
    pen,
    CHESTNUT,
    "M 30 -184 C 14 -226 28 -264 52 -288 C 74 -256 80 -218 68 -180 Z",
  );
  shape(
    pen,
    "#e0b09a",
    "M 42 -196 C 34 -226 40 -248 52 -262 C 62 -242 64 -220 58 -194 Z",
    0,
  );
  shape(
    pen,
    BLOND,
    "M 44 -204 C 0 -236 -58 -214 -66 -170 C -80 -150 -78 -120 -60 -104 C -62 -126 -52 -138 -40 -142 C -44 -126 -40 -112 -28 -104 C -30 -126 -14 -142 2 -146 C 26 -152 44 -172 44 -204 Z",
    3.5,
  );
  if (pen.icon) {
    // The start of the mane, or the head could be a cow's.
    shape(
      pen,
      BLOND,
      "M 60 -206 C 118 -190 146 -120 134 -66 C 152 -24 136 30 104 56 C 74 40 82 -4 94 -36 C 76 -76 92 -130 60 -206 Z",
    );
  } else {
    ink(
      pen,
      "M 28 -204 C -8 -210 -44 -190 -56 -152 M 30 -190 C 6 -188 -18 -174 -30 -146",
      2.5,
      BLOND_DARK,
    );
  }
}
