import {
  DONKEY_PAYOUTS,
  type GameEvent,
  type LogEntry,
} from "@lutgarden/koehandel";
import {
  animalsOf,
  nameOf,
  type Part,
  type People,
  sentence,
} from "./sentences";

/**
 * The moments that deserve more than a note: a trade you took part in, someone who can't pay,
 * and a donkey that brings everyone money. Each gets a paper card for a while.
 */
export interface Moment {
  /** The number of its log entry. */
  key: number;
  title: Part[];
  /** Who put down how much, for a trade. */
  amounts: { who: string; cards: number; amount: number }[];
  lines: Part[][];
}

function tradeMoment(
  key: number,
  event: Extract<GameEvent, { type: "accepted" | "traded" }>,
  people: People,
): Moment | null {
  const { from, to, animal, stake } = event;
  if (people.me !== from && people.me !== to) return null;
  const other = people.me === from ? to : from;
  const name = nameOf(people, other);
  const accepted = event.type === "accepted";
  const winner = accepted ? from : event.winner;
  const offer = (accepted ? event.amount : event.offer) ?? 0;
  const amounts = [
    {
      who: nameOf(people, from),
      cards: accepted ? event.cards : event.offerCards,
      amount: offer,
    },
  ];
  const lines: Part[][] = [];
  if (accepted) {
    lines.push(
      sentence(
        people.me === to
          ? `Je kreeg ${offer} van ${name}, zonder tegenbod.`
          : `${name} nam je geld aan, zonder tegenbod.`,
      ),
    );
  } else {
    const counter = event.counter ?? 0;
    amounts.push({
      who: nameOf(people, to),
      cards: event.counterCards,
      amount: counter,
    });
    const got = people.me === from ? counter : offer;
    const gave = people.me === from ? offer : counter;
    lines.push(
      sentence(`Je gaf ${gave} aan ${name} en kreeg er ${got} voor terug.`),
    );
    if (winner === null) {
      lines.push(
        sentence(
          people.me === from
            ? "Jij biedt nu opnieuw."
            : `${name} biedt nu opnieuw.`,
        ),
      );
    } else if (offer === counter) {
      lines.push(
        sentence(
          winner === people.me
            ? "Weer evenveel: dan win jij, want jij begon."
            : `Weer evenveel: dan wint ${name}, want ${name} begon.`,
        ),
      );
    }
  }
  const title =
    winner === null
      ? sentence("Gelijk geboden")
      : sentence(
          `${nameOf(people, winner)} krijgt `,
          animalsOf(people, winner === from ? to : from, animal, stake),
        );
  return { key, title, amounts, lines };
}

/** The moment in this log entry, or null when it is an ordinary one. */
export function momentOf(
  { seq, event }: LogEntry,
  people: People,
): Moment | null {
  switch (event.type) {
    case "accepted":
    case "traded":
      return tradeMoment(seq, event, people);
    case "exposed": {
      const mine = event.player === people.me;
      const who = nameOf(people, event.player);
      return {
        key: seq,
        title: sentence(
          mine ? "Je kan niet betalen" : `${who} kan niet betalen`,
        ),
        amounts: [],
        lines: [
          sentence(
            mine
              ? `Je bood ${event.amount}, maar je hebt maar ${event.total}. Iedereen kreeg je geld te zien.`
              : `${who} bood ${event.amount} en toont maar ${event.total}.`,
          ),
          ["De veiling begint opnieuw."],
        ],
      };
    }
    case "auction": {
      if (event.payout === null) return null;
      const donkeys = event.animals.filter((a) => a === "donkey").length;
      // The payouts only go up, so the last one says how many donkeys there were.
      const seen = DONKEY_PAYOUTS.findIndex(
        (_, i) =>
          DONKEY_PAYOUTS.slice(i + 1 - donkeys, i + 1).reduce<number>(
            (sum, v) => sum + v,
            0,
          ) === event.payout,
      );
      const next = DONKEY_PAYOUTS[seen + 1];
      return {
        key: seq,
        title: sentence({
          animal: "donkey",
          text: donkeys === 1 ? "Een ezel!" : "Twee ezels!",
        }),
        amounts: [],
        lines: [
          sentence(`Iedereen krijgt ${event.payout} van de bank.`),
          sentence(
            next === undefined
              ? "Dat was de laatste ezel."
              : `Bij de volgende ezel is dat ${next}.`,
          ),
        ],
      };
    }
    default:
      return null;
  }
}
