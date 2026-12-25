import {
  ANIMALS,
  type Animal,
  type AnimalCard,
  type CardId,
  type GameView,
  MONEY_COUNTS,
  type MoneyView,
  type TradeView,
} from "@lutgarden/koehandel";
import {
  CARD_HEIGHT,
  type CardPose,
  HAND_TILT,
  handHeight,
  homeShape,
  jitter,
  stackPose,
  type Vec3,
} from "../layout";

/**
 * Where Koehandel's cards lie: your money in your hand, your animals on the mat in front of
 * you, everyone else's animals at their place, and the deck, the bank and whatever is being
 * sold or traded in the middle. All animals lie upright for you, whoever they belong to:
 * reading them matters more than which way their owner sits.
 */

/** A part of the table, from its back (far from you) to its front. */
export interface Box {
  left: number;
  right: number;
  back: number;
  front: number;
}

/** A pile on the table. */
export interface Spot {
  x: number;
  z: number;
  scale: number;
  /** Turned this much; straight when left out. */
  spin?: number;
}

/** Another player's place: a small fan of money, the name on top of it, and the animals. */
export interface Chair {
  hand: { x: number; z: number; width: number };
  tag: [x: number, z: number];
  animals: Box;
}

export interface KoehandelShape {
  matWidth: number;
  matDepth: number;
  matZ: number;
  myHandZ: number;
  deck: Spot;
  bank: Spot;
  /** Where animals are sold and traded. */
  middle: { x: number; z: number; width: number };
  /** How large the animal under the hammer lies. */
  hammerScale: number;
  /** The animals at stake in a trade, and the money offered for them. */
  potScale: number;
  offerScale: number;
  /** Your own animals, and how large they may get. */
  mine: Box;
  myScale: number;
  /** The same for the other players' animals and their money. */
  theirScale: number;
  moneyScale: number;
  hand: { width: number; step: number; scale: number };
  chairs: readonly Chair[];
}

const FLAT = -Math.PI / 2;
const STACK_BASE = 0.006;
/** Cards that partly cover each other lie this much higher each. */
const LAYER = 0.004;
/** How far the outer cards of your money are turned from each other at most. */
const HAND_SPREAD = 0.3;
/** Room under the middle of your money for the cards that lie lower in the hand. */
const HAND_LAYERS = 0.016;
/** The money and the name take this much of a chair's box; the animals get the rest. */
const HAND_DEPTH = 0.86;

function chair(box: Box): Chair {
  const x = (box.left + box.right) / 2;
  const width = box.right - box.left;
  return {
    hand: { x, z: box.back + 0.28, width: Math.min(1.15, width - 0.4) },
    tag: [x, box.back + 0.46],
    animals: { ...box, back: box.back + HAND_DEPTH },
  };
}

const mirrored = ({ left, right, back, front }: Box): Box => ({
  left: -right,
  right: -left,
  back,
  front,
});

/**
 * The same mat as at home, so starting this game doesn't change the table. The other games play
 * on a wider one, but here the notes and the overview take the room beside it.
 */
const WIDE_MAT = {
  matWidth: 6.9,
  matDepth: 5.3,
  matZ: -0.95,
  myHandZ: 2.6,
};

const WIDE_FAR: Box = { left: -3.2, right: -0.08, back: -3.48, front: -1.2 };

const WIDE_CHAIRS: readonly (readonly Chair[])[] = [
  [chair(WIDE_FAR), chair(mirrored(WIDE_FAR))],
  // One on each side of the table, one across.
  (() => {
    const side: Box = { left: -3.24, right: -1.72, back: -3.48, front: 0.6 };
    const across: Box = { left: -1.6, right: 1.6, back: -3.48, front: -1.2 };
    return [chair(side), chair(across), chair(mirrored(side))];
  })(),
  (() => {
    const side: Box = { left: -3.24, right: -1.44, back: -1.34, front: 0.68 };
    const far: Box = { left: -3.24, right: -0.08, back: -3.48, front: -1.38 };
    return [
      chair(side),
      chair(far),
      chair(mirrored(far)),
      chair(mirrored(side)),
    ];
  })(),
];

const NARROW_MAT = {
  // Longer than the other games' mat, towards the back: the near edge stays where it is.
  matWidth: 3.9,
  matDepth: 6.3,
  matZ: -1.8,
  myHandZ: 2.3,
};

