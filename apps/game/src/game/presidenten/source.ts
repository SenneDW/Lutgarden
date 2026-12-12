import type { GameView as TablePicture } from "@lutgarden/engine";
import type { CardId, GameView } from "@lutgarden/presidenten";
import { useMemo } from "react";
import type { TableSource } from "../../scene/tableSource";
import { TWOS } from "../../scene/tableSource";
import { useSettings } from "../settings";
import { beforeExchange, fittingCards, usePresidenten } from "./store";

/**
 * Presidenten on the 3D table, which knows Lutgarde's places: the cards of cleared tricks lie
 * face down where Lutgarde's draw pile is, and the current trick lies face up on the pile, each
 * play on top of the one before.
 */
export function pictureOf(view: GameView): TablePicture {
  return {
    me: view.me,
    players: view.players.map((p) => ({
      name: p.name,
      hand: p.hand,
      score: p.score,
    })),
    drawPile: view.cleared,
    discardPile: view.trick.flatMap((play) => play.cards),
    phase: view.phase,
    current: view.current,
    dealer: view.dealer,
    round: view.round,
    scoreLimit: view.scoreTarget,
    lastRound: null,
    lastMove: null,
    turn: view.turn,
    options: { kind: "wait" },
  };
}

export function usePresidentenSource(): TableSource {
  const view = usePresidenten((s) => s.view);
  const dealId = usePresidenten((s) => s.dealId);
  const selected = usePresidenten((s) => s.selected);
  const exchangePending = usePresidenten((s) => s.exchangePending);
  const toggleCard = usePresidenten((s) => s.toggleCard);
  const playSelection = usePresidenten((s) => s.playSelection);
  // Makkelijk lifts the cards that fit your choice and greys out the rest.
  const help = useSettings((s) => s.level) === "standard";

  return useMemo(() => {
    const shown = exchangePending ? beforeExchange(view) : view;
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
      view: pictureOf(shown),
      dealId,
      selected,
      selectable,
      raised: fitting ?? new Set<CardId>(),
      dimmed,
      toggleCard,
      play: () => {
        playSelection();
      },
      handSort: "power",
      homeFaces: TWOS,
    };
  }, [
    view,
    dealId,
    selected,
    exchangePending,
    help,
    toggleCard,
    playSelection,
  ]);
}
