import { type CardId, DEAL_ROUNDS } from "@lutgarden/engine";
import {
  type CardPose,
  discardPose,
  type HandSort,
  handOrder,
  stackPose,
  type TableCard,
  type TablePicture,
  type TableShape,
} from "./layout";

/**
 * How the cards move from one moment of the game to the next: which card goes when, and where
 * a card that is new on the table starts. Pure, so it can be tested without a 3D view.
 */

/** The longest a single card takes to get where it's going (see Card3D). */
export const FLIGHT_MS = 700;
const DEAL_START_MS = 180;
const DEAL_STEP_MS = 110;
const START_CARD_PAUSE_MS = 260;
const PLAY_STEP_MS = 170;
const DRAW_PAUSE_MS = 220;
const DRAW_STEP_MS = 150;
const GATHER_STEP_MS = 9;
/** A card that ends its own trick (a joker) lies on the pile this long before all of it goes. */
const SHOWN_MS = 1600;
/** Reshuffling the discard pile: pick it up and turn it over, cut it, riffle it. */
const PICK_UP_STEP_MS = 6;
const PICK_UP_MS = 620;
const CUT_PAUSE_MS = 140;
const CUT_MS = 280;
const RIFFLE_PAUSE_MS = 120;
const RIFFLE_STEP_MS = 16;
const RIFFLE_MS = 260;

/** A stop on a card's way to its place, e.g. a half of the deck while it is shuffled. */
export interface Waypoint {
  pose: CardPose;
  /** Milliseconds after the start of the choreography that the card sets off for this stop. */
  at: number;
  /** How long the trip there takes; worked out from the distance when left out. */
  ms?: number;
  /** How high the card rises on the way; worked out from the distance when left out. */
  arc?: number;
}

export interface Choreography {
  /** Milliseconds each card waits before it moves. Cards not listed move straight away. */
  delays: ReadonlyMap<CardId, number>;
  /** Where cards that are new on the table appear before they move to their place. */
  initial: ReadonlyMap<CardId, CardPose>;
  /** Stops a card makes before it sets off for its place at its delay. */
  paths: ReadonlyMap<CardId, readonly Waypoint[]>;
  /** When the cards are riffled, for the shuffling sound; unset when nothing is shuffled. */
  shuffleAt?: number;
  /** When the last card starts moving, in milliseconds. */
  lastStart: number;
}

export const STILL: Choreography = {
  delays: new Map(),
  initial: new Map(),
  paths: new Map(),
  lastStart: 0,
};

/** How long a choreography takes until every card is in place. */
export function duration(moves: Choreography): number {
  return moves.lastStart + FLIGHT_MS;
}

/**
 * The hand cards in the order the dealer hands them out: 2, 3 and 2 at a time per player,
 * starting left of the dealer. A hand that is bigger than 7 gets the rest 3 at a time. Yours
 * comes in the order it lies in (`sort`), so it fills from left to right without gaps.
 */
export function dealOrder(view: TablePicture, sort?: HandSort): TableCard[] {
  const count = view.players.length;
  const queues = view.players.map((_, p) => handOrder(view, p, sort));
  const order: TableCard[] = [];
  for (let round = 0; queues.some((q) => q.length > 0); round++) {
    const size = DEAL_ROUNDS[round] ?? 3;
    for (let k = 1; k <= count; k++) {
      order.push(...(queues[(view.dealer + k) % count]?.splice(0, size) ?? []));
    }
  }
  return order;
}

/**
 * The whole deck in one face-down stack, bottom card first: the draw pile, then the start
 * card, then the hands, so the first card to be dealt lies on top.
 */
export function stackOrder(view: TablePicture, sort?: HandSort): TableCard[] {
  return [
    ...view.drawPile,
    ...view.discardPile,
    ...dealOrder(view, sort).reverse(),
  ];
}

export function deckLayout(
  view: TablePicture,
  shape: TableShape,
  sort?: HandSort,
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  stackOrder(view, sort).forEach((card, i) => {
    poses.set(card.id, stackPose(shape, i, card.face));
  });
  return poses;
}

