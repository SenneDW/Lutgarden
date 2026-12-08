import { chooseAction, viewFor } from "@lutgarden/engine";
import { useEffect } from "react";
import { useMotion } from "./motion";
import { useSettings } from "./settings";
import { ME, useGame } from "./store";
import { thinkingTime } from "./thinking";

/**
 * Lets the computer play whenever it's not your turn, unless the game is paused. Once the cards
 * are still, the grandmother thinks for a moment (see `thinkingTime`) before she moves.
 */
export function useBotTurns({ paused = false } = {}): void {
  const state = useGame((s) => s.state);
  const dispatch = useGame((s) => s.dispatch);
  const dealing = useMotion((s) => s.dealing);

  useEffect(() => {
    const inProgress = state.phase === "opening" || state.phase === "playing";
    if (paused || dealing || !inProgress || state.current === ME) return;
    const player = state.current;
    const strength = useGame.getState().strength;
    const action = chooseAction(viewFor(state, player), { strength });
    if (!action) return;
    const settle = Math.max(0, useMotion.getState().settledAt - Date.now());
    const think = thinkingTime(action, useSettings.getState().thinking);
    const timer = setTimeout(() => {
      if (useMotion.getState().dealing) return;
      dispatch(player, action);
    }, settle + think);
    return () => clearTimeout(timer);
  }, [state, dispatch, paused, dealing]);
}
