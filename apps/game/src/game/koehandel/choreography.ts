import type { CardId, GameEvent, GameView } from "@lutgarden/koehandel";
import { type Choreography, FLIGHT_MS, type Waypoint } from "../choreography";
import type { CardPose } from "../layout";
import {
  bankPose,
  bankSize,
  type KoehandelShape,
  moneyOut,
  offerPose,
  stackedLayout,
  stakesOf,
} from "./layout";

/**
 * How Koehandel's cards move from one moment to the next. Animals keep their id for the whole
 * game, but another player's money only has ids for places in a hand ("p1-3"), so a card that
 * changes hands gets another id. On the table it is still the same card: `actors` says which
 * card on the table plays which id of the view, so your ten flies to its new owner and turns
 * over instead of vanishing here and appearing there.
 */
export type Actors = ReadonlyMap<CardId, string>;

export interface KoehandelMoves extends Choreography {
  /** The card on the table for every money card of the view; an id not in here is its own. */
  actors: Actors;
}

const DEAL_START_MS = 180;
const DEAL_STEP_MS = 90;
/** Dealing never takes much longer than this, also when a game is far along. */
const DEAL_MAX_MS = 2600;
const GATHER_STEP_MS = 9;

const MONEY_STEP_MS = 80;
/** Between the money that changes hands and the animals that follow it. */
const ANIMALS_AFTER_MS = 320;
/** The animal has turned over before the bank pays out for a donkey. */
const DONKEY_PAUSE_MS = 700;
const DONKEY_STEP_MS = 110;
/** The animals at stake are in the middle before the money is laid on them. */
const OFFER_PAUSE_MS = 260;
/** A counteroffer lies next to the offer for a moment before they change hands. */
const COUNTER_FLIGHT_MS = 480;
const COUNTER_PAUSE_MS = 420;

/** When nothing moves, everything is in place right away (see `duration`). */
const NOTHING_MOVES = -FLIGHT_MS;

/** A place money can be: with a player, in the bank, or in the middle as a hidden offer. */
type Place = number | "bank" | "offer";

/** Money cards that change places together. */
interface Flow {
  from: Place;
  to: Place;
  /** How many; null when the event doesn't say: everything the payer lost. */
  count: number | null;
  /** A counteroffer: it lies in the middle first. */
  counter?: true;
}

/** Where the money went in this event, in order. */
export function flowsOf(event: GameEvent, players: number): Flow[] {
  switch (event.type) {
    case "auction": {
      const donkeys = event.animals.filter((a) => a === "donkey").length;
      return Array.from({ length: donkeys * players }, (_, i) => ({
        from: "bank",
        // Starting with the player after the auctioneer, as cards are dealt.
        to: (event.player + 1 + i) % players,
        count: 1,
      }));
    }
    case "sold":
      return [{ from: event.buyer, to: event.seller, count: null }];
    case "offer":
      return [{ from: event.from, to: "offer", count: event.cards }];
    case "accepted":
      return [{ from: "offer", to: event.to, count: event.cards }];
    case "traded":
      return [
        { from: "offer", to: event.to, count: event.offerCards },
        {
          from: event.to,
          to: event.from,
          count: event.counterCards,
          counter: true,
        },
      ];
    default:
      return [];
  }
}

/** One money card on its way through the events of a turn. */
interface Slip {
  actor: string;
  /** Its id before this turn; null when it came out of the bank. */
  id: CardId | null;
  delay?: number;
  path?: Waypoint[];
}

function moneyOf(view: GameView, place: Place): readonly CardId[] {
  if (place === "bank") return [];
  const cards =
    place === "offer" ? view.trade?.offer : view.players[place]?.money;
  return (cards ?? []).map((c) => c.id);
}

/**
 * One step of the game. The money goes first, card by card; then the animals go to their new
 * owner. The events of the game say who paid whom, because the ids alone can't: when you trade
 * three cards for three, the other hand looks the same as before.
 */
