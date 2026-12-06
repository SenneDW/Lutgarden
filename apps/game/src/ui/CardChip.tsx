import type { Card, Suit } from "@lutgarden/engine";
import { RANK_LABELS } from "../game/cardNames";

export type SuitSymbol = "♥" | "♦" | "♣" | "♠";

const SYMBOLS: Record<Suit, SuitSymbol> = {
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  spades: "♠",
};

/** A small inline card, e.g. 4♥, for the rules and the messages around the table. */
export function Chip({ rank, suit }: { rank: string; suit?: SuitSymbol }) {
  const red = suit === "♥" || suit === "♦";
  return (
    <span
      className={`mx-0.5 inline-flex min-w-8 items-center justify-center rounded-[5px] border border-card-edge bg-card px-1.5 py-0.5 font-body text-sm font-bold tabular-nums shadow-sm ${
        red ? "text-card-red" : "text-ink"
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
