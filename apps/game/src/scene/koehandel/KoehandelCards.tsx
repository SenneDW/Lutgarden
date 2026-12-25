import type { Animal, CardId, TradeOption } from "@lutgarden/koehandel";
import { memo, useMemo } from "react";
import { duration, STILL } from "../../game/choreography";
import {
  deal,
  gather,
  type KoehandelMoves,
  turn,
} from "../../game/koehandel/choreography";
import {
  animalStack,
  deckPose,
  koehandelLayout,
  koehandelShape,
  stackedLayout,
} from "../../game/koehandel/layout";
import { canPickMoney } from "../../game/koehandel/picking";
import { useKoehandel } from "../../game/koehandel/store";
import { type CardPose, stackPose, tableShape } from "../../game/layout";
import { Card3D } from "../Card3D";
import { type Fan, HomeFans } from "../HomeFan";
import { type StageRules, useStage } from "../useStage";

/** Four animals everyone knows, next to the deck on the home screen. */
const HOME_ANIMALS: Fan = {
  faces: (["cow", "pig", "horse", "rooster"] satisfies Animal[]).map(
    (animal) => ({ animal }),
  ),
  kind: "animal",
};

type View = Parameters<typeof koehandelLayout>[0];

const actorsOf = (moves: unknown) => (moves as Partial<KoehandelMoves>).actors;

/** The animals of the others you can offer a trade for, by card. */
function tradeTargets(view: View): Map<CardId, TradeOption> {
  const targets = new Map<CardId, TradeOption>();
  if (view.options.kind !== "choose") return targets;
  for (const option of view.options.trades) {
    for (const card of view.players[option.target]?.animals ?? []) {
      if (card.animal === option.animal) targets.set(card.id, option);
    }
  }
  return targets;
}

/** The cards of a pile that have another card right on top of them. */
function buriedIn(poses: ReadonlyMap<CardId, CardPose>): Set<CardId> {
  const tops = new Map<string, CardId>();
  const buried = new Set<CardId>();
  // The layout goes through a pile from the bottom up.
  for (const [id, { position, kind }] of poses) {
    const spot = `${kind} ${position[0]} ${position[2]}`;
    const under = tops.get(spot);
    if (under) buried.add(under);
    tops.set(spot, id);
  }
  return buried;
}

/** Koehandel's cards: the deck and the bank on the home screen, or the whole game. */
export const KoehandelCards = memo(function KoehandelCards({
  home,
  active,
  narrow,
}: {
  home: boolean;
  active: boolean;
  narrow: boolean;
}) {
  const view = useKoehandel((s) => s.view);
  const dealId = useKoehandel((s) => s.dealId);
  const selected = useKoehandel((s) => s.selected);
  const trade = useKoehandel((s) => s.trade);
  const toggleCard = useKoehandel((s) => s.toggleCard);
  const chooseTrade = useKoehandel((s) => s.chooseTrade);
  const act = useKoehandel((s) => s.act);

  const rules = useMemo((): StageRules<View, KoehandelMoves> => {
    const shapeOf = (v: View) => koehandelShape(narrow, v.players.length - 1);
    return {
      gather: (v, moves) => gather(v, actorsOf(moves)),
      deal: (v) => deal(v, shapeOf(v), narrow),
      turn: (before, after, moves) =>
        turn(before, after, shapeOf(after), actorsOf(moves)),
    };
  }, [narrow]);
  const stage = useStage({ home, active, view, dealId, rules });

  const { mode } = stage;
  const shape = koehandelShape(narrow, stage.view.players.length - 1);
  const poses = useMemo(() => {
    const at = koehandelShape(narrow, stage.view.players.length - 1);
    if (mode === "home") {
      const place = active ? "home" : "waiting";
      return stackedLayout(stage.view, at, place, narrow);
    }
    if (mode === "gather") return stackedLayout(stage.view, at, "game", narrow);
    return koehandelLayout(stage.view, at);
  }, [mode, active, stage.view, narrow]);

  const buried = useMemo(() => buriedIn(poses), [poses]);
  const playing = mode === "play";
  const picking = playing && canPickMoney(view, trade);
  const money = new Set(
    picking ? view.players[view.me]?.money.map((c) => c.id) : [],
  );
  const targets = playing ? tradeTargets(view) : new Map();
  // What you put in yourself lifts along with the animal you want.
  const mine = new Set(
    playing && trade
      ? view.players[view.me]?.animals
          .filter((c) => c.animal === trade.animal)
          .slice(-trade.stake)
          .map((c) => c.id)
      : [],
  );
  const canAuction =
    playing &&
    trade === null &&
    view.options.kind === "choose" &&
    view.options.canAuction;
  const topOfDeck = canAuction ? view.deck.at(-1) : undefined;
  const actors = actorsOf(stage.moves);
  const deckSize = animalStack(stage.view).length;

  return (
    <>
      {[...poses].map(([id, pose]) => {
        const option: TradeOption | undefined = targets.get(id);
        const chosen =
          option !== undefined &&
          trade?.target === option.target &&
          trade.animal === option.animal;
        let onSelect: (() => void) | undefined;
        if (money.has(id)) onSelect = () => toggleCard(id);
        else if (option) onSelect = () => chooseTrade(option);
        else if (id === topOfDeck) onSelect = () => act({ type: "auction" });
        return (
          <Card3D
            // The same card on the table keeps its key when it gets another id in the view.
            key={actors?.get(id) ?? id}
            pose={pose}
            initial={stage.moves.initial.get(id)}
            delay={stage.moves.delays.get(id) ?? 0}
            path={stage.moves.paths.get(id)}
            onSelect={onSelect}
            picked={money.has(id) && selected.includes(id)}
            buried={buried.has(id)}
            // Once you prepare a trade, only the animals it is about stay lifted.
            raised={
              id === topOfDeck ||
              mine.has(id) ||
              (option !== undefined && (trade === null || chosen))
            }
          />
        );
      })}
      {stage.fan && (
        <HomeFans
          shape={tableShape(narrow)}
          fans={[HOME_ANIMALS]}
          shown={mode === "gather" || !active ? null : 0}
          deckTop={(i) =>
            mode === "gather"
              ? deckPose(shape.deck, deckSize + i)
              : stackPose(tableShape(narrow), deckSize + i, null)
          }
          after={stage.moves === STILL ? 350 : duration(stage.moves)}
        />
      )}
    </>
  );
});
