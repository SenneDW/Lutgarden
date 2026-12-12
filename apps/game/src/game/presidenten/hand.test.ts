import type {
  Card,
  CardView,
  GameView,
  Rank,
  TurnOptions,
} from "@lutgarden/presidenten";
import { describe, expect, it } from "vitest";
import { beforeExchange, fittingCards, refusalOf } from "./hand";

const c = (rank: Rank, suit: Card["suit"] = "hearts"): Card => ({ rank, suit });

/** My hand as card views with ids h0, h1, … in the order given. */
function hand(cards: Card[]): CardView[] {
  return cards.map((face, i) => ({ id: `h${i}`, face }));
}

function view(
  mine: Card[],
  options: TurnOptions,
  extra: Partial<GameView> = {},
): GameView {
  const player = (h: CardView[]) => ({
    name: "x",
    hand: h,
    score: 0,
    place: null,
    passed: false,
    finishedAt: null,
  });
  return {
    me: 0,
    players: [player(hand(mine)), player([]), player([])],
    trick: [],
    cleared: [],
    played: [],
    phase: "playing",
    current: 0,
    dealer: 2,
    leader: 0,
    round: 1,
    scoreTarget: 10,
    lastRound: null,
    lastMove: null,
    exchange: [],
    turn: 1,
    options,
    ...extra,
  };
}

describe("fittingCards", () => {
  it("lets every card start a lead", () => {
    const v = view([c(3), c(7), c(2)], { kind: "lead" });
    expect(fittingCards(v, [])).toEqual(new Set(["h0", "h1", "h2"]));
  });

  it("only offers cards of the same rank, or 2s, once one is chosen", () => {
    const v = view([c(7), c(7, "spades"), c(9), c(2)], { kind: "lead" });
    expect(fittingCards(v, ["h0"])).toEqual(new Set(["h1", "h3"]));
  });

  it("when following a pair, offers only cards that can make a high enough pair", () => {
    // To beat: a pair of 8s (power 5). A lone 9 can pair with the 2; the 5s are too low.
    const v = view([c(5), c(5, "spades"), c(9), c(2)], {
      kind: "follow",
      count: 2,
      power: 5,
    });
    expect(fittingCards(v, [])).toEqual(new Set(["h2", "h3"]));
  });

  it("offers nothing when it isn't your turn", () => {
    const v = view([c(5)], { kind: "wait" });
    expect(fittingCards(v, []).size).toBe(0);
  });
});

describe("refusalOf", () => {
  const follow = view([], { kind: "follow", count: 2, power: 5 });
  it("refuses cards of different ranks", () => {
    expect(refusalOf(follow, [c(9), c(10)])).toBe("not-a-play");
  });
  it("refuses the wrong number of cards", () => {
    expect(refusalOf(follow, [c(9)])).toBe("wrong-count");
  });
  it("refuses a play that is too low, and allows an equal one", () => {
    expect(refusalOf(follow, [c(7), c(7, "clubs")])).toBe("too-low");
    expect(refusalOf(follow, [c(8), c(2)])).toBeNull();
  });
});

describe("beforeExchange", () => {
  it("puts exchanged cards back in the hand they came from", () => {
    const given = { id: "g1", face: c(2) };
    const got = { id: "g2", face: c(3) };
    const v = view([c(9)], { kind: "lead" }, {});
    v.players[0]?.hand.push(got);
    v.players[2]?.hand.push({ id: "g1", face: null });
    v.exchange = [
      { from: 0, to: 2, cards: [given] },
      { from: 2, to: 0, cards: [got] },
    ];
    const before = beforeExchange(v);
    expect(before.players[0]?.hand.map((h) => h.id)).toEqual(["h0", "g1"]);
    // Your own card shows its face; the one you got lies face down with its giver.
    expect(before.players[0]?.hand[1]?.face).toEqual(c(2));
    expect(before.players[2]?.hand).toEqual([{ id: "g2", face: null }]);
  });
});
