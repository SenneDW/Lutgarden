import {
  type CardId,
  type CardView,
  DEAL_ROUNDS,
  type GameView,
} from "@lutgarden/engine";
import { type CardPose, handOrder, stackPose, type TableShape } from "./layout";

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
const RESHUFFLE_STEP_MS = 14;

export interface Choreography {
  /** Milliseconds each card waits before it moves. Cards not listed move straight away. */
  delays: ReadonlyMap<CardId, number>;
  /** Where cards that are new on the table appear before they move to their place. */
  initial: ReadonlyMap<CardId, CardPose>;
  /** When the last card starts moving, in milliseconds. */
  lastStart: number;
}

export const STILL: Choreography = {
  delays: new Map(),
  initial: new Map(),
  lastStart: 0,
};

/** How long a choreography takes until every card is in place. */
export function duration(moves: Choreography): number {
  return moves.lastStart + FLIGHT_MS;
}

/**
 * The hand cards in the order the dealer hands them out: 2, 3 and 2 at a time per player,
 * starting left of the dealer. A hand that is bigger than 7 gets the rest 3 at a time.
 */
export function dealOrder(view: GameView): CardView[] {
  const count = view.players.length;
  const queues = view.players.map((_, p) => handOrder(view, p));
  const order: CardView[] = [];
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
export function stackOrder(view: GameView): CardView[] {
  return [...view.drawPile, ...view.discardPile, ...dealOrder(view).reverse()];
}

export function deckLayout(
  view: GameView,
  shape: TableShape,
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  stackOrder(view).forEach((card, i) => {
    poses.set(card.id, stackPose(shape, i, card.face));
  });
  return poses;
}

/** Every card goes back onto the deck, so the stack grows from the bottom up. */
export function gather(view: GameView): Choreography {
  const delays = new Map<CardId, number>();
  const stay = view.drawPile.length;
  let lastStart = 0;
  stackOrder(view).forEach((card, i) => {
    const delay = Math.max(0, i - stay) * GATHER_STEP_MS;
    delays.set(card.id, delay);
    lastStart = Math.max(lastStart, delay);
  });
  return { delays, initial: new Map(), lastStart };
}

/** Deals a round from the deck: the hands card by card, then the start card. */
export function deal(view: GameView, shape: TableShape): Choreography {
  const delays = new Map<CardId, number>();
  let t = DEAL_START_MS;
  for (const card of dealOrder(view)) {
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
    initial: deckLayout(view, shape),
    lastStart: t - DEAL_STEP_MS,
  };
}

type Place =
  | { zone: "draw" | "discard"; index: number }
  | { zone: "hand"; player: number };

/**
 * One turn: the cards that were put down go first, in the order they were laid, then a
 * reshuffled draw pile, then the cards someone had to draw.
 */
export function turn(
  before: GameView,
  after: GameView,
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
  let t = 0;
  let lastStart = 0;
  const schedule = (id: CardId, delay: number) => {
    delays.set(id, delay);
    lastStart = Math.max(lastStart, delay);
  };

  const played = after.discardPile.filter(
    (c) => places.get(c.id)?.zone !== "discard",
  );
  played.forEach((c, i) => {
    schedule(c.id, i * PLAY_STEP_MS);
  });
  if (played.length > 0) {
    t = (played.length - 1) * PLAY_STEP_MS + DRAW_PAUSE_MS;
  }

  // A reshuffle gives the cards new ids: they rise from the discard pile to the draw pile.
  const reshuffled = after.drawPile.filter((c) => !places.has(c.id));
  reshuffled.forEach((c, i) => {
    schedule(c.id, t + i * RESHUFFLE_STEP_MS);
    initial.set(c.id, {
      position: [shape.discardX, 0.006 + i * 0.009, shape.pileZ],
      rotation: [-Math.PI / 2, Math.PI, 0],
      face: null,
    });
  });
  if (reshuffled.length > 0) {
    t += reshuffled.length * RESHUFFLE_STEP_MS + DRAW_PAUSE_MS;
  }

  // The card on top of the draw pile is drawn first; cards with new ids come last.
  const drawIndex = (id: CardId) => {
    const place = places.get(id);
    return place?.zone === "draw" ? place.index : -1;
  };
  const drawn = after.players
    .flatMap((p, player) =>
      p.hand.filter((c) => {
        const place = places.get(c.id);
        return !(place?.zone === "hand" && place.player === player);
      }),
    )
    .sort((a, b) => drawIndex(b.id) - drawIndex(a.id));
  drawn.forEach((c, i) => {
    schedule(c.id, t + i * DRAW_STEP_MS);
    if (!places.has(c.id)) {
      initial.set(c.id, stackPose(shape, after.drawPile.length + i, null));
    }
  });

  return { delays, initial, lastStart };
}
