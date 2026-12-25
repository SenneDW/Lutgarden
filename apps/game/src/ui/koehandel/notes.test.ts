import type { GameEvent, LogEntry } from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { notesOf } from "./notes";
import { type People, plain } from "./sentences";

const people: People = { names: ["Senne", "Annie", "Lut"], me: 0 };
const [ME, ANNIE, LUT] = [0, 1, 2];

const log = (...events: GameEvent[]): LogEntry[] =>
  events.map((event, i) => ({ seq: i + 1, late: false, event }));

const read = (entries: LogEntry[]) =>
  notesOf(entries, people).map((note) => plain(note.parts));

const auction: GameEvent = {
  type: "auction",
  player: ANNIE,
  animals: ["cow"],
  payout: null,
};
const bid = (player: number, amount: number): GameEvent => ({
  type: "bid",
  player,
  amount,
});
const pass = (player: number): GameEvent => ({ type: "pass", player });
const sold: GameEvent = {
  type: "sold",
  seller: ANNIE,
  buyer: LUT,
  buyback: false,
  amount: 30,
  paid: 50,
  animals: ["cow"],
};

describe("notesOf an auction", () => {
  it("folds the bids of a running auction into one note, with the last calls", () => {
    expect(
      read(log(auction, bid(LUT, 10), bid(ME, 20), bid(LUT, 30), pass(ME))),
    ).toEqual([
      "Annie veilt een koe.",
      "Lut biedt 10, jij 20, Lut 30. Jij past.",
    ]);
  });

  it("starts the first calls with a capital and keeps the note's key", () => {
    const first = notesOf(log(auction, bid(ME, 10)), people).at(-1);
    const later = notesOf(log(auction, bid(ME, 10), bid(LUT, 20)), people).at(
      -1,
    );
    expect(plain(first?.parts ?? [])).toBe("Jij biedt 10.");
    expect(plain(later?.parts ?? [])).toBe("Jij biedt 10, Lut 20.");
    expect(later?.key).toBe(first?.key);
  });

  it("leaves one note once the animal is sold", () => {
    expect(read(log(auction, bid(LUT, 30), pass(ME), sold))).toEqual([
      "Lut koopt de koe van Annie voor 30 (betaald met 50).",
    ]);
  });

  it("tells when the auctioneer keeps the animal, for money or for free", () => {
    const buyback: GameEvent = {
      ...sold,
      seller: ME,
      buyer: ANNIE,
      buyback: true,
      paid: 30,
    };
    expect(read(log(auction, bid(ME, 30), buyback))).toEqual([
      "Annie houdt de koe zelf en betaalt 30 aan jou.",
    ]);
    const free: GameEvent = { type: "free", player: ME, animals: ["sheep"] };
    expect(read(log(auction, pass(LUT), free))).toEqual([
      "Niemand bood: jij krijgt het schaap gratis.",
    ]);
  });

  it("keeps the note about a donkey, because everyone got money", () => {
    const donkey: GameEvent = {
      type: "auction",
      player: ME,
      animals: ["donkey", "rooster"],
      payout: 50,
    };
    expect(read(log(donkey, bid(LUT, 10), sold))).toEqual([
      "Jij veilt een ezel en een haan. Iedereen krijgt 50.",
      "Lut koopt de koe van Annie voor 30 (betaald met 50).",
    ]);
  });

  it("forgets the bids when someone can't pay and the auction starts again", () => {
    const exposed: GameEvent = {
      type: "exposed",
      player: LUT,
      amount: 300,
      total: 90,
    };
    expect(read(log(auction, bid(LUT, 300), exposed, bid(ME, 10)))).toEqual([
      "Annie veilt een koe.",
      "Lut bood 300 en toont maar 90. De veiling begint opnieuw.",
      "Jij biedt 10.",
    ]);
  });

  it("reads a log that starts in the middle of an auction", () => {
    expect(read(log(bid(LUT, 10), pass(ME)))).toEqual([
      "Lut biedt 10. Jij past.",
    ]);
    expect(read(log(pass(ME), sold))).toHaveLength(1);
  });

  it("names two of the same animal together", () => {
    const pair: GameEvent = { ...auction, animals: ["pig", "pig"] };
    expect(read(log(pair))).toEqual(["Annie veilt 2 varkens."]);
  });
});

const offer = {
  type: "offer",
  from: ANNIE,
  to: ME,
  animal: "cow",
  stake: 1,
  cards: 2,
  amount: null,
} as const satisfies GameEvent;

describe("notesOf a trade", () => {
  it("shows an offer until its outcome is known", () => {
    expect(read(log(offer))).toEqual([
      "Annie legt 2 kaarten voor een koe van jou.",
    ]);
    const accepted: GameEvent = { ...offer, type: "accepted", amount: 60 };
    expect(read(log(offer, accepted))).toEqual([
      "Annie krijgt een koe van jou voor 2 kaarten (60).",
    ]);
  });

  it("gives the amounts only when you took part in the trade", () => {
    const traded: GameEvent = {
      type: "traded",
      from: ANNIE,
      to: ME,
      animal: "horse",
      stake: 2,
      offer: 50,
      counter: 60,
      offerCards: 1,
      counterCards: 2,
      winner: ME,
    };
    expect(read(log(offer, traded))).toEqual([
      "Annie legt 50, jij 60: jij krijgt de 2 paarden van Annie.",
    ]);
    const hidden: GameEvent = {
      ...traded,
      to: LUT,
      winner: ANNIE,
      offer: null,
      counter: null,
    };
    expect(read(log(offer, hidden))).toEqual([
      "Annie en Lut leggen allebei geld: Annie krijgt de 2 paarden van Lut.",
    ]);
  });

  it("says when both put down as much and the challenger tries again", () => {
    const equal: GameEvent = {
      type: "traded",
      from: ME,
      to: LUT,
      animal: "cat",
      stake: 1,
      offer: 10,
      counter: 10,
      offerCards: 1,
      counterCards: 1,
      winner: null,
    };
    expect(read(log(equal))).toEqual([
      "Jij en Lut leggen evenveel (10). Jij biedt opnieuw voor de kat.",
    ]);
  });

  it("speaks of nothing when someone without money makes an offer", () => {
    expect(read(log({ ...offer, cards: 0 }))).toEqual([
      "Annie biedt niets voor een koe van jou.",
    ]);
  });

  it("says when the hourglass ran out", () => {
    const [entry] = log(offer);
    expect(read(entry ? [{ ...entry, late: true }] : [])).toEqual([
      "Annie legt 2 kaarten voor een koe van jou. De zandloper was leeg.",
    ]);
  });
});
