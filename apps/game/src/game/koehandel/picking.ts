import type { GameView, TradeOption } from "@lutgarden/koehandel";

/** Whether a click on a money card in your hand picks it (or puts it back) right now. */
export function canPickMoney(
  view: GameView,
  trade: TradeOption | null,
): boolean {
  switch (view.options.kind) {
    case "choose":
      return trade !== null;
    case "pay":
    case "respond":
    case "reoffer":
      return true;
    default:
      return false;
  }
}
