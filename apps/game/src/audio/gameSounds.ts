import { FLIGHT_MS, TAKE_MS } from "../game/choreography";
import { useKoehandel } from "../game/koehandel/store";
import { useMotion } from "../game/motion";
import { usePresidenten } from "../game/presidenten/store";
import { useGame } from "../game/store";
import { useWippen } from "../game/wippen/store";
import { playEffect } from "./effects";
import { koehandelSounds } from "./koehandelSounds";

const roundDone = (phase: string) =>
  phase === "round-over" || phase === "match-over";

/** Two glasses, after the last card has landed, as the score card appears. */
const raiseGlasses = () => playEffect("clink", FLIGHT_MS + 400);

/**
 * Sounds for what happens in the game rather than on the table: a tick when you choose a
 * card, a knock when someone passes, glasses when a round ends. The cards' own sounds come
 * from the cards as they move (see Card3D). Every game has its own store, which only changes
 * while that game is played, here or at a table.
 */
export function followGame() {
  followLutgarde();
  followPresidenten();
  followKoehandel();
  followWippen();
}

function followLutgarde() {
  useGame.subscribe((now, before) => {
    if (now.selected.length > before.selected.length) playEffect("pick");
    // Not when sitting down at a table or leaving it: nothing happened, you see another game.
    if (now.view === before.view || now.remote !== before.remote) return;

    const move = now.view.lastMove;
    if (
      move &&
      move !== before.view.lastMove &&
      (move.kind === "pass" || move.kind === "redeal")
    ) {
      playEffect("knock");
    }
    if (roundDone(now.view.phase) && !roundDone(before.view.phase))
      raiseGlasses();
  });
}

function followPresidenten() {
  usePresidenten.subscribe((now, before) => {
    if (now.selected.length > before.selected.length) playEffect("pick");
    if (now.view === before.view || now.remote !== before.remote) return;

    const move = now.view.lastMove;
    // A pass, also one the hourglass made for someone: no cards.
    if (move && now.view.turn !== before.view.turn && move.cards.length === 0) {
      playEffect("knock");
    }
    if (roundDone(now.view.phase) && !roundDone(before.view.phase))
      raiseGlasses();
  });
}

function followKoehandel() {
  useKoehandel.subscribe((now, before) => {
    if (now.selected.length > before.selected.length) playEffect("pick");
    if (now.view === before.view || now.remote !== before.remote) return;
    // Another game: its log starts over.
    if (now.dealId !== before.dealId) return;

    for (const sound of koehandelSounds(before.view, now.view)) {
      // The coins come when the money cards get where they're going.
      playEffect(sound, sound === "coins" ? FLIGHT_MS / 2 : 0);
    }
    if (roundDone(now.view.phase) && !roundDone(before.view.phase))
      raiseGlasses();
  });
}

function followWippen() {
  useWippen.subscribe((now, before) => {
    const chosen = ({ card, pot }: typeof now.choice) =>
      pot.length + (card ? 1 : 0);
    if (
      chosen(now.choice) > chosen(before.choice) ||
      (now.choice.card && now.choice.card !== before.choice.card)
    ) {
      playEffect("pick");
    }
    if (now.view === before.view || now.remote !== before.remote) return;
    // Someone emptied the pot: a glass on that, once the cards are on their pile.
    if (now.view.turn !== before.view.turn && now.view.lastMove?.wip) {
      playEffect("clink", TAKE_MS + FLIGHT_MS / 2);
    }
    if (roundDone(now.view.phase) && !roundDone(before.view.phase)) {
      // The last cards take a while here; the table knows how long once it has seen them.
      setTimeout(() => {
        const wait = useMotion.getState().settledAt - Date.now();
        playEffect("clink", Math.max(0, wait) + 400);
      }, 50);
    }
  });
}
