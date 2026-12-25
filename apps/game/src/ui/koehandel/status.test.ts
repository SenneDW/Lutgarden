import {
  applyAction,
  createGame,
  type GameState,
  type GameView,
  viewFor,
} from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { plain } from "./sentences";
import { type Choice, peopleOf, statusOf } from "./status";
import { verdictOf } from "./verdict";

const game = createGame({ seed: 5, playerNames: ["Jij", "Annie", "Lut"] });
const people = { names: ["Jij", "Annie", "Lut"], me: 0 };
const base = viewFor(game, 0);

const texts = (view: GameView, choice?: Choice) => {
  const { headline, detail, waiting } = statusOf(view, people, choice);
  return { headline: plain(headline), detail: plain(detail), waiting };
};
const view = (change: Partial<GameView>): GameView => ({ ...base, ...change });
const choice = (change: Partial<Choice>): Choice => ({
  cards: 0,
  total: 0,
  trade: null,
  browsing: false,
  ...change,
});

const auction: GameView["auction"] = {
  auctioneer: 1,
  cards: [{ id: "x", animal: "horse" }],
  high: { player: 1, amount: 120 },
  passed: [false, false, true],
  exposed: [],
  payment: null,
};

describe("statusOf your own step", () => {
  it("asks for a bid, with the highest and who passed", () => {
    const v = view({
      step: "bid",
      auction,
      options: { kind: "bid", min: 130, max: 4700 },
    });
    expect(texts(v)).toEqual({
      headline: "Wat bied je voor het paard?",
      detail: "Hoogste bod: 120 van Annie. Lut past.",
      waiting: false,
    });
  });

  it("says why there is no trade yet, or only trades", () => {
    const options: GameView["options"] = {
      kind: "choose",
      canAuction: true,
      trades: [],
    };
    expect(texts(view({ options })).headline).toBe("Jouw beurt: veil een dier");
    expect(
      texts(view({ options: { ...options, canAuction: false } })).detail,
    ).toBe("Alle dieren zijn geveild, dus nu wordt er alleen nog gehandeld.");
  });

  it("counts what you pay, and says there is no change", () => {
    const v = view({
      auction,
      options: { kind: "pay", amount: 120, to: 1 },
    });
    const detail = (cards: number, total: number) =>
      texts(v, choice({ cards, total })).detail;
    expect(texts(v).headline).toBe("Betaal 120 aan Annie voor het paard");
    expect(detail(2, 100)).toBe("Je legt 100: nog 20 te weinig.");
    expect(detail(2, 120)).toBe("Je legt precies 120.");
    expect(detail(1, 200)).toBe(
      "Je legt 200: 80 te veel, en er is geen wisselgeld.",
    );
  });

  it("tells what someone wants from you and with how many cards", () => {
    const v = view({
      options: { kind: "respond", from: 2, animal: "cow", stake: 2, cards: 1 },
    });
    expect(texts(v).headline).toBe("Lut legt 1 kaart voor de 2 koeien van jou");
    expect(texts(v, choice({ cards: 2, total: 60 })).detail).toBe(
      "Je legt 60. Wie het meest legt, wint.",
    );
  });

  it("warns that equal offers a second time go to the challenger", () => {
    const trade: GameView["trade"] = {
      from: 2,
      to: 0,
      animal: "cow",
      stake: 1,
      offer: [],
      attempt: 2,
    };
    const v = view({
      trade,
      options: { kind: "respond", from: 2, animal: "cow", stake: 1, cards: 1 },
    });
    expect(texts(v).detail).toContain("Leg je weer evenveel, dan wint Lut.");
  });
});

describe("statusOf someone else's step", () => {
  const wait = { options: { kind: "wait" }, current: 2 } as const;

  it("names who is busy, and with what", () => {
    expect(texts(view({ ...wait, step: "bid", auction })).headline).toBe(
      "Lut denkt na over het paard",
    );
    expect(texts(view({ ...wait, step: "decide", auction })).detail).toBe(
      "Verkopen voor 120 aan Annie, of zelf kopen?",
    );
  });

  it("shows the amount of an offer only to whoever made it", () => {
    const trade = (from: number, value: 10 | null): GameView["trade"] => ({
      from,
      to: 2,
      animal: "cat",
      stake: 1,
      offer: [{ id: "o", value }],
      attempt: 1,
    });
    expect(
      texts(view({ ...wait, step: "respond", trade: trade(0, 10) })).detail,
    ).toBe("Jij legt 1 kaart (10) voor een kat van Lut.");
    expect(
      texts(view({ ...wait, step: "respond", trade: trade(1, null) })).detail,
    ).toBe("Annie legt 1 kaart voor een kat van Lut.");
  });

  it("has something to say at every step of a whole game", () => {
    let state: GameState = game;
    for (let i = 0; i < 40; i++) {
      for (let player = 0; player < 3; player++) {
        const seen = viewFor(state, player);
        const { headline } = statusOf(seen, peopleOf(seen));
        expect(plain(headline).length).toBeGreaterThan(5);
        expect(plain(headline)).not.toContain("undefined");
      }
      const action =
        state.step === "choose"
          ? ({ type: "auction" } as const)
          : ({ type: "pass" } as const);
      const result = applyAction(state, state.current, action);
      if (!result.ok) break;
      state = result.state;
    }
  });
});

describe("verdictOf", () => {
  const scored = (...scores: number[]) =>
    view({
      phase: "match-over",
      players: base.players.map((p, i) => ({ ...p, score: scores[i] ?? 0 })),
    });

  it("names the winner, who you beat and who is left", () => {
    expect(verdictOf(scored(900, 200, 100), people, ["Annie"], [])).toEqual([
      "Jij wint met 900 punten.",
      "Je hebt Annie verslagen.",
      "Nog te verslaan: Janine, Lilianne en Lut.",
    ]);
  });

  it("knows a tie, and leaves the grandmothers out at a table", () => {
    expect(verdictOf(scored(500, 500, 0), people, [], null)).toEqual([
      "Gelijkspel: jij en Annie hebben elk 500 punten.",
    ]);
  });
});
