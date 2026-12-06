import type { Card, Suit } from "@lutgarden/engine";
import { RANK_LABELS } from "../game/cardNames";

export type SuitSymbol = "♥" | "♦" | "♣" | "♠";

const SYMBOLS: Record<Suit, SuitSymbol> = {
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  spades: "♠",
};

/** A small inline card, e.g. 4♥, for the rules and the messages under the table. */
export function Chip({ rank, suit }: { rank: string; suit?: SuitSymbol }) {
  const red = suit === "♥" || suit === "♦";
  return (
    <span
      className={`mx-0.5 inline-flex min-w-8 items-center justify-center rounded-md bg-white px-1.5 py-0.5 font-serif text-sm font-semibold tabular-nums shadow-sm ring-1 ring-black/10 ${
        red ? "text-card-red" : "text-card-black"
      }`}
    >
      {rank}
      {/* U+FE0E keeps the suit a plain symbol instead of an emoji. */}
      {suit && `${suit}︎`}
    </span>
  );
}

export function CardChip({ card }: { card: Card }) {
  return <Chip rank={RANK_LABELS[card.rank]} suit={SYMBOLS[card.suit]} />;
}

export function CardChips({ cards }: { cards: readonly Card[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-y-1 align-middle">
      {cards.map((card) => (
        <CardChip key={`${card.suit}${card.rank}`} card={card} />
      ))}
    </span>
  );
}
