import type { GameView } from "@lutgarden/koehandel";
import { useEffect, useState } from "react";
import { useKoehandel } from "../../game/koehandel/store";
import { useMotion } from "../../game/motion";

/** The table needs a moment to work out how the cards of a new move will fly (ms). */
const LOOK_MS = 80;

/**
 * The game as the cards on the table show it: a new move only counts once its cards are in
 * place. So nothing written beside the table gives away what is still under way.
 */
export function useSettledView(): GameView {
  const view = useKoehandel((s) => s.view);
  const dealId = useKoehandel((s) => s.dealId);
  const [settled, setSettled] = useState({ view, dealId });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const look = () => {
      const left = useMotion.getState().settledAt - Date.now();
      if (left > 0) timer = setTimeout(look, left);
      else setSettled({ view, dealId });
    };
    timer = setTimeout(look, LOOK_MS);
    return () => clearTimeout(timer);
  }, [view, dealId]);
  // Another game has nothing to do with the one that lay here before.
  return settled.dealId === dealId ? settled.view : view;
}

/** The outcome of a trade that the cards on the table are still showing. */
export function tradeUnderWay(settled: GameView, view: GameView): boolean {
  const seen = settled.log.at(-1)?.seq ?? 0;
  return view.log.some(
    ({ seq, event }) =>
      seq > seen && (event.type === "accepted" || event.type === "traded"),
  );
}
