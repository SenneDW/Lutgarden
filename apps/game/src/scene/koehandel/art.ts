import type { Animal } from "@lutgarden/koehandel";
import { ANIMAL_VALUES, ANIMALS } from "@lutgarden/koehandel";
import { PORTRAITS } from "./art-animals";
import {
  at,
  bothWays,
  CARD_ART_HEIGHT,
  CARD_ART_WIDTH,
  CREAM,
  type Ctx,
  ICON_SIZE,
  INK,
  ink,
  ovalPath,
  PAPER,
  type Pen,
  paper,
  shape,
  wear,
  within,
} from "./art-kit";
import { drawValue } from "./art-money";

/**
 * Koehandel's own cards, drawn on a canvas like the playing cards (see cardTextures.ts): ten
 * animals who had their portrait taken for the café wall, and old banknotes to buy them with.
 */
export { CARD_ART_HEIGHT, CARD_ART_WIDTH, ICON_SIZE } from "./art-kit";
export { drawMoneyBack, drawMoneyCard } from "./art-money";

/** The picture part of an animal card. */
const FRAME = { x: 24, y: 24, w: CARD_ART_WIDTH - 48, h: CARD_ART_HEIGHT - 48 };
/** The paper corner with the value and the little head: enough to know a card in a stack. */
const CORNER = { w: 146, h: 206 };

/** Faded wallpaper behind the sitter, with more light in the middle. */
function drawWall(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
  ctx.strokeStyle = "rgba(34, 26, 20, 0.1)";
  ctx.lineWidth = 3;
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 8; col++) {
      const x = FRAME.x + 30 + col * 66 + (row % 2) * 33;
      const y = FRAME.y + 26 + row * 54;
      ctx.beginPath();
      ctx.moveTo(x, y - 15);
      ctx.quadraticCurveTo(x + 3, y - 3, x + 10, y);
      ctx.quadraticCurveTo(x + 3, y + 3, x, y + 15);
      ctx.quadraticCurveTo(x - 3, y + 3, x - 10, y);
      ctx.quadraticCurveTo(x - 3, y - 3, x, y - 15);
      ctx.stroke();
    }
  }
  const light = ctx.createRadialGradient(
    CARD_ART_WIDTH / 2,
    300,
    60,
    CARD_ART_WIDTH / 2,
    340,
    430,
  );
  light.addColorStop(0, "rgba(255, 250, 230, 0.36)");
  light.addColorStop(0.6, "rgba(255, 250, 230, 0)");
  light.addColorStop(1, "rgba(40, 24, 10, 0.24)");
  ctx.fillStyle = light;
  ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
}

/** The value and a little head in the top-left corner; drawn twice, see `bothWays`. */
function drawCorner(pen: Pen, animal: Animal) {
  const { ctx } = pen;
  const { x, y } = FRAME;
  const tab = new Path2D();
  tab.moveTo(x, y);
  tab.lineTo(x + CORNER.w, y);
  tab.lineTo(x + CORNER.w, y + CORNER.h - 26);
  tab.quadraticCurveTo(
    x + CORNER.w,
    y + CORNER.h,
    x + CORNER.w - 26,
    y + CORNER.h,
  );
  tab.lineTo(x, y + CORNER.h);
  tab.closePath();
  shape(pen, PAPER, tab, 5);
  drawValue(
    ctx,
    ANIMAL_VALUES[animal],
    { x: x + 9, y: y + 13, w: CORNER.w - 18, h: 80 },
    INK,
  );
  at(pen, x + CORNER.w / 2 - 49, y + 101, 98 / ICON_SIZE, 0, () =>
    drawHead(ctx, animal, 5),
  );
}

/** An animal as it sits on its card, on nothing: as on the box of a game. */
export function drawAnimalPortrait(ctx: Ctx, animal: Animal) {
  const { bust, head, card } = PORTRAITS[animal];
  const pen: Pen = { ctx, weight: 1, icon: false };
  at(pen, card.x, card.y, card.scale, 0, () => {
    bust(pen);
    head(pen);
  });
}

