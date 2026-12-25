import type { Animal, GameEvent, LogEntry } from "@lutgarden/koehandel";
import {
  animalsOf,
  capital,
  cardsWord,
  joinNames,
  nameOf,
  type Part,
  type People,
  passText,
  sentence,
  some,
  the,
  toName,
} from "./sentences";

/**
 * What happened at the table, as short notes. A whole auction becomes one note once it is over,
 * and an offer makes way for its outcome, so the last few notes tell the last few turns.
 */
export interface Note {
  /** The number of its (first) log entry: it stays while the bids of an auction are added. */
  key: number;
  parts: Part[];
}

type EventOf<T extends GameEvent["type"]> = Extract<GameEvent, { type: T }>;

/** The hourglass ran out, so the table made the move. */
const LATE = " De zandloper was leeg.";

/** How many bids of a running auction the note keeps. */
const BIDS_SHOWN = 3;

/**
 * The bidding of an auction that is still going on, in one note: the last bids, and everyone
 * who passed. "… Lut biedt 20, jij 30. Annie past."
 */
function callsNote(calls: readonly LogEntry[], people: People): Note | null {
  const [first] = calls;
  if (!first) return null;
  const bids = calls.flatMap((c) => (c.event.type === "bid" ? [c.event] : []));
  const out = calls.flatMap((c) =>
    c.event.type === "pass" ? [nameOf(people, c.event.player)] : [],
  );
  const shown = bids
    .slice(-BIDS_SHOWN)
    .map(({ player, amount }, i) =>
      i === 0
        ? `${nameOf(people, player)} biedt ${amount}`
        : `${nameOf(people, player)} ${amount}`,
    )
    .join(", ");
  const texts: string[] = [];
  if (bids.length > BIDS_SHOWN) texts.push(`… ${shown}.`);
  else if (bids.length > 0) texts.push(`${capital(shown)}.`);
  if (out.length > 0) texts.push(passText(out));
  const late = calls.at(-1)?.late ? [LATE] : [];
  return { key: first.seq, parts: [texts.join(" "), ...late] };
}

const payoutText = (payout: number | null) =>
  payout === null ? null : ` Iedereen krijgt ${payout}.`;

function soldParts(event: EventOf<"sold">, people: People): Part[] {
  const { seller, buyer, amount, paid, animals } = event;
  const extra = paid > amount && ` (betaald met ${paid})`;
  if (event.buyback) {
    // The auctioneer is the buyer here, and the highest bidder gets the money.
    return sentence(
      `${nameOf(people, buyer)} houdt `,
      the(animals),
      ` zelf en betaalt ${amount} aan ${toName(people, seller)}`,
      extra,
      ".",
    );
  }
  return sentence(
    `${nameOf(people, buyer)} koopt `,
    the(animals),
    ` van ${toName(people, seller)} voor ${amount}`,
    extra,
    ".",
  );
}

function offerParts(event: EventOf<"offer">, people: People): Part[] {
  const { from, to, animal, stake, cards, amount } = event;
  const known = amount !== null && cards > 0 && ` (${amount})`;
  return sentence(
    nameOf(people, from),
    cards === 0 ? " biedt niets" : ` legt ${cardsWord(cards)}`,
    known,
    " voor ",
    animalsOf(people, to, animal, stake),
    ".",
  );
}

function acceptedParts(event: EventOf<"accepted">, people: People): Part[] {
  const { from, to, animal, stake, cards, amount } = event;
  return sentence(
    `${nameOf(people, from)} krijgt `,
    animalsOf(people, to, animal, stake),
    cards === 0 ? " voor niets" : ` voor ${cardsWord(cards)}`,
    amount !== null && cards > 0 && ` (${amount})`,
    ".",
  );
}

function tradedParts(event: EventOf<"traded">, people: People): Part[] {
  const { from, to, animal, stake, offer, counter, winner } = event;
  const both = joinNames([nameOf(people, from), nameOf(people, to)]);
  if (winner === null) {
    return sentence(
      `${both} leggen evenveel${offer === null ? "" : ` (${offer})`}. `,
      `${capital(nameOf(people, from))} biedt opnieuw voor `,
      the([animal]),
      ".",
    );
  }
  const loser = winner === from ? to : from;
  const amounts =
    offer === null || counter === null
      ? `${both} leggen allebei geld: `
      : `${nameOf(people, from)} legt ${offer}, ${nameOf(people, to)} ${counter}: `;
  return sentence(
    amounts,
    `${nameOf(people, winner)} krijgt `,
    animalsOf(people, loser, animal, stake),
    ".",
  );
}

/** The auction that is going on while the log is read. */
interface OpenAuction {
  start: Note;
  /** A donkey's payout is worth a note of its own, also when the auction is over. */
  keep: boolean;
  calls: LogEntry[];
}

/** Everything in the log as notes, oldest first. */
export function notesOf(log: readonly LogEntry[], people: People): Note[] {
  const notes: Note[] = [];
  let auction: OpenAuction | null = null;
  let offer: Note | null = null;

  const add = (entry: LogEntry, parts: Part[]): Note => {
    const note = {
      key: entry.seq,
      parts: entry.late ? [...parts, LATE] : parts,
    };
    notes.push(note);
    return note;
  };
  const drop = (note: Note | null | undefined) => {
    const at = note ? notes.indexOf(note) : -1;
    if (at >= 0) notes.splice(at, 1);
  };

  for (const entry of log) {
    const { event } = entry;
    switch (event.type) {
      case "auction": {
        const start = add(
          entry,
          sentence(
            `${nameOf(people, event.player)} veilt `,
            some(event.animals),
            ".",
            payoutText(event.payout),
          ),
        );
        auction = { start, keep: event.payout !== null, calls: [] };
        break;
      }
      case "bid":
      case "pass":
        // The log may start in the middle of an auction.
        auction ??= {
          start: { key: 0, parts: [] },
          keep: false,
          calls: [],
        };
        auction.calls.push(entry);
        break;
      case "exposed":
        if (auction) auction.calls = [];
        add(
          entry,
          sentence(
            `${nameOf(people, event.player)} bood ${event.amount} en toont maar ${event.total}. De veiling begint opnieuw.`,
          ),
        );
        break;
      case "free":
      case "sold": {
        if (auction && !auction.keep) drop(auction.start);
        auction = null;
        add(
          entry,
          event.type === "sold"
            ? soldParts(event, people)
            : sentence(
                `Niemand bood: ${nameOf(people, event.player)} krijgt `,
                the(event.animals),
                " gratis.",
              ),
        );
        break;
      }
      case "offer":
        offer = add(entry, offerParts(event, people));
        break;
      case "accepted":
      case "traded":
        drop(offer);
        offer = null;
        add(
          entry,
          event.type === "accepted"
            ? acceptedParts(event, people)
            : tradedParts(event, people),
        );
        break;
    }
  }
  const calls = auction && callsNote(auction.calls, people);
  return calls ? [...notes, calls] : notes;
}

/** The animals the table is busy with now, to point them out in the overview. */
export function animalsInPlay(view: {
  auction: { cards: { animal: Animal }[] } | null;
  trade: { animal: Animal } | null;
}): Animal[] {
  if (view.auction) return view.auction.cards.map((c) => c.animal);
  return view.trade ? [view.trade.animal] : [];
}
