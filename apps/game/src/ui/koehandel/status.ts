import type { GameView, TradeOption } from "@lutgarden/koehandel";
import {
  animalsOf,
  cardsWord,
  joinNames,
  nameOf,
  type Part,
  type People,
  passText,
  sentence,
  the,
  toName,
} from "./sentences";

/** What the board above the buttons says: whose turn it is, and what is going on. */
export interface Status {
  headline: Part[];
  detail: Part[];
  /** Someone else is busy: the headline gets the moving dots. */
  waiting: boolean;
}

/** What you are doing at your own screen, which the others don't see yet. */
export interface Choice {
  /** Money cards you picked, and what they are worth together. */
  cards: number;
  total: number;
  /** The trade you are making an offer for. */
  trade: TradeOption | null;
  /** You are looking for an animal to trade for. */
  browsing: boolean;
}

const NO_CHOICE: Choice = { cards: 0, total: 0, trade: null, browsing: false };

export const peopleOf = (view: GameView): People => ({
  names: view.players.map((p) => p.name),
  me: view.me,
});

/** "Hoogste bod: 50 van Annie. Lut past." */
function bidding(view: GameView, people: People): string {
  const { auction } = view;
  if (!auction) return "";
  const { high, passed } = auction;
  const out = passed.flatMap((p, i) => (p ? [nameOf(people, i)] : []));
  const now = high
    ? `Hoogste bod: ${high.amount} van ${toName(people, high.player)}.`
    : "Nog geen bod.";
  return out.length > 0 ? `${now} ${passText(out)}` : now;
}

/** While someone else has to act. */
function waitingStatus(view: GameView, people: People): Status {
  const { auction, trade, current } = view;
  const who = nameOf(people, current);
  const animals = the(auction?.cards.map((c) => c.animal) ?? []);
  const high = auction?.high;
  const status = (
    headline: Part[],
    ...detail: Parameters<typeof sentence>
  ) => ({
    headline,
    detail: sentence(...detail),
    waiting: true,
  });
  switch (view.step) {
    case "choose":
      return status(
        sentence(`${who} is aan de beurt`),
        view.deck.length > 0
          ? "Het wordt een veiling of een koehandel."
          : "Alle dieren zijn geveild, dus het wordt een koehandel.",
      );
    case "bid":
      return status(
        sentence(`${who} denkt na over `, animals),
        bidding(view, people),
      );
    case "decide":
      return status(
        sentence(`${who} beslist over `, animals),
        high
          ? `Verkopen voor ${high.amount} aan ${toName(people, high.player)}, of zelf kopen?`
          : null,
      );
    case "pay":
      return status(
        sentence(`${who} betaalt `, animals),
        auction?.payment && high
          ? `${high.amount} aan ${toName(people, auction.payment.to)}. Er is geen wisselgeld.`
          : null,
      );
    case "respond": {
      if (!trade) break;
      const { from, animal, stake, offer } = trade;
      // Only the challenger sees what lies there.
      const mine = offer.reduce((sum, c) => sum + (c.value ?? 0), 0);
      return status(
        sentence(`${who} denkt na over het bod`),
        `${nameOf(people, from)} legt ${cardsWord(offer.length)}`,
        from === view.me && ` (${mine})`,
        " voor ",
        animalsOf(people, trade.to, animal, stake),
        ".",
      );
    }
    case "reoffer": {
      if (!trade) break;
      const both = joinNames([
        nameOf(people, trade.from),
        nameOf(people, trade.to),
      ]);
      return status(
        sentence(`${who} biedt opnieuw`),
        `${both} legden evenveel voor `,
        the([trade.animal]),
        ".",
      );
    }
  }
  return status(sentence(`${who} denkt na`));
}

/** What you put down, or null when you didn't pick anything yet. */
function picked({ cards, total }: Choice): string | null {
  if (cards === 0) return null;
  return cards === 1
    ? `Je legt 1 kaart van ${total}.`
    : `Je legt ${cards} kaarten, samen ${total}.`;
}

