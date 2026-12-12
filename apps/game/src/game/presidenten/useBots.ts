import { chooseAction, viewFor } from "@lutgarden/presidenten";
import { useEffect } from "react";
import { useMotion } from "../motion";
import { useSettings } from "../settings";
import { thinkingTime } from "../thinking";
import { ME, usePresidenten } from "./store";

/** How long the table waits after the deal before the exchanged cards change hands (ms). */
const EXCHANGE_PAUSE_MS = 700;

/**
 * Lets the grandmothers play Presidenten whenever it's not your turn, unless the game is
 * paused. After a deal the exchanged cards change hands first; then, once the cards are still,
 * each grandmother thinks for a moment before she moves.
 */
export function usePresidentenBots({ paused = false } = {}): void {
  const state = usePresidenten((s) => s.state);
  const exchangePending = usePresidenten((s) => s.exchangePending);
  const dispatch = usePresidenten((s) => s.dispatch);
  const finishExchange = usePresidenten((s) => s.finishExchange);
  const dealing = useMotion((s) => s.dealing);

  // Right after the deal: the cards of the exchange go from one hand to the other.
  useEffect(() => {
    if (paused || dealing || !exchangePending) return;
    const timer = setTimeout(finishExchange, EXCHANGE_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [paused, dealing, exchangePending, finishExchange]);

  useEffect(() => {
    if (paused || dealing || exchangePending) return;
    if (state.phase !== "playing" || state.current === ME) return;
    const player = state.current;
    const strength = usePresidenten.getState().strengths[player] ?? "medium";
    const action = chooseAction(viewFor(state, player), { strength });
    if (!action) return;
    const settle = Math.max(0, useMotion.getState().settledAt - Date.now());
    const think = thinkingTime(action, useSettings.getState().thinking);
    const timer = setTimeout(() => {
      if (useMotion.getState().dealing) return;
      dispatch(player, action);
    }, settle + think);
    return () => clearTimeout(timer);
  }, [state, dispatch, paused, dealing, exchangePending]);
}
