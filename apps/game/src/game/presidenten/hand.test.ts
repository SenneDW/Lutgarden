import type {
  Card,
  CardView,
  GameView,
  Rank,
  Suit,
  TurnOptions,
} from "@lutgarden/presidenten";
import { describe, expect, it } from "vitest";
import { fittingCards, givenCards, refusalOf } from "./hand";

const c = (rank: Rank, suit: Suit = "hearts"): Card => ({ rank, suit });
const joker: Card = { joker: "red" };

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
    const v = view([c(3), c(7), c(2), joker], { kind: "lead" });
    expect(fittingCards(v, [])).toEqual(new Set(["h0", "h1", "h2", "h3"]));
  });

  it("offers a joker on anything, but never beside another card", () => {
    const v = view([c(5), c(2), joker], {
      kind: "follow",
      count: 2,
      power: 11,
    });
    expect(fittingCards(v, [])).toEqual(new Set(["h2"]));
    expect(fittingCards(v, ["h2"]).size).toBe(0);
    expect(fittingCards(v, ["h1"]).size).toBe(0);
  });

  it("offers every card to give away", () => {
    const v = view([c(5), c(2), joker], { kind: "give", count: 2, to: 1 });
    expect(fittingCards(v, ["h1"])).toEqual(new Set(["h0", "h2"]));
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

  it("offers a whole pair on a single card", () => {
    // To beat: a 7 (power 4).
    const v = view([c(5), c(5, "spades"), c(8), c(8, "spades")], {
      kind: "follow",
      count: 1,
      power: 4,
    });
    expect(fittingCards(v, ["h2"])).toEqual(new Set(["h3"]));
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
  it("refuses too few cards, and allows more", () => {
    expect(refusalOf(follow, [c(9)])).toBe("wrong-count");
    const three = [c(9), c(9, "clubs"), c(9, "spades")];
    expect(refusalOf(follow, three)).toBeNull();
  });
  it("says that more cards are too low when they aren't higher", () => {
    const three = [c(8), c(8, "clubs"), c(8, "spades")];
    expect(refusalOf(follow, three)).toBe("too-low");
  });
  it("refuses a play that isn't higher, and allows a joker", () => {
    expect(refusalOf(follow, [c(7), c(7, "clubs")])).toBe("too-low");
    expect(refusalOf(follow, [c(8), c(2)])).toBe("too-low");
    expect(refusalOf(follow, [c(9), c(2)])).toBeNull();
    expect(refusalOf(follow, [joker])).toBeNull();
  });
  it("refuses a joker with other cards, and 2s alone while you have others", () => {
    expect(refusalOf(follow, [joker, c(2)])).toBe("joker-alone");
    const lead = view([c(2), c(5)], { kind: "lead" });
    expect(refusalOf(lead, [c(2)])).toBe("twos-alone");
    expect(refusalOf(view([c(2)], { kind: "lead" }), [c(2)])).toBeNull();
  });
  it("wants exactly the cards that are to be given", () => {
    const give = view([], { kind: "give", count: 2, to: 1 });
    expect(refusalOf(give, [c(9)])).toBe("wrong-count");
    expect(refusalOf(give, [c(9), joker])).toBeNull();
  });
});

describe("givenCards", () => {
  const down = (id: string) => ({ id, face: null });
  const ids = (cards: CardView[] = []) => cards.map((h) => h.id);

  it("lays what you gave in the middle while others still choose", () => {
    const given = { id: "h1", face: c(4) };
    const v = view(
      [c(9), c(4)],
      { kind: "wait" },
      {
        phase: "exchange",
        exchange: [{ from: 0, to: 2, cards: [given] }],
      },
    );
    const { hands, middle } = givenCards(v, false);
    expect(ids(hands[0])).toEqual(["h0"]);
    expect(middle).toEqual([given]);
  });

  it("lays everyone's cards in the middle before they change hands", () => {
    // Your h1 is a king now; you gave a 4 from that place.
    const v = view([c(9), c(13)], { kind: "wait" });
    v.players[1]?.hand.push(down("a1"), down("a2"), down("a3"));
    v.exchange = [
      { from: 1, to: 0, cards: [{ id: "x1-0", face: c(13) }] },
      { from: 0, to: 1, cards: [{ id: "h1", face: c(4) }] },
    ];
    const { hands, middle } = givenCards(v, true);
    expect(ids(hands[0])).toEqual(["h0"]);
    // Which of the other's cards it was you don't know: any will do.
    expect(ids(hands[1])).toEqual(["a1", "a2"]);
    expect(middle).toEqual([down("a3"), { id: "h1", face: c(4) }]);
  });

  it("leaves the hands alone once the cards changed hands", () => {
    const v = view([c(9), c(13)], { kind: "lead" });
    v.exchange = [{ from: 0, to: 1, cards: [{ id: "h1", face: c(4) }] }];
    const { hands, middle } = givenCards(v, false);
    expect(ids(hands[0])).toEqual(["h0", "h1"]);
    expect(middle).toEqual([]);
  });
});
