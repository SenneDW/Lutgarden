import { chooseAction, viewFor } from "@lutgarden/engine";
import { useEffect } from "react";
import { useMotion } from "./motion";
import { ME, useGame } from "./store";

/** Time the computer "thinks" once the cards are still, so you can follow what happens. */
const BOT_DELAY_MS = 900;

/** Lets the computer play whenever it's not your turn, unless the game is paused. */
export function useBotTurns({ paused = false } = {}): void {
  const state = useGame((s) => s.state);
  const dispatch = useGame((s) => s.dispatch);
  const dealing = useMotion((s) => s.dealing);

  useEffect(() => {
    const inProgress = state.phase === "opening" || state.phase === "playing";
    if (paused || dealing || !inProgress || state.current === ME) return;
    const player = state.current;
    const wait = Math.max(0, useMotion.getState().settledAt - Date.now());
    const timer = setTimeout(() => {
      if (useMotion.getState().dealing) return;
      const action = chooseAction(viewFor(state, player));
      if (action) dispatch(player, action);
    }, wait + BOT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state, dispatch, paused, dealing]);
}
