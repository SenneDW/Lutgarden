import type { GameEvent } from "@lutgarden/koehandel";
import { describe, expect, it } from "vitest";
import { type Moment, momentOf } from "./moments";
import { plain } from "./sentences";

const people = { names: ["Senne", "Annie", "Lut"], me: 0 };
const [ME, ANNIE, LUT] = [0, 1, 2];

const moment = (event: GameEvent): Moment | null =>
  momentOf({ seq: 7, late: false, event }, people);
const title = (event: GameEvent) => plain(moment(event)?.title ?? []);
const lines = (event: GameEvent) => moment(event)?.lines.map(plain);

const traded = {
  type: "traded",
  from: ME,
  to: ANNIE,
  animal: "cow",
  stake: 1,
  offer: 60,
  counter: 50,
  offerCards: 2,
  counterCards: 3,
  winner: ME,
} as const satisfies GameEvent;

describe("momentOf a trade", () => {
  it("shows both amounts, what you got back and who won", () => {
    expect(title(traded)).toBe("Jij krijgt een koe van Annie");
    expect(moment(traded)?.amounts).toEqual([
      { who: "jij", cards: 2, amount: 60 },
      { who: "Annie", cards: 3, amount: 50 },
    ]);
    expect(lines(traded)).toEqual([
      "Je gaf 60 aan Annie en kreeg er 50 voor terug.",
    ]);
  });

  it("tells it from your side when you were challenged", () => {
    const event: GameEvent = { ...traded, from: ANNIE, to: ME, winner: ANNIE };
    expect(title(event)).toBe("Annie krijgt een koe van jou");
    expect(lines(event)).toEqual([
      "Je gaf 50 aan Annie en kreeg er 60 voor terug.",
    ]);
  });

  it("says what happens when the offers were equal", () => {
    const equal: GameEvent = { ...traded, counter: 60, winner: null };
    expect(title(equal)).toBe("Gelijk geboden");
    expect(lines(equal)?.at(-1)).toBe("Jij biedt nu opnieuw.");
    const again: GameEvent = { ...traded, counter: 60, winner: ME };
    expect(lines(again)?.at(-1)).toBe(
      "Weer evenveel: dan win jij, want jij begon.",
    );
  });

  it("shows what an accepted offer was worth", () => {
    const event: GameEvent = {
      type: "accepted",
      from: ANNIE,
      to: ME,
      animal: "dog",
      stake: 2,
      cards: 2,
      amount: 0,
    };
    expect(title(event)).toBe("Annie krijgt de 2 honden van jou");
    expect(lines(event)).toEqual(["Je kreeg 0 van Annie, zonder tegenbod."]);
  });

  it("is not for trades of others", () => {
    expect(moment({ ...traded, from: LUT, offer: null, counter: null })).toBe(
      null,
    );
  });
});

describe("momentOf an auction", () => {
  const auction = (animals: "donkey"[], payout: number): GameEvent => ({
    type: "auction",
    player: LUT,
    animals,
    payout,
  });

  it("celebrates a donkey, with what the next one brings", () => {
    expect(title(auction(["donkey"], 50))).toBe("Een ezel!");
    expect(lines(auction(["donkey"], 50))).toEqual([
      "Iedereen krijgt 50 van de bank.",
      "Bij de volgende ezel is dat 100.",
    ]);
    expect(lines(auction(["donkey"], 500))?.at(-1)).toBe(
      "Dat was de laatste ezel.",
    );
  });

  it("knows two donkeys at once in a quick game", () => {
    expect(title(auction(["donkey", "donkey"], 300))).toBe("Twee ezels!");
    expect(lines(auction(["donkey", "donkey"], 300))?.at(-1)).toBe(
      "Bij de volgende ezel is dat 500.",
    );
  });

  it("tells who couldn't pay", () => {
    const exposed = (player: number): GameEvent => ({
      type: "exposed",
      player,
      amount: 200,
      total: 90,
    });
    expect(title(exposed(LUT))).toBe("Lut kan niet betalen");
    expect(title(exposed(ME))).toBe("Je kan niet betalen");
  });

  it("leaves ordinary events to the notes", () => {
    expect(moment({ type: "pass", player: LUT })).toBe(null);
    expect(
      moment({ type: "auction", player: LUT, animals: ["cow"], payout: null }),
    ).toBe(null);
  });
});
