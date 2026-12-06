import {
  type Card,
  type GameView,
  isRed,
  RED_QUEEN_DRAW,
  SUITS,
  type Suit,
} from "@lutgarden/engine";
import { cardName, SUIT_NAMES } from "../game/cardNames";
import { type CardWhere, cardOverview } from "../game/cardOverview";
import { cardImage } from "./cardImages";
import { PaperDialog } from "./PaperDialog";

/* U+FE0E keeps each suit a plain symbol instead of an emoji. */
const SYMBOLS: Record<Suit, string> = {
  hearts: "♥︎",
  diamonds: "♦︎",
  clubs: "♣︎",
  spades: "♠︎",
};

const CARD_LOOK: Record<CardWhere, string> = {
  table: "ring-[3px] ring-card-red",
  played: "opacity-35 grayscale",
  hand: "ring-[3px] ring-mat",
  opponent: "ring-2 ring-ink/55",
  unseen: "",
};

const BADGE_LOOK: Partial<Record<CardWhere, string>> = {
  table: "bg-card-red text-cream",
  hand: "bg-mat text-cream",
  opponent: "bg-ink/75 text-cream",
};

function capitalised(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** How to speak of the other players: one grandmother by name, more of them together. */
interface Others {
  /** "Annie" or "de oma's". */
  name: string;
  /** "heeft" or "hebben". */
  has: string;
  /** On a card's badge: "Annie" or "oma's". */
  badge: string;
  /** Where such a card is: "in de hand van Annie" or "bij een van de oma's". */
  where: string;
}

function othersOf(view: GameView | null): Others {
  const others = view?.players.filter((_, i) => i !== view.me) ?? [];
  const [only] = others;
  if (others.length > 1) {
    return {
      name: "de oma's",
      has: "hebben",
      badge: "oma's",
      where: "bij een van de oma's",
    };
  }
  const name = only?.name ?? "Lutgarde";
  return { name, has: "heeft", badge: name, where: `in de hand van ${name}` };
}

/** One card of the overview, marked with where it is. */
function Tile({
  card,
  where,
  others,
}: {
  card: Card;
  where: CardWhere | null;
  others: Others;
}) {
  const badgeText: Partial<Record<CardWhere, string>> = {
    table: "tafel",
    hand: "hand",
    opponent: others.badge,
  };
  const whereText: Record<CardWhere, string> = {
    table: "bovenaan de aflegstapel",
    played: "al gespeeld",
    hand: "in je hand",
    opponent: others.where,
    unseen: "nog niet gezien",
  };
  const badge = where && badgeText[where];
  return (
    <li className="relative">
      <img
        src={cardImage(card)}
        alt=""
        width={154}
        height={215}
        draggable={false}
        className={`block aspect-[512/717] w-full rounded-[7%] shadow-[0_1px_3px_rgb(0_0_0/0.3)] ${where ? CARD_LOOK[where] : ""}`}
      />
      {where && badge && (
        <span
          aria-hidden="true"
          className={`absolute -bottom-2 left-1/2 max-w-[115%] -translate-x-1/2 truncate rounded-full px-1.5 text-[10px] leading-4 font-bold ${BADGE_LOOK[where]}`}
        >
          {badge}
        </span>
      )}
      <span className="sr-only">
        {cardName(card)}
        {where && `: ${whereText[where]}`}
      </span>
    </li>
  );
}

/** A small card shape for the legend, looking like the tiles it explains. */
function Swatch({ where }: { where: CardWhere }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-5 w-3.5 shrink-0 rounded-[3px] border border-card-edge bg-card ${CARD_LOOK[where]}`}
    />
  );
}

function Summary({ view }: { view: GameView }) {
  const { counts } = cardOverview(view);
  const { name, has } = othersOf(view);
  const played = counts.table + counts.played;
  const inDraw = view.drawPile.length;
  const hidden = counts.unseen - inDraw;

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-pretty">
      <p>
        Van de 52 kaarten zijn er <strong>{played} gespeeld</strong>, zitten er{" "}
        <strong>{counts.hand} in je hand</strong>
        {counts.opponent > 0 ? (
          <>
            , {has} {name} er <strong>{counts.opponent}</strong> en zitten er{" "}
            <strong>{counts.unseen}</strong> in de trekstapel.
          </>
        ) : (
          <>
            {" "}
            en heb je er <strong>{counts.unseen} nog niet gezien</strong>: die
            zitten in de trekstapel ({inDraw}) of bij {name} ({hidden}).
          </>
        )}
      </p>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <li className="flex items-center gap-2">
          <Swatch where="table" /> Bovenaan de aflegstapel: daar leg je op
        </li>
        <li className="flex items-center gap-2">
          <Swatch where="hand" /> In je hand
        </li>
        <li className="flex items-center gap-2">
          <Swatch where="played" /> Al gespeeld
        </li>
        {counts.opponent > 0 && (
          <li className="flex items-center gap-2">
            <Swatch where="opponent" /> Bij {name}
          </li>
        )}
        <li className="flex items-center gap-2">
          <Swatch where="unseen" /> Nog niet gezien
        </li>
      </ul>
    </div>
  );
}

function CardsContent({ view }: { view: GameView | null }) {
  const overview = view ? cardOverview(view) : null;
  const others = othersOf(view);

  return (
    <div className="space-y-6">
      {view ? (
        <Summary view={view} />
      ) : (
        <p className="text-[15px] leading-relaxed text-pretty">
          Lutgarden speel je met een gewoon kaartspel van 52 kaarten: vier
          symbolen, elk van aas tot heer.
        </p>
      )}

      {SUITS.map((suit) => {
        const cards = (overview?.cards ?? []).filter(
          (x) => x.card.suit === suit,
        );
        const count = (where: CardWhere) =>
          cards.filter((x) => x.where === where).length;
        const played = count("table") + count("played");
        const inHand = count("hand");
        const deck = Array.from({ length: 13 }, (_, i) => {
          const rank = (i + 1) as Card["rank"];
          const found = cards.find((x) => x.card.rank === rank);
          return { card: { suit, rank }, where: found?.where ?? null };
        });
        return (
          <section key={suit} aria-labelledby={`suit-${suit}`}>
            <h3
              id={`suit-${suit}`}
              className="mb-2 flex flex-wrap items-baseline gap-x-3 font-chalk text-xl"
            >
              <span className={isRed(suit) ? "text-card-red" : "text-ink"}>
                {SYMBOLS[suit]} {capitalised(SUIT_NAMES[suit])}
              </span>
              {view && (
                <span className="font-body text-sm text-ink/70">
                  {played} gespeeld · {inHand} in je hand
                </span>
              )}
            </h3>
            <ul className="grid grid-cols-7 gap-x-1.5 gap-y-3.5 sm:grid-cols-13 sm:gap-x-2">
              {deck.map(({ card, where }) => (
                <Tile
                  key={card.rank}
                  card={card}
                  where={where}
                  others={others}
                />
              ))}
            </ul>
          </section>
        );
      })}

      <div className="space-y-2 border-t border-dashed border-ink/25 pt-4 text-sm leading-relaxed text-ink/80 text-pretty">
        <p>
          Op de kaarten staat A voor aas, B voor boer, D voor dame en H voor
          heer. Een rode dame laat de volgende speler {RED_QUEEN_DRAW} kaarten
          trekken; een zwarte dame is een joker voor haar eigen symbool.
        </p>
        {view && (
          <p>
            Raakt de trekstapel op, dan worden de gespeelde kaarten behalve de
            bovenste geschud tot een nieuwe trekstapel. Ze staan dan weer bij
            nog niet gezien.
          </p>
        )}
      </div>
    </div>
  );
}

interface CardsDialogProps {
  open: boolean;
  onClose: () => void;
  /** The game at the table, or null on the home screen: then it shows the plain deck. */
  view: GameView | null;
}

/**
 * The whole deck at a glance. At the table it shows which cards are played, which are in
 * your hand and which you haven't seen yet, so a beginner can keep track.
 */
export function CardsDialog({ open, onClose, view }: CardsDialogProps) {
  return (
    <PaperDialog
      open={open}
      onClose={onClose}
      title="Alle kaarten"
      closeLabel="Kaartenoverzicht sluiten"
      backLabel={view ? undefined : "Terug naar het menu"}
      wide
    >
      {/* Only drawn while open: the card pictures are made on first use. */}
      {open && <CardsContent view={view} />}
    </PaperDialog>
  );
}
