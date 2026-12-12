import type { CardId } from "@lutgarden/engine";
import { useMemo } from "react";
import { useHub } from "../game/hub";
import { usePresidentenSource } from "../game/presidenten/source";
import { selectableCards } from "../game/selection";
import { useSettings } from "../game/settings";
import { useGame, useHard } from "../game/store";
import { QUEENS, type TableSource } from "./tableSource";

/** Lutgarde on the table: your game here, or your view of a table's game. */
function useLutgardeSource(): TableSource {
  const view = useGame((s) => s.view);
  const dealId = useGame((s) => s.dealId);
  const selected = useGame((s) => s.selected);
  const toggleCard = useGame((s) => s.toggleCard);
  const playSelection = useGame((s) => s.playSelection);
  const hard = useHard();
  const handSort = useSettings((s) => s.handSort);

  return useMemo(() => {
    const selectable = selectableCards(view, selected, hard);
    // Standard mode lifts the cards that fit and greys out the rest; hard mode shows neither.
    const choosing =
      !hard && (view.options.kind === "play" || view.options.kind === "jump");
    const dimmed = new Set<CardId>();
    if (choosing) {
      for (const c of view.players[view.me]?.hand ?? []) {
        if (!selectable.has(c.id)) dimmed.add(c.id);
      }
    }
    return {
      view,
      dealId,
      selected,
      selectable,
      raised: hard ? new Set<CardId>() : selectable,
      dimmed,
      toggleCard,
      play: () => {
        playSelection();
      },
      handSort,
      homeFaces: QUEENS,
    };
  }, [view, dealId, selected, hard, toggleCard, playSelection, handSort]);
}

/**
 * The game the table is set for. Both games' sources are always worked out, so switching games
 * on the home screen keeps the same hooks in the same order.
 */
export function useTableSource(): TableSource {
  const game = useHub((s) => s.game);
  const lutgarde = useLutgardeSource();
  const presidenten = usePresidentenSource();
  // At a table with other people, the table's game counts (for now always Lutgarde).
  const atTable = useGame((s) => s.mode === "table");
  return game === "presidenten" && !atTable ? presidenten : lutgarde;
}
