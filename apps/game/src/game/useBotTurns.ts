import { chooseAction, viewFor } from "@lutgarden/engine";
import { useEffect } from "react";
import { ME, useGame } from "./store";

/** Time the computer "thinks", so you can follow what happens on the table. */
const BOT_DELAY_MS = 1100;

/** Lets the computer play whenever it's not your turn, unless the game is paused. */
export function useBotTurns({ paused = false } = {}): void {
  const state = useGame((s) => s.state);
  const dispatch = useGame((s) => s.dispatch);

  useEffect(() => {
    const inProgress = state.phase === "opening" || state.phase === "playing";
    if (paused || !inProgress || state.current === ME) return;
    const player = state.current;
    const timer = setTimeout(() => {
      const action = chooseAction(viewFor(state, player));
      if (action) dispatch(player, action);
    }, BOT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state, dispatch, paused]);
}