function payDetail(amount: number, { cards, total }: Choice): string {
  if (cards === 0) return "Kies de kaarten waarmee je betaalt.";
  if (total < amount) {
    return `Je legt ${total}: nog ${amount - total} te weinig.`;
  }
  if (total === amount) return `Je legt precies ${total}.`;
  return `Je legt ${total}: ${total - amount} te veel, en er is geen wisselgeld.`;
}

/** What you can do now, or what you are waiting for. */
export function statusOf(
  view: GameView,
  people: People,
  choice: Choice = NO_CHOICE,
): Status {
  const o = view.options;
  const mine = (
    headline: Part[],
    ...detail: Parameters<typeof sentence>
  ): Status => ({ headline, detail: sentence(...detail), waiting: false });
  const auctioned = the(view.auction?.cards.map((c) => c.animal) ?? []);

  switch (o.kind) {
    case "wait":
      return waitingStatus(view, people);
    case "choose": {
      if (choice.trade) {
        const { animal, target, stake } = choice.trade;
        return mine(
          sentence(
            "Wat leg je voor ",
            animalsOf(people, target, animal, stake),
            "?",
          ),
          picked(choice) ?? "Kies kaarten. Met een 0 kan je bluffen.",
        );
      }
      if (choice.browsing) {
        return mine(
          sentence("Welk dier wil je, en van wie?"),
          "Allebei twee? Dan gaat het om een paar.",
        );
      }
      if (!o.canAuction) {
        return mine(
          sentence("Jouw beurt: doe een koehandel"),
          "Alle dieren zijn geveild, dus nu wordt er alleen nog gehandeld.",
        );
      }
      const animals =
        view.quick && view.deck.length > 1 ? "2 dieren" : "een dier";
      return o.trades.length > 0
        ? mine(
            sentence("Jouw beurt: veilen of koehandel?"),
            "Koehandel doe je met wie hetzelfde dier heeft.",
          )
        : mine(
            sentence(`Jouw beurt: veil ${animals}`),
            "Een koehandel kan pas als iemand hetzelfde dier heeft als jij.",
          );
    }
    case "bid":
      return mine(
        sentence("Wat bied je voor ", auctioned, "?"),
        bidding(view, people),
      );
    case "decide":
      return mine(
        sentence(
          `${nameOf(people, o.bidder)} biedt ${o.amount} voor `,
          auctioned,
        ),
        o.canBuy
          ? "Verkoop je, of koop je zelf voor die prijs?"
          : `Zelf kopen kan niet: daarvoor heb je te weinig geld.`,
      );
    case "pay":
      return mine(
        sentence(
          `Betaal ${o.amount} aan ${toName(people, o.to)} voor `,
          auctioned,
        ),
        payDetail(o.amount, choice),
      );
    case "respond": {
      const from = nameOf(people, o.from);
      const again = view.trade?.attempt === 2;
      return mine(
        sentence(
          `${from} legt ${cardsWord(o.cards)} voor `,
          animalsOf(people, view.me, o.animal, o.stake),
        ),
        choice.cards > 0
          ? `Je legt ${choice.total}.`
          : "Neem het geld aan, of leg een tegenbod.",
        again
          ? ` Leg je weer evenveel, dan wint ${from}.`
          : choice.cards > 0 && " Wie het meest legt, wint.",
      );
    }
    case "reoffer":
      return mine(
        sentence(
          "Evenveel! Bied opnieuw voor ",
          animalsOf(people, o.target, o.animal, o.stake),
        ),
        picked(choice) ?? "Jullie legden allebei hetzelfde.",
        " Weer gelijk? Dan win jij.",
      );
  }
}

/** The label of the button that puts your offer down; only without any money it is nothing. */
export function offerLabel(
  cards: number,
  broke: boolean,
  people: People,
  target: number,
): string {
  if (cards === 0) return broke ? "Bied niets" : "Kies je kaarten";
  return `Leg ${cardsWord(cards)} voor ${toName(people, target)}`;
}
