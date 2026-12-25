import type { Animal, MoneyValue } from "@lutgarden/koehandel";
import {
  CARD_ART_HEIGHT,
  CARD_ART_WIDTH,
  drawAnimalBack,
  drawAnimalCard,
  drawAnimalIcon,
  drawMoneyBack,
  drawMoneyCard,
  ICON_SIZE,
} from "../../scene/koehandel/art";

type Draw = (ctx: CanvasRenderingContext2D) => void;

/** Small pictures (data URLs) of the Koehandel cards for the HTML menus, drawn once and kept. */
const cache = new Map<string, string>();

function canvas(width: number, height: number) {
  const el = document.createElement("canvas");
  el.width = Math.round(width);
  el.height = Math.round(height);
  return { el, ctx: el.getContext("2d") };
}

/**
 * Draws at full size and then shrinks in halves, which keeps the thin lines and the small
 * digits much sharper than drawing small at once.
 */
function picture(
  key: string,
  width: number,
  height: number,
  scale: number,
  draw: Draw,
): string {
  const cached = cache.get(key);
  if (cached) return cached;
  const full = canvas(width, height);
  if (!full.ctx) return "";
  draw(full.ctx);
  let { el } = full;
  for (let at = 1; at > scale; ) {
    at = Math.max(scale, at / 2);
    const smaller = canvas(width * at, height * at);
    if (!smaller.ctx) return "";
    smaller.ctx.imageSmoothingQuality = "high";
    smaller.ctx.drawImage(el, 0, 0, smaller.el.width, smaller.el.height);
    el = smaller.el;
  }
  const url = el.toDataURL("image/png");
  cache.set(key, url);
  return url;
}

const CARD_SCALE = 0.35;

const card = (key: string, draw: Draw) =>
  picture(key, CARD_ART_WIDTH, CARD_ART_HEIGHT, CARD_SCALE, draw);

/** A whole animal card. */
export const animalCardImage = (animal: Animal) =>
  card(`card-${animal}`, (ctx) => drawAnimalCard(ctx, animal));

/** A whole money card. */
export const moneyCardImage = (value: MoneyValue) =>
  card(`money-${value}`, (ctx) => drawMoneyCard(ctx, value));

/** The back of the animal cards. */
export const animalBackImage = () => card("card-back", drawAnimalBack);

/** The back of the money cards: a hidden offer, or someone else's money. */
export const moneyBackImage = () => card("money-back", drawMoneyBack);

/** Only the animal's head on a see-through background, for chips and tables. */
export const animalIcon = (animal: Animal) =>
  picture(`icon-${animal}`, ICON_SIZE, ICON_SIZE, 0.5, (ctx) =>
    drawAnimalIcon(ctx, animal),
  );
