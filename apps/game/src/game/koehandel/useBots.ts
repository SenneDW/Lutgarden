import { chooseAction, viewFor } from "@lutgarden/koehandel";
import { useEffect } from "react";
import { useMotion } from "../motion";
import { useSettings } from "../settings";
import { koehandelThinkingTime } from "../thinking";
import { ME, useKoehandel } from "./store";

/**
 * Lets the grandmothers play Koehandel whenever they have to act, unless the game is paused.
 * Once the cards are still, each of them thinks for a moment (see `koehandelThinkingTime`).
 */
export function useKoehandelBots({ paused = false } = {}): void {
  const state = useKoehandel((s) => s.state);
  const dispatch = useKoehandel((s) => s.dispatch);
  const dealing = useMotion((s) => s.dealing);

  useEffect(() => {
    if (paused || dealing || state.phase !== "playing") return;
    const player = state.current;
    if (player === ME) return;
    const strength = useKoehandel.getState().strengths[player] ?? "medium";
    const action = chooseAction(viewFor(state, player), { strength });
    if (!action) return;
    const settling = () =>
      Math.max(0, useMotion.getState().settledAt - Date.now());
    let timer: ReturnType<typeof setTimeout>;
    const move = () => {
      if (useMotion.getState().dealing) return;
      // Cards started to move after she began to think: she waits for them too.
      const left = settling();
      if (left > 0) timer = setTimeout(move, left);
      else dispatch(player, action);
    };
    const { thinking } = useSettings.getState();
    timer = setTimeout(
      move,
      settling() + koehandelThinkingTime(action, state.log, thinking),
    );
    return () => clearTimeout(timer);
  }, [state, dispatch, paused, dealing]);
}
