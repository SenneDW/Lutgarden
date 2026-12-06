import type { Card } from "@lutgarden/engine";
import { drawFace } from "../scene/cardTextures";

/** The faces are drawn at 512 × 717; this is sharp enough for a card shown about 70 px wide. */
const SCALE = 0.3;
const cache = new Map<string, string>();

/** A small picture of a card face (a data URL) for the HTML menus, drawn once and kept. */
export function cardImage(card: Card): string {
  const key = `${card.suit}-${card.rank}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(512 * SCALE);
  canvas.height = Math.round(717 * SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.scale(SCALE, SCALE);
  drawFace(ctx, card);
  const url = canvas.toDataURL("image/png");
  cache.set(key, url);
  return url;
}
