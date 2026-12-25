import type { CardId, GameView } from "@lutgarden/wippen";
import { useMemo } from "react";
import { type TableSource, TEN_AND_ACES } from "../../scene/tableSource";
import type { TableCard, TablePicture } from "../layout";
import { useHard } from "../store";
import { fittingCards, myHand } from "./choice";
import { useWippen } from "./store";

/**
 * Wippen on the 3D table: the stock lies face down where the other games have their draw pile, the
 * pot lies open in the middle, and everyone has a pile of cards they won. The cards of the last
 * take keep their faces, so everyone sees what was taken before it is put aside.
 */
export function pictureOf(view: GameView): TablePicture {
  const { lastMove } = view;
  const taking = lastMove?.kind === "take";
  const shown = taking ? [...lastMove.taken, lastMove.card] : [];
  const leftover = lastMove?.leftover ?? null;
  let onto: CardId | undefined;
  const piles = view.players.map(({ taken, wips }, player) => {
    // What was left in the pot at the end of a round lies on top of the last take.
    const swept = leftover?.player === player ? leftover.count : 0;
    const from = taken.length - swept - shown.length;
    const mine = taking && lastMove.player === player;
    if (mine) onto = taken[from]?.id;
    return {
      cards: taken.map((c, i): TableCard => {
        const face = mine ? shown[i - from] : undefined;
        return { id: c.id, face: face ?? c.face };
      }),
      crosswise: wips,
    };
  });
  return {
    me: view.me,
    dealer: view.dealer,
    players: view.players.map(({ hand }) => ({ hand })),
    drawPile: view.stock,
    discardPile: [],
    pot: view.pot.map(({ spot, cards }) => ({ spot, cards })),
    piles,
    onto,
  };
}

export function useWippenSource(): TableSource {
  const view = useWippen((s) => s.view);
  const dealId = useWippen((s) => s.dealId);
  const choice = useWippen((s) => s.choice);
  const toggleCard = useWippen((s) => s.toggleCard);
  // Makkelijk, from your settings or the table, lifts the cards that fit your choice and greys
  // out the rest.
  const help = !useHard();

  const picture = useMemo(() => pictureOf(view), [view]);
  return useMemo(() => {
    const playing = view.phase === "playing";
    const myTurn = playing && view.current === view.me;
    const hand = myHand(view).map((c) => c.id);
    const inPot = view.pot.flatMap((s) => s.cards.map((c) => c.id));
    const selected = [...(choice.card ? [choice.card] : []), ...choice.pot];
    const fitting = myTurn && help ? fittingCards(view, choice) : null;
    // Before you choose a card only your hand says anything; the pot joins in after that.
    const judged = choice.card ? [...hand, ...inPot] : hand;
    return {
      view: picture,
      dealId,
      selected,
      // You may already choose while the others play.
      selectable: new Set<CardId>(playing ? [...hand, ...inPot] : []),
      raised: fitting ?? new Set<CardId>(),
      dimmed: new Set<CardId>(
        fitting
          ? judged.filter((id) => !fitting.has(id) && !selected.includes(id))
          : [],
      ),
      toggleCard,
      play: () => {},
      handSort: "rank",
      homeFaces: TEN_AND_ACES,
    };
  }, [view, picture, dealId, choice, help, toggleCard]);
}
