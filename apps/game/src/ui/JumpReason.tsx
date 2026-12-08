import type { Card } from "@lutgarden/engine";
import { RANK_LABELS, ranksBetween } from "../game/cardNames";
import { CardChip } from "./CardChip";

/** "5", "5 en 6", "5, 6 en 7". */
function joinValues(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} en ${list.at(-1)}`;
}

/**
 * Why a jump cost what it did, in brackets after the penalty cards: the same suit always costs
 * one card; otherwise the values between the two cards decide (up to four between: two cards,
 * five: three).
 */
export function JumpReason({ card, onto }: { card: Card; onto: Card }) {
  if (card.suit === onto.suit) {
    return (
      <>
        {" "}
        (op <CardChip card={onto} />, hetzelfde symbool)
      </>
    );
  }
  const between = ranksBetween(onto.rank, card.rank).map((r) => RANK_LABELS[r]);
  return (
    <>
      {" "}
      (op <CardChip card={onto} />,{" "}
      {between.length > 0
        ? `met ${joinValues(between)} ertussen`
        : "een ander symbool"}
      )
    </>
  );
}