const NARROW_CHAIRS: readonly (readonly Chair[])[] = [
  (() => {
    const box: Box = { left: -1.86, right: -0.05, back: -4.84, front: -1.35 };
    return [chair(box), chair(mirrored(box))];
  })(),
  (() => {
    const box: Box = { left: -1.88, right: -0.66, back: -4.84, front: -1.35 };
    const across: Box = { ...box, left: -0.61, right: 0.61 };
    return [chair(box), chair(across), chair(mirrored(box))];
  })(),
  // Two by two, still in turn order round the table.
  (() => {
    const near: Box = { left: -1.86, right: -0.04, back: -3.07, front: -1.33 };
    const far: Box = { left: -1.86, right: -0.04, back: -4.84, front: -3.1 };
    return [
      chair(near),
      chair(far),
      chair(mirrored(far)),
      chair(mirrored(near)),
    ];
  })(),
];

/** Where everything goes for this many other players. */
export function koehandelShape(
  narrow: boolean,
  others: number,
): KoehandelShape {
  const pick = (chairs: readonly (readonly Chair[])[]) =>
    chairs[others - 2] ?? chairs.at(-1) ?? [];
  if (narrow) {
    return {
      ...NARROW_MAT,
      deck: { x: -1.5, z: -0.82, scale: 0.62 },
      bank: { x: -1.5, z: 0, scale: 0.44 },
      middle: { x: 0.38, z: -0.5, width: 2.8 },
      hammerScale: 1.04,
      potScale: 0.74,
      offerScale: 0.52,
      mine: { left: -1.86, right: 1.86, back: 0.38, front: 1.28 },
      myScale: 0.6,
      theirScale: 0.58,
      moneyScale: 0.36,
      hand: { width: 2.6, step: 0.48, scale: 0.8 },
      chairs: pick(NARROW_CHAIRS),
    };
  }
  // Four others leave less room in the middle, so those on the sides get a wider place.
  const full = others >= 4;
  const left = full ? -0.98 : -1.2;
  return {
    ...WIDE_MAT,
    deck: { x: left, z: -0.62, scale: 0.78 },
    bank: { x: left, z: 0.33, scale: 0.5 },
    middle: { x: 0.46, z: -0.27, width: full ? 1.8 : 2.3 },
    hammerScale: 1.22,
    potScale: 0.84,
    offerScale: 0.6,
    mine: { left: -3.2, right: 3.2, back: 0.7, front: 1.58 },
    myScale: 0.6,
    theirScale: 0.62,
    moneyScale: 0.42,
    hand: { width: 5, step: 0.62, scale: 0.95 },
    chairs: pick(WIDE_CHAIRS),
  };
}

/** Every other player with their chair, in turn order starting left of you. */
export function chairsOf(
  view: GameView,
  shape: KoehandelShape,
): [player: number, chair: Chair][] {
  const count = view.players.length;
  return shape.chairs
    .slice(0, count - 1)
    .map((place, k) => [(view.me + k + 1) % count, place]);
}

/** One kind of animal of one player: the copies overlap, a complete quartet is a pile. */
interface Group {
  animal: Animal;
  cards: AnimalCard[];
}

/** How far a copy sticks out from under the next one, in card widths. */
const COPY_STEP = 0.24;
/** The same in a complete quartet, squared up. */
const PILE_STEP = 0.035;
/** Between two kinds, in card widths; and between two rows. */
const GROUP_GAP = 0.12;
const ROW_GAP = 0.07;
/** When the kinds have to overlap, at least this part of a card stays visible. */
const LEAST_SHOWN = 0.55;
/** Smaller than this, the kinds overlap instead. */
const COMFORTABLE_SCALE = 0.42;
const SMALLEST_SCALE = 0.24;
const SCALE_STEP = 0.01;

const copyStep = (group: Group) =>
  group.cards.length === 4 ? PILE_STEP : COPY_STEP;
/** From the left of a group to the left of its front card, in card widths. */
const copiesWidth = (group: Group) =>
  (group.cards.length - 1) * copyStep(group);

/** The kinds from the cheapest to the dearest; complete quartets come last. */
export function groupsOf(cards: readonly AnimalCard[]): Group[] {
  const groups = ANIMALS.flatMap((animal) => {
    const same = cards.filter((c) => c.animal === animal);
    return same.length > 0 ? [{ animal, cards: same }] : [];
  });
  return [
    ...groups.filter((g) => g.cards.length < 4),
    ...groups.filter((g) => g.cards.length === 4),
  ];
}

