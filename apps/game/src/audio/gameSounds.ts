import type { Phase } from "@lutgarden/engine";
import { FLIGHT_MS } from "../game/choreography";
import { useGame } from "../game/store";
import { playEffect } from "./effects";

const roundDone = (phase: Phase) =>
  phase === "round-over" || phase === "match-over";

/**
 * Sounds for what happens in the game rather than on the table: a tick when you choose a
 * card, a knock when someone can't open, glasses when a round ends. The cards' own sounds
 * come from the cards as they move (see Card3D).
 */
export function followGame() {
  useGame.subscribe((now, before) => {
    if (now.selected.length > before.selected.length) playEffect("pick");
    if (now.view === before.view) return;

    const move = now.view.lastMove;
    if (
      move &&
      move !== before.view.lastMove &&
      (move.kind === "pass" || move.kind === "redeal")
    ) {
      playEffect("knock");
    }
    if (roundDone(now.view.phase) && !roundDone(before.view.phase)) {
      // After the last card has landed, as the score card appears.
      playEffect("clink", FLIGHT_MS + 400);
    }
  });
}