export function drawAnimalCard(ctx: Ctx, animal: Animal) {
  const { wall } = PORTRAITS[animal];
  const pen: Pen = { ctx, weight: 1, icon: false };
  const seed = ANIMALS.indexOf(animal);
  paper(ctx, 100 + seed);

  const frame = new Path2D();
  frame.roundRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h, 14);
  within(pen, frame, () => {
    drawWall(ctx, wall);
    drawAnimalPortrait(ctx, animal);
    bothWays(ctx, () => drawCorner(pen, animal));
  });
  ink(pen, frame, 6);
  wear(ctx, 120 + seed);
}

/** Only the head, filling the square of an icon, with outlines this thick. */
function drawHead(ctx: Ctx, animal: Animal, line: number) {
  const { head, icon } = PORTRAITS[animal];
  const pen: Pen = { ctx, weight: line / (4 * icon.scale), icon: true };
  at(pen, icon.x, icon.y, icon.scale, 0, () => head(pen));
}

/**
 * The head on a see-through background, cut out with a cream edge around the ink like a
 * sticker: the ink shows on light paper, the edge on a dark chalkboard.
 */
export function drawAnimalIcon(ctx: Ctx, animal: Animal) {
  const el = document.createElement("canvas");
  el.width = ICON_SIZE;
  el.height = ICON_SIZE;
  const cut = el.getContext("2d");
  if (!cut) return;
  drawHead(cut, animal, 6);
  // The same head all in cream, shifted every way, makes the edge.
  cut.globalCompositeOperation = "source-in";
  cut.fillStyle = CREAM;
  cut.fillRect(0, 0, ICON_SIZE, ICON_SIZE);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ctx.drawImage(el, Math.cos(a) * 8, Math.sin(a) * 8);
  }
  drawHead(ctx, animal, 6);
}

/** The back of the animals: a cowhide, with the cow herself in the middle. */
export function drawAnimalBack(ctx: Ctx) {
  const pen: Pen = { ctx, weight: 1, icon: false };
  const [w, h] = [CARD_ART_WIDTH, CARD_ART_HEIGHT];
  paper(ctx, 90);
  const field = new Path2D();
  field.roundRect(34, 34, w - 68, h - 68, 18);
  shape(pen, "#f1e7d2", field, 0);
  within(pen, field, () => {
    for (const patch of [
      "M 20 20 H 190 C 200 70 170 90 150 120 C 130 160 80 150 60 190 C 50 210 30 210 20 200 Z",
      "M 260 20 H 500 V 150 C 460 170 430 140 400 150 C 350 160 330 120 300 110 C 260 90 250 60 260 20 Z",
      "M 20 270 C 60 250 110 260 120 310 C 130 350 100 380 110 420 C 116 470 60 480 20 460 Z",
      "M 500 220 C 460 210 410 240 410 290 C 410 340 450 340 440 390 C 434 430 470 450 500 440 Z",
      "M 20 540 C 70 520 110 550 150 540 C 200 530 220 580 200 620 C 190 650 200 680 190 700 H 20 Z",
      "M 250 700 C 250 650 290 640 310 600 C 330 560 390 570 400 530 C 420 500 470 510 500 520 V 700 Z",
      "M 210 180 C 240 160 290 180 280 210 C 270 236 220 230 206 212 C 200 200 200 188 210 180 Z",
      "M 190 500 C 220 480 260 490 262 512 C 258 536 214 540 196 526 C 186 516 184 508 190 500 Z",
    ]) {
      shape(pen, "#4a3a32", patch, 0);
    }
  });
  ink(pen, field, 5, "#4a3a32");
  shape(pen, "#4f6b45", ovalPath(w / 2, h / 2, 122, 132), 14);
  ink(pen, ovalPath(w / 2, h / 2, 122, 132), 7, CREAM);
  at(pen, w / 2 - 92, h / 2 - 98, 184 / ICON_SIZE, 0, () =>
    drawAnimalIcon(ctx, "cow"),
  );
  wear(ctx, 91);
}
