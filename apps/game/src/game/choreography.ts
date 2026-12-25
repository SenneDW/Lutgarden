import { type CardId, DEAL_ROUNDS } from "@lutgarden/engine";
import {
  type CardPose,
  discardPose,
  type HandSort,
  handOrder,
  potPose,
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
/** The card that takes others from the pot lies on them this long before they are put aside. */
export const TAKE_MS = 1000;
const TAKE_STEP_MS = 60;
/** What is left in the pot at the end of a round goes after a moment. */
const SWEEP_PAUSE_MS = 900;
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

/** In Wippen everyone, and the pot, gets two cards at a time. */
const POT_ROUND = 2;

/** How long a choreography takes until every card is in place. */
export function duration(moves: Choreography): number {
  return moves.lastStart + FLIGHT_MS;
}

/**
 * The hand cards in the order the dealer hands them out: 2, 3 and 2 at a time per player,
 * starting left of the dealer. A hand that is bigger than 7 gets the rest 3 at a time. Yours
 * comes in the order it lies in (`sort`), so it fills from left to right without gaps.
 *
 * In Wippen the open pot is dealt along with the hands: two cards at a time, just before the
 * dealer's own.
 */
export function dealOrder(view: TablePicture, sort?: HandSort): TableCard[] {
  const count = view.players.length;
  const queues = view.players.map((_, p) => handOrder(view, p, sort));
  const open = view.pot?.flatMap((s) => s.cards) ?? [];
  const order: TableCard[] = [];
  for (let round = 0; queues.some((q) => q.length > 0); round++) {
    const size = view.pot ? POT_ROUND : (DEAL_ROUNDS[round] ?? 3);
    for (let k = 1; k <= count; k++) {
      if (k === count) order.push(...open.splice(0, POT_ROUND));
      order.push(...(queues[(view.dealer + k) % count]?.splice(0, size) ?? []));
    }
  }
  // Going on with a game: more cards may lie open by now.
  return [...order, ...open];
}

/** The cards everyone won so far, in Wippen. */
const wonCards = (view: TablePicture): TableCard[] =>
  view.piles?.flatMap((p) => p.cards) ?? [];

/**
 * The whole deck in one face-down stack, bottom card first: the draw pile, then the start
 * card, then the hands, so the first card to be dealt lies on top.
 */
export function stackOrder(view: TablePicture, sort?: HandSort): TableCard[] {
  return [
    ...view.drawPile,
    ...wonCards(view),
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
  if (view.pot) {
    // Going on with a game, everyone gets their won cards back; then the stock moves aside.
    for (const card of [...wonCards(view)].reverse()) {
      delays.set(card.id, t);
      t += GATHER_STEP_MS;
    }
    for (const card of view.drawPile) delays.set(card.id, t);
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
  if (after.pot) return potTurn(before, after, shape);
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

/**
 * One turn of Wippen. A card that is laid down or built with goes to the pot, and the cards it is
 * put together with follow. A card that takes others first lies on them, face up, so everyone sees
 * what it takes; then all of them go to the pile of whoever played it. What is left at the end of a
 * round goes to whoever took last, and new hands are dealt from the stock two cards at a time.
 */
function potTurn(
  before: TablePicture,
  after: TablePicture,
  shape: TableShape,
): Choreography {
  const delays = new Map<CardId, number>();
  const paths = new Map<CardId, Waypoint[]>();
  let lastStart = 0;
  const schedule = (id: CardId, delay: number) => {
    delays.set(id, delay);
    lastStart = Math.max(lastStart, delay);
  };
  const idsIn = (cards: readonly TableCard[]) =>
    new Set(cards.map((c) => c.id));
  const oldPot = before.pot ?? [];
  const spots = oldPot.map((s) => s.spot);
  const wasInHand = idsIn(before.players.flatMap((p) => p.hand));
  const wasInPot = idsIn(oldPot.flatMap((s) => s.cards));
  const wasInStock = idsIn(before.drawPile);
  const wasWon = idsIn(wonCards(before));
  let t = 0;

  // Laid down or built with: the card from the hand first, then what it is put together with.
  for (const stack of after.pot ?? []) {
    const played = stack.cards.some((c) => wasInHand.has(c.id));
    if (!played) continue;
    for (const c of stack.cards) {
      schedule(c.id, wasInHand.has(c.id) ? 0 : PLAY_STEP_MS);
    }
    t = PLAY_STEP_MS;
  }

  const won = wonCards(after).filter((c) => !wasWon.has(c.id));
  const played = won.find((c) => wasInHand.has(c.id));
  if (played && shape.pot) {
    // The last card of a round can be laid down and go to whoever took last in one turn.
    const under = oldPot.find((s) => s.cards.some((c) => c.id === after.onto));
    let free = 0;
    while (spots.includes(free)) free++;
    const cards = [...(under?.cards ?? []), played];
    const stack = { spot: under?.spot ?? free, cards };
    const pose = potPose(shape.pot, spots, stack, cards.length - 1);
    // It lies a little lower than the card it takes, so both can be read.
    const [x, y, z] = pose.position;
    const down = under ? 0.42 * (pose.scale ?? 1) : 0;
    paths.set(played.id, [
      { pose: { ...pose, position: [x, y + 0.02, z + down] }, at: 0 },
    ]);
    t = TAKE_MS;
  }
  const at = won.findIndex((c) => c.id === played?.id);
  // Up to the card that was played it is a take; the rest was left over.
  const taken = after.onto ? won.slice(0, at + 1) : [];
  taken.forEach((c, i) => {
    schedule(c.id, t + i * TAKE_STEP_MS);
  });
  const swept = won.filter((c) => !taken.includes(c));
  if (swept.length > 0) {
    t = Math.max(t, lastStart) + SWEEP_PAUSE_MS;
    swept.forEach((c, i) => {
      schedule(c.id, t + i * TAKE_STEP_MS);
    });
  }

  // New hands: from the top of the stock, two at a time from the dealer's left.
  const dealt = dealOrder({ ...after, pot: [] }).filter((c) =>
    wasInStock.has(c.id),
  );
  if (dealt.length > 0) {
    t = Math.max(t, lastStart) + FLIGHT_MS;
    dealt.forEach((c, i) => {
      schedule(c.id, t + i * DEAL_STEP_MS);
    });
  }
  // Cards that were in the pot and still are may move a little when the pot gets a new grid.
  for (const id of wasInPot) if (!delays.has(id)) delays.set(id, 0);
  return { delays, initial: new Map(), paths, lastStart };
}