export function turn(
  before: GameView,
  after: GameView,
  shape: KoehandelShape,
  known: Actors = new Map(),
): KoehandelMoves {
  const delays = new Map<CardId, number>();
  const initial = new Map<CardId, CardPose>();
  const paths = new Map<CardId, readonly Waypoint[]>();
  const actors = new Map<CardId, string>();
  let lastStart = NOTHING_MOVES;
  const schedule = (id: CardId, delay: number) => {
    delays.set(id, delay);
    lastStart = Math.max(lastStart, delay);
  };

  const seen = before.log.at(-1)?.seq ?? 0;
  const events = after.log.filter((e) => e.seq > seen).map((e) => e.event);
  const { me } = after;

  // Every money card on the table, by the place it lies.
  const slips = new Map<Place, Slip[]>();
  for (const place of [...before.players.keys(), "offer"] as Place[]) {
    slips.set(
      place,
      moneyOf(before, place).map((id) => ({ actor: known.get(id) ?? id, id })),
    );
  }
  let fresh = 0;
  const fromBank = (): Slip => {
    fresh++;
    return { actor: `turn${after.turn}-${fresh}`, id: null };
  };
  const mine = new Set(moneyOf(after, me));
  const offered = new Set(moneyOf(after, "offer"));

  const take = ({ from, to, count }: Flow): Slip[] => {
    if (from === "bank") return Array.from({ length: count ?? 0 }, fromBank);
    const there = slips.get(from) ?? [];
    let gone: Slip[];
    if (from === me) {
      // Your own cards you can tell apart: the ones that left your hand.
      gone = there.filter(({ id }) =>
        id === null ? false : to === "offer" ? offered.has(id) : !mine.has(id),
      );
      if (count !== null) gone = gone.slice(0, count);
    } else {
      const left = moneyOf(after, from).length;
      const size = count ?? Math.max(0, there.length - left);
      gone = size > 0 ? there.slice(-size) : [];
    }
    slips.set(
      from,
      there.filter((s) => !gone.includes(s)),
    );
    return gone;
  };

  let t = 0;
  for (const event of events) {
    if (event.type === "auction") {
      // The top of the deck turns over and slides under the hammer.
      after.auction?.cards.forEach((card, i) => {
        schedule(card.id, t + i * 160);
      });
      if (event.payout !== null) t += DONKEY_PAUSE_MS;
    }
    const flows = flowsOf(event, after.players.length);
    if (event.type === "offer") t += OFFER_PAUSE_MS;
    const moved = flows.map((flow) => ({ flow, cards: take(flow) }));
    const counter = moved.find((m) => m.flow.counter)?.cards ?? [];
    if (counter.length > 0) {
      counter.forEach((slip, i) => {
        slip.path = [
          {
            pose: offerPose(shape, i, counter.length, 1),
            at: t + i * MONEY_STEP_MS,
            ms: COUNTER_FLIGHT_MS,
          },
        ];
      });
      t +=
        (counter.length - 1) * MONEY_STEP_MS +
        COUNTER_FLIGHT_MS +
        COUNTER_PAUSE_MS;
    }
    const step = event.type === "auction" ? DONKEY_STEP_MS : MONEY_STEP_MS;
    let longest = 0;
    let k = 0;
    for (const { flow, cards } of moved) {
      // An offer and its answer change hands at the same time; other cards one by one.
      if (event.type === "traded") k = 0;
      for (const slip of cards) {
        slip.delay = t + k * step;
        k++;
      }
      longest = Math.max(longest, k);
      const there = slips.get(flow.to) ?? [];
      slips.set(flow.to, [...there, ...cards]);
    }
    if (longest > 0) t += (longest - 1) * step + ANIMALS_AFTER_MS;
  }

  // Which card on the table is which card of the view now.
  const settle = (id: CardId, slip: Slip) => {
    actors.set(id, slip.actor);
    if (slip.id === null) {
      initial.set(id, bankPose(shape.bank, bankSize(after)));
    }
    if (slip.path) paths.set(id, slip.path);
    if (slip.delay !== undefined) schedule(id, slip.delay);
  };
  for (const place of [...after.players.keys(), "offer"] as Place[]) {
    const own = place === me || (place === "offer" && after.trade?.from === me);
    const left = [...(slips.get(place) ?? [])];
    const unknown: CardId[] = [];
    for (const id of moneyOf(after, place)) {
      // Your own cards keep their id; the others go by their place in the hand.
      const at = own ? left.findIndex((s) => s.id === id) : -1;
      const [slip] = at >= 0 ? left.splice(at, 1) : [];
      if (slip) settle(id, slip);
      else unknown.push(id);
    }
    unknown.forEach((id, i) => {
      settle(id, left[i] ?? fromBank());
    });
  }

  // Animals that get another owner, and those that go into the middle to be traded.
  const ownerOf = (view: GameView) =>
    new Map(
      view.players.flatMap((p, i) => p.animals.map((c) => [c.id, i] as const)),
    );
  const owners = ownerOf(before);
  const stakes = (view: GameView) =>
    new Set(
      view.trade
        ? stakesOf(view, view.trade)
            .flat()
            .map((c) => c.id)
        : [],
    );
  const wereAtStake = stakes(before);
  const areAtStake = stakes(after);
  for (const [id, owner] of ownerOf(after)) {
    if (areAtStake.has(id)) {
      if (!wereAtStake.has(id)) schedule(id, 0);
    } else if (owners.get(id) !== owner || wereAtStake.has(id)) {
      // The winner of a trade also takes back their own animal once it is decided.
      schedule(id, t);
    }
  }

  return { delays, initial, paths, actors, lastStart };
}

