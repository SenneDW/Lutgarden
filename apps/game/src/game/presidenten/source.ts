import type { CardId, GameView } from "@lutgarden/presidenten";
import { useMemo } from "react";
import type { TableSource } from "../../scene/tableSource";
import { JOKERS_AND_TWOS } from "../../scene/tableSource";
import type { TablePicture } from "../layout";
import { useHard } from "../store";
import { fittingCards, givenCards, usePresidenten } from "./store";

/**
 * Presidenten on the 3D table, which knows Lutgarde's places: the cards of cleared tricks lie
 * face down where Lutgarde's draw pile is, and so do the cards of the exchange on their way to
 * their new hands. The current trick lies face up on the pile, each play on top of the one
 * before.
 */
export function pictureOf(view: GameView, handingOver = false): TablePicture {
  const { hands, middle } = givenCards(view, handingOver);
  // A joker is put aside as soon as it is played: everyone gets to see it first.
  const last = view.lastMove?.cleared ? view.lastMove.cards : [];
  const from = view.cleared.length - last.length;
  return {
    me: view.me,
    dealer: view.dealer,
    players: hands.map((hand) => ({ hand })),
    drawPile: [
      ...view.cleared.map((c, i) => ({ ...c, face: last[i - from] ?? null })),
      ...middle,
    ],
    discardPile: view.trick.flatMap((play) => play.cards),
    shown: last.length > 0 ? view.cleared.slice(from).map((c) => c.id) : [],
  };
}

export function usePresidentenSource(): TableSource {
  const view = usePresidenten((s) => s.view);
  const dealId = usePresidenten((s) => s.dealId);
  const selected = usePresidenten((s) => s.selected);
  const exchangePending = usePresidenten((s) => s.exchangePending);
  const sorted = usePresidenten((s) => s.sorted);
  const toggleCard = usePresidenten((s) => s.toggleCard);
  const playSelection = usePresidenten((s) => s.playSelection);
  // Makkelijk, from your settings or the table, lifts the cards that fit your choice and
  // greys out the rest.
  const help = !useHard();

  return useMemo(() => {
    const myTurn = !exchangePending && view.options.kind !== "wait";
    const hand = view.players[view.me]?.hand ?? [];
    const selectable = new Set<CardId>(myTurn ? hand.map((c) => c.id) : []);
    const fitting = myTurn && help ? fittingCards(view, selected) : null;
    const dimmed = new Set<CardId>();
    if (fitting) {
      for (const c of hand) {
        if (!fitting.has(c.id) && !selected.includes(c.id)) dimmed.add(c.id);
      }
    }
    return {
      view: pictureOf(view, exchangePending),
      dealId,
      selected,
      selectable,
      raised: fitting ?? new Set<CardId>(),
      dimmed,
      toggleCard,
      play: () => {
        playSelection();
      },
      handSort: sorted ? "power" : "dealt",
      homeFaces: JOKERS_AND_TWOS,
    };
  }, [
    view,
    dealId,
    selected,
    exchangePending,
    help,
    sorted,
    toggleCard,
    playSelection,
  ]);
}