/** Every card goes back onto the deck, so the stack grows from the bottom up. */
export function gather(view: TablePicture, sort?: HandSort): Choreography {
  const delays = new Map<CardId, number>();
  const stay = view.drawPile.length;
  let lastStart = 0;
  stackOrder(view, sort).forEach((card, i) => {
    const delay = Math.max(0, i - stay) * GATHER_STEP_MS;
    delays.set(card.id, delay);
    lastStart = Math.max(lastStart, delay);
  });
  return { delays, initial: new Map(), paths: new Map(), lastStart };
}

/** Deals a round from the deck: the hands card by card, then the start card. */
export function deal(
  view: TablePicture,
  shape: TableShape,
  sort?: HandSort,
): Choreography {
  const delays = new Map<CardId, number>();
  let t = DEAL_START_MS;
  for (const card of dealOrder(view, sort)) {
    delays.set(card.id, t);
    t += DEAL_STEP_MS;
  }
  t += START_CARD_PAUSE_MS - DEAL_STEP_MS;
  for (const card of view.discardPile) {
    delays.set(card.id, t);
    t += DEAL_STEP_MS;
  }
  return {
    delays,
    initial: deckLayout(view, shape, sort),
    paths: new Map(),
    lastStart: t - DEAL_STEP_MS,
  };
}

type Place =
  | { zone: "draw" | "discard"; index: number }
  | { zone: "hand"; player: number };

/** A pose moved sideways along the table and turned a little, for the halves of a cut deck. */
function shifted(pose: CardPose, dx: number, spin: number): CardPose {
  const [x, y, z] = pose.position;
  const [rx, ry, rz] = pose.rotation;
  return { ...pose, position: [x + dx, y, z], rotation: [rx, ry, rz + spin] };
}

/**
 * One turn: the cards that were put down go first, in the order they were laid. Then the
 * cards someone has to draw, from the top of the draw pile. When the draw pile runs out
 * halfway, the discard pile is shuffled into a new one before the rest is drawn:
 *
 * 1. Everything under the top card is picked up and turned over onto the empty draw pile.
 *    The reshuffled cards have new ids, so they start where the old ones lay, showing the
 *    old faces until they are face down. That shows nothing new: those faces were on the
 *    table, and the new order is unknown.
 * 2. The stack is cut in two halves, side by side.
 * 3. The halves are riffled back into one stack, a card from each in turn.
 *
 * Cards that went from a hand straight to the stack and are to be shown (`shown`) first go to
 * the pile, face up; after a while the whole pile goes to the stack.
 */
