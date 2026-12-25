import type { GameView } from "@lutgarden/koehandel";
import { purseText } from "../../game/koehandel/purse";
import { useKoehandel } from "../../game/koehandel/store";
import { useMotion } from "../../game/motion";
import { useHard } from "../../game/store";
import { useTables } from "../../game/tables";
import { useSeatSpots } from "../../scene/seatSpots";
import { chairNote } from "../TableBits";
import { cardsWord } from "./sentences";

/** What a player is doing in the auction or trade that is going on. */
export function roleOf(view: GameView, player: number): string | null {
  const { auction, trade } = view;
  if (auction) {
    const { auctioneer, payment, high, passed, exposed } = auction;
    if (payment?.from === player) return "betaalt";
    if (high?.player === player) return `biedt ${high.amount}`;
    if (auctioneer === player) return "veilt";
    if (passed[player]) return "past";
    if (exposed.includes(player)) return "kon niet betalen";
  }
  if (trade?.from === player) {
    return trade.offer.length > 0
      ? `legt ${cardsWord(trade.offer.length)}`
      : "biedt opnieuw";
  }
  return null;
}

/**
 * A name tag at every other player's seat: what they are doing now, how many money cards they
 * hold and, with help on, how much that could be. Whoever has to act gets a cream tag.
 */
export function SeatTags({ view }: { view: GameView }) {
  const chairs = useTables((s) => s.table?.chairs);
  const remote = useKoehandel((s) => s.remote);
  const spots = useSeatSpots((s) => s.spots);
  const dealing = useMotion((s) => s.dealing);
  const hard = useHard();
  const inPlay = view.phase === "playing";
  return (
    <ul aria-label="Aan tafel" className="absolute inset-0">
      {view.players.map((p, i) => {
        const spot = spots[i];
        if (i === view.me || !spot) return null;
        const turn = inPlay && !dealing && view.current === i;
        const role = inPlay ? roleOf(view, i) : null;
        const purse = purseText(p.estimate, hard);
        const away = remote ? chairNote(chairs?.[i]) : null;
        const passed = view.auction?.passed[i] === true;
        return (
          <li
            key={p.name}
            aria-current={turn ? "true" : undefined}
            style={{ left: spot.x, top: spot.y }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 animate-fade-in rounded-md border-2 px-2.5 py-0.5 text-center whitespace-nowrap shadow-[0_2px_6px_rgb(0_0_0/0.45)] transition-colors motion-reduce:transition-none ${
              turn
                ? "border-beermat bg-beermat text-maroon"
                : `border-chalk/60 bg-chalkboard ${passed ? "text-chalk/60" : "text-chalk"}`
            }`}
          >
            <span className="block font-chalk text-[15px] leading-tight sm:text-lg">
              {p.name}
            </span>
            {role && (
              <span className="block text-xs leading-tight font-bold sm:text-sm">
                {role}
              </span>
            )}
            {inPlay && (
              <span className="block text-[11px] leading-tight opacity-85 sm:text-xs">
                {cardsWord(p.money.length)}
                {purse && ` · ${purse}`}
              </span>
            )}
            {away && (
              <span className="block text-[11px] leading-tight italic opacity-85 sm:text-xs">
                {away}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
