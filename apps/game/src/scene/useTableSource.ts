import type { CardId } from "@lutgarden/engine";
import { useMemo, useRef } from "react";
import { type GameId, useHub } from "../game/hub";
import { usePresidentenSource } from "../game/presidenten/source";
import { selectableCards } from "../game/selection";
import { useSettings } from "../game/settings";
import { useGame, useHard } from "../game/store";
import { useWippenSource } from "../game/wippen/source";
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
 * The game played with playing cards that the table is set for. Every game's source is always
 * worked out, so switching games on the home screen keeps the same hooks in the same order.
 * Koehandel has its own cards (see scene/koehandel): meanwhile this deck stays as it was.
 */
export function useTableSource(): TableSource {
  const game = useHub((s) => s.game);
  const sources: Record<Exclude<GameId, "koehandel">, TableSource> = {
    lutgarde: useLutgardeSource(),
    presidenten: usePresidentenSource(),
    wippen: useWippenSource(),
  };
  const last = useRef<keyof typeof sources>("lutgarde");
  if (game !== "koehandel") last.current = game;
  return sources[last.current];
}
