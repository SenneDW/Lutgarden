import {
  type CardKind,
  type CardPose,
  type Face,
  homeFan,
  type TableShape,
} from "../game/layout";
import { Card3D } from "./Card3D";
import { faceKey } from "./cardTextures";
import { HOME_FAN_STEP_MS } from "./useStage";

const FAN_OUT_STEP_MS = 120;

/** The cards one game shows next to its deck on the home screen. */
export interface Fan {
  faces: readonly Face[];
  kind?: CardKind;
}

/**
 * The four cards that do something special in this game (Lutgarde's queens, Presidenten's
 * jokers and 2s, four animals), fanned out next to the deck on the home screen. Games that share a deck
 * each have their own fan: looking at the other game puts one back and brings the other out.
 * When you start, all of them go onto the deck first.
 */
export function HomeFans({
  shape,
  fans,
  shown,
  deckTop,
  after,
}: {
  shape: TableShape;
  fans: readonly Fan[];
  /** The fan that lies open; null while the cards go onto the deck. */
  shown: number | null;
  /** The pose of the i-th card on top of the deck. */
  deckTop: (index: number) => CardPose;
  /** Milliseconds before they come out of the deck, so the deck is complete first. */
  after: number;
}) {
  return fans.map(({ faces, kind }, f) => {
    const open = shown === f ? homeFan(shape, faces) : null;
    return faces.map((face, i) => {
      const onDeck = { ...deckTop(f * faces.length + i), face, kind };
      const out = open?.[i];
      return (
        <Card3D
          key={`home-${faceKey(face)}`}
          pose={out ? { ...out, kind } : onDeck}
          initial={onDeck}
          delay={
            out
              ? after + i * FAN_OUT_STEP_MS
              : (faces.length - 1 - i) * HOME_FAN_STEP_MS
          }
        />
      );
    });
  });
}
