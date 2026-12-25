import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { playEffect, SHUFFLE_MS } from "../audio/effects";
import { type Choreography, duration, STILL } from "../game/choreography";
import { useMotion } from "../game/motion";
import { useReducedMotion } from "./useReducedMotion";

/** How long the cards beside the deck take to go onto it when a game starts, and one by one. */
export const HOME_FAN_MS = 520;
export const HOME_FAN_STEP_MS = 70;
/** How many cards lie fanned out next to the deck on the home screen. */
export const HOME_FAN_SIZE = 4;

/** What the table shows: the menu's deck, cards being gathered or dealt, or a game. */
export interface Stage<V, M extends Choreography> {
  mode: "home" | "gather" | "deal" | "play";
  /** The game the cards belong to. While gathering, that's still the previous deal. */
  view: V;
  dealId: number;
  /** How the cards get to their places; STILL when they just lie there. */
  moves: M | Choreography;
  /** The home screen's cards are out next to the deck, or on their way onto it. */
  fan: boolean;
}

/** How one game's cards move. */
export interface StageRules<V, M extends Choreography> {
  gather: (view: V, moves: M | Choreography) => M;
  deal: (view: V) => M;
  turn: (before: V, after: V, moves: M | Choreography) => M;
}

/**
 * Follows a game and works out how its cards get from what the table shows to what's true now:
 * from the menu's deck through gathering, shuffling and dealing to every turn. `active` is
 * false while the table is set for another game; then only the menu's deck waits for its turn.
 */
export function useStage<V, M extends Choreography>({
  home,
  active,
  view,
  dealId,
  rules,
}: {
  home: boolean;
  active: boolean;
  view: V;
  dealId: number;
  rules: StageRules<V, M>;
}): Stage<V, M> {
  const reducedMotion = useReducedMotion();
  const latest = useRef({ view, dealId, rules });
  latest.current = { view, dealId, rules };

  const [stage, setStage] = useState<Stage<V, M>>(() => ({
    mode: home ? "home" : "play",
    view,
    dealId,
    moves: STILL,
    fan: home,
  }));

  let next: Stage<V, M> | null = null;
  if (home) {
    if (stage.mode !== "home") {
      next = {
        mode: "home",
        view,
        dealId,
        moves: rules.gather(view, stage.moves),
        fan: true,
      };
    } else if (stage.view !== view) {
      next = { ...stage, view, moves: STILL };
    }
  } else if (stage.mode === "home") {
    // Leaving the menu: the cards beside the deck go onto it, then the deal starts.
    next = { ...stage, mode: "gather", moves: STILL };
  } else if (stage.mode !== "gather" && dealId !== stage.dealId) {
    next = {
      mode: "gather",
      view: stage.view,
      dealId: stage.dealId,
      moves: rules.gather(stage.view, stage.moves),
      fan: false,
    };
  } else if (stage.mode !== "gather" && stage.view !== view) {
    next = {
      mode: "play",
      view,
      dealId,
      moves: rules.turn(stage.view, view, stage.moves),
      fan: false,
    };
  }
  if (next) setStage(next);

  // Once everything is on the deck, deal the current game.
  useEffect(() => {
    if (stage.mode !== "gather") return;
    const wait = stage.fan
      ? HOME_FAN_MS + (HOME_FAN_SIZE - 1) * HOME_FAN_STEP_MS
      : duration(stage.moves);
    // The deck is shuffled as the cards come together, ending as the dealing starts.
    if (!reducedMotion) playEffect("shuffle", Math.max(0, wait - SHUFFLE_MS));
    const timer = setTimeout(
      () => {
        const game = latest.current;
        setStage({
          mode: "deal",
          view: game.view,
          dealId: game.dealId,
          moves: game.rules.deal(game.view),
          fan: false,
        });
      },
      reducedMotion ? 0 : wait,
    );
    return () => clearTimeout(timer);
  }, [stage, reducedMotion]);

  // After the deal, the cards are yours to play.
  useEffect(() => {
    if (stage.mode !== "deal") return;
    const timer = setTimeout(
      () =>
        setStage((s) =>
          s === stage ? { ...s, mode: "play", moves: STILL } : s,
        ),
      reducedMotion ? 0 : duration(stage.moves),
    );
    return () => clearTimeout(timer);
  }, [stage, reducedMotion]);

  // A reshuffled draw pile is riffled with the sound of a real shuffle.
  useEffect(() => {
    const at = stage.moves.shuffleAt;
    if (stage.mode === "play" && at !== undefined && !reducedMotion) {
      playEffect("shuffle", Math.max(0, at - 150));
    }
  }, [stage, reducedMotion]);

  useLayoutEffect(() => {
    if (!active) return;
    const busy =
      stage.moves === STILL || reducedMotion ? 0 : duration(stage.moves);
    useMotion.setState({
      dealing: stage.mode === "gather" || stage.mode === "deal",
      settledAt: Date.now() + busy,
    });
  }, [stage, reducedMotion, active]);

  return stage;
}