/** Everything goes back: the animals onto the deck and the money to the bank. */
export function gather(
  view: GameView,
  known: Actors = new Map(),
): KoehandelMoves {
  const delays = new Map<CardId, number>();
  let lastStart = 0;
  const animals = [
    ...(view.auction?.cards ?? []),
    ...view.players.flatMap((p) => p.animals),
  ].map((c) => c.id);
  for (const ids of [animals, moneyOut(view)]) {
    ids.forEach((id, i) => {
      const delay = i * GATHER_STEP_MS;
      delays.set(id, delay);
      lastStart = Math.max(lastStart, delay);
    });
  }
  return {
    delays,
    initial: new Map(),
    paths: new Map(),
    actors: known,
    lastStart,
  };
}

/**
 * The cards in the order they are dealt: the money card by card round the table, starting
 * with the player whose turn it is; then the animals everyone already has, in a game that is
 * picked up again.
 */
export function dealOrder(view: GameView): CardId[] {
  const count = view.players.length;
  const inTurn = Array.from(
    { length: count },
    (_, k) => view.players[(view.turnPlayer + k) % count],
  );
  const order: CardId[] = [];
  const most = Math.max(...view.players.map((p) => p.money.length));
  for (let i = 0; i < most; i++) {
    for (const p of inTurn) {
      const card = p?.money[i];
      if (card) order.push(card.id);
    }
  }
  for (const card of view.trade?.offer ?? []) order.push(card.id);
  for (const p of inTurn) order.push(...(p?.animals ?? []).map((c) => c.id));
  for (const card of view.auction?.cards ?? []) order.push(card.id);
  return order;
}

/** Deals the money from the bank, and the animals that are already in play from the deck. */
export function deal(
  view: GameView,
  shape: KoehandelShape,
  narrow: boolean,
): KoehandelMoves {
  const order = dealOrder(view);
  const step = Math.min(DEAL_STEP_MS, DEAL_MAX_MS / Math.max(1, order.length));
  const delays = new Map(
    order.map((id, i) => [id, Math.round(DEAL_START_MS + i * step)]),
  );
  return {
    delays,
    initial: stackedLayout(view, shape, "game", narrow),
    paths: new Map(),
    actors: new Map(),
    lastStart: Math.max(0, ...delays.values()),
  };
}
