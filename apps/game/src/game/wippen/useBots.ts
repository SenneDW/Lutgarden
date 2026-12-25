import { chooseAction, viewFor } from "@lutgarden/wippen";
import { useEffect } from "react";
import { useMotion } from "../motion";
import { useSettings } from "../settings";
import { thinkingTime } from "../thinking";
import { ME, useWippen } from "./store";

/** After a wip everyone gets to see it before the game goes on (ms). */
const WIP_PAUSE_MS = 1200;

/**
 * Lets the grandmothers play Wippen whenever it's not your turn, unless the game is paused. Once
 * the cards are still, each of them thinks for a moment before she moves.
 */
export function useWippenBots({ paused = false } = {}): void {
  const state = useWippen((s) => s.state);
  const dispatch = useWippen((s) => s.dispatch);
  const dealing = useMotion((s) => s.dealing);

  useEffect(() => {
    if (paused || dealing) return;
    if (state.phase !== "playing" || state.current === ME) return;
    const player = state.current;
    const strength = useWippen.getState().strengths[player] ?? "medium";
    const action = chooseAction(viewFor(state, player), { strength });
    if (!action) return;
    const settle = Math.max(0, useMotion.getState().settledAt - Date.now());
    const pause = state.lastMove?.wip ? WIP_PAUSE_MS : 0;
    const think = thinkingTime(action, useSettings.getState().thinking);
    const timer = setTimeout(
      () => {
        if (useMotion.getState().dealing) return;
        dispatch(player, action);
      },
      settle + pause + think,
    );
    return () => clearTimeout(timer);
  }, [state, dispatch, paused, dealing]);
}
