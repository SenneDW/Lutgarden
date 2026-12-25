import { memo, useMemo } from "react";
import {
  type Choreography,
  deal,
  deckLayout,
  duration,
  gather,
  STILL,
  turn,
} from "../game/choreography";
import { layout, stackPose, tableShape } from "../game/layout";
import { Card3D } from "./Card3D";
import { type Fan, HomeFans } from "./HomeFan";
import { JOKERS_AND_TWOS, QUEENS, type TableSource } from "./tableSource";
import { type StageRules, useStage } from "./useStage";

const FANS: readonly Fan[] = [{ faces: QUEENS }, { faces: JOKERS_AND_TWOS }];

/** The deck of Lutgarde and Presidenten: on the home screen, or a whole game. */
export const PlayingCards = memo(function PlayingCards({
  home,
  active,
  narrow,
  source,
}: {
  home: boolean;
  /** The table is set for one of these two games. */
  active: boolean;
  narrow: boolean;
  source: TableSource;
}) {
  const { view, dealId, selected, toggleCard, play, handSort } = source;
  const shape = tableShape(narrow);
  const rules = useMemo(
    (): StageRules<TableSource["view"], Choreography> => ({
      gather: (v) => gather(v, handSort),
      deal: (v) => deal(v, shape, handSort),
      turn: (before, after) => turn(before, after, shape),
    }),
    [shape, handSort],
  );
  const stage = useStage({ home, active, view, dealId, rules });

  const onDeck = stage.mode === "home" || stage.mode === "gather";
  const poses = useMemo(
    () =>
      onDeck
        ? deckLayout(stage.view, shape, handSort)
        : layout(stage.view, narrow, handSort),
    [onDeck, stage.view, shape, narrow, handSort],
  );
  const playing = stage.mode === "play";
  const none = new Set<string>();
  const selectable = playing ? source.selectable : none;
  const raised = playing ? source.raised : none;
  const dimmed = playing ? source.dimmed : none;
  const topOfDiscardPile = view.discardPile.at(-1)?.id;
  const fan = FANS.findIndex((f) => f.faces === source.homeFaces);

  return (
    <>
      {[...poses].map(([id, pose]) => {
        const picked = playing && selected.includes(id);
        let onSelect: (() => void) | undefined;
        if (picked || selectable.has(id)) {
          onSelect = () => toggleCard(id);
        } else if (playing && selected.length > 0 && id === topOfDiscardPile) {
          // Clicking the discard pile puts the chosen cards on it.
          onSelect = () => play();
        }
        return (
          <Card3D
            key={id}
            pose={pose}
            initial={stage.moves.initial.get(id)}
            delay={stage.moves.delays.get(id) ?? 0}
            path={stage.moves.paths.get(id)}
            onSelect={onSelect}
            picked={picked}
            raised={!picked && raised.has(id)}
            dimmed={!picked && dimmed.has(id)}
            // While the deck waits for its game, the cards of both fans lie on top of it.
            buried={!active && stage.mode === "home"}
          />
        );
      })}
      {stage.fan && (
        <HomeFans
          shape={shape}
          fans={FANS}
          shown={stage.mode === "gather" || !active ? null : fan}
          deckTop={(i) => stackPose(shape, poses.size + i, null)}
          after={stage.moves === STILL ? 350 : duration(stage.moves)}
        />
      )}
    </>
  );
});
