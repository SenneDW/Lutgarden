import { chooseAction, viewFor } from "@lutgarden/presidenten";
import { useEffect } from "react";
import { useMotion } from "../motion";
import { useSettings } from "../settings";
import { thinkingTime } from "../thinking";
import { ME, usePresidenten } from "./store";

/** How long the exchanged cards take to get to the middle and lie there (ms). */
const EXCHANGE_PAUSE_MS = 1100;

/**
 * Lets the grandmothers play Presidenten whenever it's not your turn, unless the game is
 * paused. As president or vicepresident she also chooses the cards she gives away. When all are
 * given they change hands first; then, once the cards are still, each grandmother thinks for a
 * moment before she moves.
 */
export function usePresidentenBots({ paused = false } = {}): void {
  const state = usePresidenten((s) => s.state);
  const exchangePending = usePresidenten((s) => s.exchangePending);
  const remote = usePresidenten((s) => s.remote);
  const dispatch = usePresidenten((s) => s.dispatch);
  const finishExchange = usePresidenten((s) => s.finishExchange);
  const dealing = useMotion((s) => s.dealing);

  // The cards of the exchange go from the middle to their new hands. At a table too, where the
  // grandmothers here have nothing to do but the exchange is still to be seen.
  useEffect(() => {
    if ((paused && !remote) || dealing || !exchangePending) return;
    const timer = setTimeout(finishExchange, EXCHANGE_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [paused, remote, dealing, exchangePending, finishExchange]);

  useEffect(() => {
    if (paused || dealing || exchangePending) return;
    if (state.phase !== "playing" && state.phase !== "exchange") return;
    if (state.current === ME) return;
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