/** Fills rows of at most `width` (in card widths), with `shown` between two front cards. */
function rowsWithin(
  groups: readonly Group[],
  width: number,
  shown: number,
): Group[][] | null {
  const rows: Group[][] = [];
  let row: Group[] = [];
  let used = 0;
  for (const group of groups) {
    const needed = copiesWidth(group) + 1;
    if (needed > width + 1e-9) return null;
    if (row.length > 0 && used + needed > width + 1e-9) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(group);
    used += copiesWidth(group) + shown;
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

const depthOf = (rows: number) => rows * CARD_HEIGHT + (rows - 1) * ROW_GAP;

/** The rows at the largest scale that fits the box, or null when even the smallest doesn't. */
function fitRows(
  groups: readonly Group[],
  width: number,
  depth: number,
  shown: number,
  from: number,
  downTo: number,
): { scale: number; rows: Group[][] } | null {
  for (let scale = from; scale >= downTo - 1e-9; scale -= SCALE_STEP) {
    const rows = rowsWithin(groups, width / scale, shown);
    if (!rows || depthOf(rows.length) * scale > depth + 1e-9) continue;
    // The same number of rows, but all about as long.
    let even = rows;
    for (let w = width / scale; w > 0; w -= 0.1) {
      const shorter = rowsWithin(groups, w, shown);
      if (!shorter || shorter.length > rows.length) break;
      even = shorter;
    }
    return { scale, rows: even };
  }
  return null;
}

/**
 * Lays a player's animals in their box, as large as fits: side by side when there is room,
 * and otherwise each kind partly over the one on its left, so every top-left corner (the
 * value) stays visible. The rows start at the back of the box, or lie in the middle of it.
 */
export function animalPoses(
  cards: readonly AnimalCard[],
  box: Box,
  largest: number,
  align: "back" | "middle" = "back",
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  const groups = groupsOf(cards);
  if (groups.length === 0) return poses;
  const width = box.right - box.left;
  const depth = box.front - box.back;
  const apart = 1 + GROUP_GAP;
  const fit =
    fitRows(groups, width, depth, apart, largest, COMFORTABLE_SCALE) ??
    fitRows(groups, width, depth, LEAST_SHOWN, largest, SMALLEST_SCALE);
  if (!fit) return poses;

  const { scale, rows } = fit;
  const spare = align === "back" ? 0 : depth - depthOf(rows.length) * scale;
  let height = STACK_BASE;
  rows.forEach((row, r) => {
    const copies = row.reduce((sum, g) => sum + copiesWidth(g), 0);
    const shown =
      row.length > 1
        ? Math.min(apart, (width / scale - copies - 1) / (row.length - 1))
        : 0;
    const total = copies + shown * (row.length - 1) + 1;
    let left = (box.left + box.right) / 2 - (total * scale) / 2;
    const z =
      box.back +
      spare / 2 +
      (CARD_HEIGHT / 2 + r * (CARD_HEIGHT + ROW_GAP)) * scale;
    for (const group of row) {
      const step = copyStep(group);
      const pile = group.cards.length === 4;
      group.cards.forEach((card, i) => {
        poses.set(card.id, {
          position: [
            left + (0.5 + i * step) * scale,
            height,
            // A pile also shows a little of every card at the back.
            z + (pile ? (i - 1.5) * PILE_STEP * scale : 0),
          ],
          rotation: [FLAT, 0, jitter(card.id) * 0.012],
          face: { animal: card.animal },
          kind: "animal",
          scale,
        });
        height += LAYER;
      });
      left += (copiesWidth(group) + shown) * scale;
    }
  });
  return poses;
}

/** Each card of the deck, from the bottom up. */
export function deckPose(spot: Spot, index: number): CardPose {
  return {
    position: [spot.x, STACK_BASE + index * 0.009 * spot.scale, spot.z],
    rotation: [FLAT, Math.PI, jitter(`deck${index}`) * 0.05],
    face: null,
    kind: "animal",
    scale: spot.scale,
  };
}

/**
 * On the home screen the money lies behind the deck, out of the way of the fan; or next to the
 * deck, while that waits at the back of the table for you to look at this game.
 */
const HOME_BANK: Spot = { x: -0.1, z: -1.35, scale: 0.7, spin: 0.3 };
const WAITING_BANK: Spot = { x: -2.35, z: 0.1, scale: 0.7, spin: -0.12 };

/** Each card of the bank, from the bottom up. */
export function bankPose(
  { x, z, scale, spin = 0 }: Spot,
  index: number,
): CardPose {
  return {
    position: [x, STACK_BASE + index * 0.012 * scale, z],
    rotation: [FLAT, Math.PI, spin + jitter(`bank${index}`) * 0.08],
    face: null,
    kind: "money",
    scale,
  };
}

const ALL_CARDS = Object.values(MONEY_COUNTS).reduce((a, b) => a + b, 0);

/** The money nobody has yet: everything that isn't in a hand or on the table. */
export function bankSize(view: GameView): number {
  const out = view.players.reduce((sum, p) => sum + p.money.length, 0);
  return ALL_CARDS - out - (view.trade?.offer.length ?? 0);
}

/** The bank's own cards on the table: they have no id in the view. */
export const bankId = (index: number): CardId => `bank-${index}`;

/** Your money from the smallest to the largest card. */
export function moneyOrder(view: GameView): MoneyView[] {
  return [...(view.players[view.me]?.money ?? [])].sort(
    (a, b) => (a.value ?? 0) - (b.value ?? 0) || a.id.localeCompare(b.id),
  );
}

/** Two cards of the same value may lie closer: which of them you pick makes no difference. */
const SAME_VALUE = 0.6;

/** Your money, fanned out in your hand like the cards of the other games. */
function handPoses(
  view: GameView,
  shape: KoehandelShape,
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  const cards = moneyOrder(view);
  const { width, step, scale } = shape.hand;
  const at: number[] = [];
  cards.forEach((card, i) => {
    const before = cards[i - 1];
    at.push(
      before
        ? (at[i - 1] ?? 0) + (before.value === card.value ? SAME_VALUE : 1)
        : 0,
    );
  });
  const units = at.at(-1) ?? 0;
  const spread = Math.min(HAND_SPREAD, units * 0.045);
  const unit = units > 0 ? Math.min(step, width / units) : 0;
  cards.forEach((card, i) => {
    const offset = (at[i] ?? 0) - units / 2;
    // Each card lies on the one on its left, as in a real hand.
    const layer = i - (cards.length - 1) / 2;
    poses.set(card.id, {
      position: [
        offset * unit,
        (handHeight(spread / 2) + HAND_LAYERS) * scale +
          layer * Math.min(0.004, 0.06 / cards.length),
        shape.myHandZ + layer * Math.min(0.012, 0.17 / cards.length),
      ],
      rotation: [
        FLAT + HAND_TILT,
        0,
        -(units > 0 ? offset / units : 0) * spread,
      ],
      face: card.value === null ? null : { money: card.value },
      kind: "money",
      scale,
    });
  });
  return poses;
}

/** Another player's money: a small fan of backs, open once the game is over. */
function theirMoney(
  cards: readonly MoneyView[],
  { hand }: Chair,
  scale: number,
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  const room = hand.width - scale;
  const step =
    cards.length > 1 ? Math.min(0.24 * scale, room / (cards.length - 1)) : 0;
  cards.forEach((card, i) => {
    const offset = i - (cards.length - 1) / 2;
    const spin = -offset * Math.min(0.05, 0.4 / cards.length);
    const known = card.value !== null;
    poses.set(card.id, {
      position: [
        hand.x + offset * step,
        // A thick hand doesn't become a high pile.
        STACK_BASE + i * Math.min(LAYER, 0.04 / cards.length),
        hand.z + (offset * step) ** 2 * 0.12,
      ],
      rotation: known ? [FLAT, 0, spin] : [FLAT, Math.PI, -spin],
      face: card.value === null ? null : { money: card.value },
      kind: "money",
      scale,
    });
  });
  return poses;
}

/** A hidden offer in the middle: the challenger's cards, or the answer beside them. */
export function offerPose(
  shape: KoehandelShape,
  index: number,
  count: number,
  side = 0,
): CardPose {
  const { middle, offerScale: scale, potScale } = shape;
  const width = side === 0 ? 1.3 : 0.85;
  const step =
    count > 1 ? Math.min(0.4 * scale, (width * scale) / (count - 1)) : 0;
  const offset = index - (count - 1) / 2;
  const front = middle.z + (CARD_HEIGHT * shape.hammerScale) / 2;
  return {
    position: [
      middle.x + side * middle.width * 0.27 + offset * step,
      // On top of the animals at stake.
      STACK_BASE + (8 + index) * LAYER,
      Math.max(
        middle.z + (CARD_HEIGHT * potScale) / 4,
        front - (CARD_HEIGHT * scale) / 2,
      ),
    ],
    rotation: [FLAT, Math.PI, offset * Math.min(0.06, 0.4 / count)],
    face: null,
    kind: "money",
    scale,
  };
}

/** The animals a trade is about, from the challenger and from the other player. */
export function stakesOf(view: GameView, trade: TradeView): AnimalCard[][] {
  return [trade.from, trade.to].map((player) =>
    (view.players[player]?.animals ?? [])
      .filter((c) => c.animal === trade.animal)
      .slice(-trade.stake),
  );
}

/** The animals at stake lie in the middle, each on the side its owner sits. */
function potPoses(
  view: GameView,
  trade: TradeView,
  shape: KoehandelShape,
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  const { middle, potScale: scale } = shape;
  const seat = (player: number) => {
    const at = chairsOf(view, shape).find(([p]) => p === player);
    return at ? at[1].hand.x : null;
  };
  const from = seat(trade.from);
  const to = seat(trade.to);
  // You sit in the middle: you get the side the other one doesn't sit on.
  const fromLeft =
    from === null ? (to ?? 0) > 0 : to === null ? from <= 0 : from < to;
  const back = middle.z - (CARD_HEIGHT * shape.hammerScale) / 2;
  stakesOf(view, trade).forEach((cards, k) => {
    const side = (k === 0) === fromLeft ? -1 : 1;
    cards.forEach((card, i) => {
      const offset = i - (cards.length - 1) / 2;
      poses.set(card.id, {
        position: [
          middle.x + side * middle.width * 0.25 + offset * COPY_STEP * scale,
          STACK_BASE + i * LAYER,
          back + (CARD_HEIGHT * scale) / 2,
        ],
        rotation: [FLAT, 0, -side * 0.05],
        face: { animal: card.animal },
        kind: "animal",
        scale,
      });
    });
  });
  return poses;
}

/** Between two animals under the hammer, and how large they can be next to each other. */
const PAIR_GAP = 0.12;
const pairScale = (width: number, largest: number) =>
  Math.min(largest, (width - PAIR_GAP) / 2);

/** The animals under the hammer: one, or two next to each other in a quick game. */
function hammerPoses(
  cards: readonly AnimalCard[],
  { middle, hammerScale }: KoehandelShape,
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  const scale =
    cards.length > 1 ? pairScale(middle.width, hammerScale) : hammerScale;
  cards.forEach((card, i) => {
    const offset = i - (cards.length - 1) / 2;
    poses.set(card.id, {
      position: [
        middle.x + offset * (scale + PAIR_GAP),
        STACK_BASE + i * LAYER,
        middle.z,
      ],
      rotation: [FLAT, 0, jitter(card.id) * 0.03],
      face: { animal: card.animal },
      kind: "animal",
      scale,
    });
  });
  return poses;
}

/** Where every card lies: everything in the view, and the bank next to it. */
export function koehandelLayout(
  view: GameView,
  shape: KoehandelShape,
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  const add = (more: ReadonlyMap<CardId, CardPose>) => {
    for (const [id, pose] of more) poses.set(id, pose);
  };

  view.deck.forEach((id, i) => {
    poses.set(id, deckPose(shape.deck, i));
  });
  for (let i = 0; i < bankSize(view); i++) {
    poses.set(bankId(i), bankPose(shape.bank, i));
  }
  if (view.auction) add(hammerPoses(view.auction.cards, shape));

  const pot = view.trade ? potPoses(view, view.trade, shape) : new Map();
  const atHome = (player: number) =>
    (view.players[player]?.animals ?? []).filter((c) => !pot.has(c.id));
  add(pot);
  view.trade?.offer.forEach((card, i, offer) => {
    poses.set(card.id, {
      ...offerPose(shape, i, offer.length),
      face: card.value === null ? null : { money: card.value },
    });
  });

  add(animalPoses(atHome(view.me), shape.mine, shape.myScale, "middle"));
  add(handPoses(view, shape));
  for (const [player, place] of chairsOf(view, shape)) {
    add(animalPoses(atHome(player), place.animals, shape.theirScale));
    add(theirMoney(view.players[player]?.money ?? [], place, shape.moneyScale));
  }
  return poses;
}

/** Every animal card, bottom of the deck first: the ones that were already sold on top. */
export function animalStack(view: GameView): CardId[] {
  return [
    ...view.deck,
    ...(view.auction?.cards ?? []).map((c) => c.id),
    ...view.players.flatMap((p) => p.animals.map((c) => c.id)),
  ];
}

/** Every money card that isn't in the bank. */
export function moneyOut(view: GameView): CardId[] {
  return [
    ...(view.trade?.offer ?? []).map((c) => c.id),
    ...view.players.flatMap((p) => p.money.map((c) => c.id)),
  ];
}

/**
 * All cards put together: the animals in one deck and all the money in the bank. On the home
 * screen the deck lies where the other games have theirs (`home`, or `waiting` while you look
 * at another game); `game` puts it where it lies during the game.
 */
export function stackedLayout(
  view: GameView,
  shape: KoehandelShape,
  place: "home" | "waiting" | "game",
  narrow: boolean,
): Map<CardId, CardPose> {
  const poses = new Map<CardId, CardPose>();
  const faces = new Map<CardId, Animal>();
  for (const card of [
    ...(view.auction?.cards ?? []),
    ...view.players.flatMap((p) => p.animals),
  ]) {
    faces.set(card.id, card.animal);
  }
  animalStack(view).forEach((id, i) => {
    const animal = faces.get(id);
    const pose: CardPose =
      place === "game"
        ? deckPose(shape.deck, i)
        : { ...stackPose(homeShape(narrow), i, null), kind: "animal" };
    poses.set(id, { ...pose, face: animal ? { animal } : null });
  });
  const values = new Map(
    [...view.players.flatMap((p) => p.money), ...(view.trade?.offer ?? [])].map(
      (c) => [c.id, c.value],
    ),
  );
  const bank = bankSize(view);
  const spot = { home: HOME_BANK, waiting: WAITING_BANK, game: shape.bank }[
    place
  ];
  for (let i = 0; i < bank; i++) poses.set(bankId(i), bankPose(spot, i));
  moneyOut(view).forEach((id, i) => {
    const value = values.get(id) ?? null;
    poses.set(id, {
      ...bankPose(spot, bank + i),
      face: value === null ? null : { money: value },
    });
  });
  return poses;
}

/** The dashed outlines on the mat: the deck, the bank and the place of the hammer. */
export function matSpots(
  { deck, bank, middle, hammerScale }: KoehandelShape,
  quick: boolean,
): { x: number; z: number; width: number; depth: number }[] {
  const outline = ({ x, z, scale }: Spot, room = 1.1) => ({
    x,
    z,
    width: scale * room,
    depth: scale * CARD_HEIGHT * (room - 0.02),
  });
  const { x, z } = middle;
  const pair = pairScale(middle.width, hammerScale);
  const hammer = quick
    ? [-1, 1].map((side) =>
        outline(
          { x: x + (side * (pair + PAIR_GAP)) / 2, z, scale: pair },
          1.06,
        ),
      )
    : [outline({ x, z, scale: hammerScale }, 1.07)];
  return [outline(deck), outline(bank), ...hammer];
}

/** The corners of everything that has to be on the screen, for the camera to frame. */
export function framePoints(shape: KoehandelShape): Vec3[] {
  const flat = [shape.mine, ...shape.chairs.map((c) => c.animals)];
  const points = flat.flatMap(({ left, right, back, front }): Vec3[] => [
    [left, 0, back],
    [right, 0, back],
    [left, 0, front],
    [right, 0, front],
  ]);
  for (const { hand } of shape.chairs) {
    const top = hand.z - (CARD_HEIGHT / 2 + 0.1) * shape.moneyScale;
    points.push([hand.x - hand.width / 2, 0, top]);
    points.push([hand.x + hand.width / 2, 0, top]);
  }
  // Your hand at its widest. The outer cards are turned the most, so their corners stick out.
  const { width, scale } = shape.hand;
  const x = width / 2 + 0.6 * scale;
  const up = 0.78 * scale;
  for (const [side, edge] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ] as const) {
    points.push([
      side * x,
      (handHeight(HAND_SPREAD / 2) + HAND_LAYERS) * scale -
        edge * up * Math.sin(HAND_TILT),
      shape.myHandZ + edge * up * Math.cos(HAND_TILT) + side * 0.09,
    ]);
  }
  return points;
}
