import type { Animal } from "@lutgarden/koehandel";
import { isJoker, type Card as PlayingCard } from "@lutgarden/presidenten";
import { type RefObject, useEffect, useState } from "react";
import { drawFace, faceKey } from "../../scene/cardTextures";
import { COURT_WIDTH, drawFigure } from "../../scene/courtCards";
import {
  CARD_ART_HEIGHT,
  CARD_ART_WIDTH,
  drawAnimalPortrait,
} from "../../scene/koehandel/art";

/**
 * What is printed on the front of a box: someone from the cards of the game, cut out, in front
 * of a ground in this light colour. A card without a figure is on it as a whole.
 */
export interface Cover {
  face: PlayingCard | { animal: Animal };
  tint: string;
  /** What the ground looks like, so that boxes next to each other differ. */
  ground: "rays" | "lozenges" | "stripes" | "dots";
}

/** Every picture is this many pixels square: sharp on the largest box, also on a phone. */
const SIZE = 600;

/** Draws the figure on nothing, its head near the top and its shoulders cut off below. */
function drawPicture(ctx: CanvasRenderingContext2D, face: Cover["face"]) {
  if ("animal" in face) {
    ctx.scale(SIZE / 500, SIZE / 500);
    ctx.translate(-6, -84);
    drawAnimalPortrait(ctx, face.animal);
  } else if (isJoker(face) || face.rank >= 11) {
    ctx.scale(SIZE / COURT_WIDTH, SIZE / COURT_WIDTH);
    drawFigure(ctx, face);
  } else {
    drawCards(ctx, face);
  }
}

/** The card itself, in front of two others that lie face down. */
function drawCards(ctx: CanvasRenderingContext2D, face: PlayingCard) {
  ctx.translate(SIZE / 2, SIZE * 0.86);
  ctx.scale(0.6, 0.6);
  for (const turn of [-0.3, 0.3, 0]) {
    ctx.save();
    ctx.rotate(turn);
    ctx.translate(-CARD_ART_WIDTH / 2, -CARD_ART_HEIGHT * 1.12);
    ctx.beginPath();
    ctx.roundRect(0, 0, CARD_ART_WIDTH, CARD_ART_HEIGHT, 34);
    ctx.shadowColor = "rgb(0 0 0 / 0.45)";
    ctx.shadowBlur = 26;
    ctx.fillStyle = "#f4f1ea";
    ctx.fill();
    ctx.shadowColor = "transparent";
    if (turn === 0) {
      ctx.clip();
      drawFace(ctx, face);
    } else {
      ctx.beginPath();
      ctx.roundRect(26, 26, CARD_ART_WIDTH - 52, CARD_ART_HEIGHT - 52, 16);
      ctx.fillStyle = "#7a2a24";
      ctx.fill();
    }
    ctx.restore();
  }
}

function draw({ face }: Cover): Promise<string> {
  const el = document.createElement("canvas");
  el.width = SIZE;
  el.height = SIZE;
  const ctx = el.getContext("2d");
  if (!ctx) return Promise.resolve("");
  drawPicture(ctx, face);
  return new Promise((done) =>
    el.toBlob((blob) => done(blob ? URL.createObjectURL(blob) : "")),
  );
}

/** The pictures that are ready, kept as long as the page is open. */
const ready = new Map<string, string>();
/** The pictures still to be drawn, and who waits for them. */
const waiting = new Map<string, { cover: Cover; tell: Set<() => void> }>();
let working = false;

/** Gives the browser room for what the player does: one picture each time it has nothing else. */
const whenIdle = (work: () => void) =>
  "requestIdleCallback" in window
    ? window.requestIdleCallback(work, { timeout: 400 })
    : setTimeout(work, 30);

function next() {
  const job = waiting.entries().next().value;
  if (!job) {
    working = false;
    return;
  }
  const [key, { cover, tell }] = job;
  draw(cover).then((url) => {
    ready.set(key, url);
    waiting.delete(key);
    for (const told of tell) told();
    whenIdle(next);
  });
}

function order(cover: Cover, told: () => void): () => void {
  const key = faceKey(cover.face);
  const job = waiting.get(key) ?? { cover, tell: new Set() };
  job.tell.add(told);
  waiting.set(key, job);
  if (!working) {
    working = true;
    whenIdle(next);
  }
  return () => {
    job.tell.delete(told);
  };
}

/**
 * The picture for a box, or null while it isn't drawn yet. The screen never waits for it: the
 * pictures are drawn one by one afterwards, and only for boxes that are on the screen or
 * almost, so the café opens as fast with twenty games as with three.
 */
export function useCover(
  cover: Cover,
  box: RefObject<Element | null>,
): string | null {
  const key = faceKey(cover.face);
  const [, redraw] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key says what is on the cover.
  useEffect(() => {
    const el = box.current;
    if (!el || ready.has(key)) return;
    let forget = () => {};
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        forget = order(cover, () => redraw((n) => n + 1));
      },
      { rootMargin: "300px" },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      forget();
    };
  }, [key]);
  return ready.get(key) ?? null;
}