export function turn(
  before: TablePicture,
  after: TablePicture,
  shape: TableShape,
): Choreography {
  const places = new Map<CardId, Place>();
  before.drawPile.forEach((c, index) => {
    places.set(c.id, { zone: "draw", index });
  });
  before.discardPile.forEach((c, index) => {
    places.set(c.id, { zone: "discard", index });
  });
  before.players.forEach((p, player) => {
    for (const c of p.hand) places.set(c.id, { zone: "hand", player });
  });

  const delays = new Map<CardId, number>();
  const initial = new Map<CardId, CardPose>();
  const paths = new Map<CardId, Waypoint[]>();
  let shuffleAt: number | undefined;
  let t = 0;
  let lastStart = 0;
  const schedule = (id: CardId, delay: number) => {
    delays.set(id, delay);
    lastStart = Math.max(lastStart, delay);
  };

  const shown = after.drawPile.filter(
    (c) => after.shown?.includes(c.id) && places.get(c.id)?.zone === "hand",
  );
  shown.forEach((c, i) => {
    const pose = discardPose(shape, c, before.discardPile.length + i);
    paths.set(c.id, [{ pose, at: i * PLAY_STEP_MS }]);
  });
  if (shown.length > 0) {
    for (const c of after.drawPile) {
      if (places.get(c.id)?.zone !== "draw") schedule(c.id, SHOWN_MS);
    }
  }

  const played = after.discardPile.filter(
    (c) => places.get(c.id)?.zone !== "discard",
  );
  played.forEach((c, i) => {
    schedule(c.id, i * PLAY_STEP_MS);
  });
  if (played.length > 0) {
    t = (played.length - 1) * PLAY_STEP_MS + DRAW_PAUSE_MS;
  }

  // Cards that went into a hand: first the ones from the old draw pile, top first, then the
  // ones that only exist since the reshuffle.
  const drawn = after.players.flatMap((p, player) =>
    p.hand.filter((c) => {
      const place = places.get(c.id);
      return !(place?.zone === "hand" && place.player === player);
    }),
  );
  const drawIndex = (id: CardId) => {
    const place = places.get(id);
    return place?.zone === "draw" ? place.index : -1;
  };
  const drawnOld = drawn
    .filter((c) => places.has(c.id))
    .sort((a, b) => drawIndex(b.id) - drawIndex(a.id));
  const drawnNew = drawn.filter((c) => !places.has(c.id));

  drawnOld.forEach((c, i) => {
    schedule(c.id, t + i * DRAW_STEP_MS);
  });
  if (drawnOld.length > 0) {
    t += drawnOld.length * DRAW_STEP_MS;
  }

  // The new draw pile from the bottom up, with the cards drawn from it on top: the first
  // card drawn lay highest.
  const fresh = after.drawPile.filter((c) => !places.has(c.id));
  const stack = [...fresh, ...[...drawnNew].reverse()];
  if (stack.length > 0) {
    // The cards that were on the discard pile and are gone now, bottom first.
    const gone = before.discardPile
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => !after.discardPile.some((a) => a.id === c.id));
    const half = Math.ceil(stack.length / 2);
    const split = Math.min(0.55, (shape.discardX - shape.drawX) * 0.24);
    const pickUp = t + DRAW_PAUSE_MS;
    const cut =
      pickUp + (stack.length - 1) * PICK_UP_STEP_MS + PICK_UP_MS + CUT_PAUSE_MS;
    const riffle = cut + CUT_MS + RIFFLE_PAUSE_MS;
    shuffleAt = riffle;

    stack.forEach((c, k) => {
      // Riffled: the cards come from the left and the right half in turn. The left half is
      // the bottom of the picked-up stack, the right half its top.
      const side = k % 2;
      const inHalf = Math.floor(k / 2);
      const height = side === 0 ? inHalf : half + inHalf;
      // Turning the pile over puts its top card at the bottom.
      const from = gone[gone.length - 1 - height];
      initial.set(
        c.id,
        from
          ? discardPose(shape, from.c, from.i)
          : { ...discardPose(shape, c, 0), face: null },
      );
      const picked = stackPose(shape, height, null);
      const halfPose = shifted(
        stackPose(shape, inHalf, null),
        side === 0 ? -split : split,
        side === 0 ? 0.1 : -0.1,
      );
      const order = from ? from.i : height;
      const path: Waypoint[] = [
        { pose: picked, at: pickUp + order * PICK_UP_STEP_MS, ms: PICK_UP_MS },
        { pose: halfPose, at: cut, ms: CUT_MS, arc: 0.12 },
      ];
      const landed = riffle + k * RIFFLE_STEP_MS;
      if (k < fresh.length) {
        // It stays on the new draw pile: riffling it in is its last trip.
        paths.set(c.id, path);
        schedule(c.id, landed);
      } else {
        path.push({
          pose: stackPose(shape, k, null),
          at: landed,
          ms: RIFFLE_MS,
        });
        paths.set(c.id, path);
      }
    });
    t =
      riffle + (stack.length - 1) * RIFFLE_STEP_MS + RIFFLE_MS + DRAW_PAUSE_MS;
  }

  drawnNew.forEach((c, i) => {
    schedule(c.id, t + i * DRAW_STEP_MS);
  });

  return { delays, initial, paths, shuffleAt, lastStart };
}
