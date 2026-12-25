import type { GameView } from "@lutgarden/wippen";
import { useMotion } from "../../game/motion";
import { useTables } from "../../game/tables";
import { useWippen } from "../../game/wippen/store";
import { useBuildSpots, useSeatSpots } from "../../scene/seatSpots";
import { cardsWord } from "../HudBits";
import { chairNote } from "../TableBits";
import { buildName, wipsWord } from "./sentences";

/** Whoever just emptied the pot, or null. Not when you come back to a game: that was before. */
export function useWip(): { player: number; turn: number } | null {
  const view = useWippen((s) => s.view);
  const last = useWippen((s) => s.recent.at(-1));
  const dealing = useMotion((s) => s.dealing);
  if (dealing || !last?.move.wip || last.turn !== view.turn) return null;
  return { player: last.move.player, turn: last.turn };
}

/**
 * A name tag at every other player's seat: the name, the cards in their hand and their wips. It
 * hops when they empty the pot.
 */
export function SeatTags({ view }: { view: GameView }) {
  const remote = useWippen((s) => s.remote);
  const chairs = useTables((s) => s.table?.chairs);
  const spots = useSeatSpots((s) => s.spots);
  const dealing = useMotion((s) => s.dealing);
  const wip = useWip();
  const inPlay = view.phase === "playing";
  return (
    <ul aria-label="Aan tafel" className="absolute inset-0">
      {view.players.map((p, i) => {
        const spot = spots[i];
        if (i === view.me || !spot) return null;
        const turn = inPlay && !dealing && view.current === i;
        const away = remote ? chairNote(chairs?.[i]) : null;
        return (
          <li
            key={p.name}
            aria-current={turn ? "true" : undefined}
            style={{ left: spot.x, top: spot.y }}
            className="absolute -translate-x-1/2 -translate-y-1/2 animate-fade-in text-center whitespace-nowrap"
          >
            <div
              className={`rounded-md border-2 px-2.5 py-0.5 shadow-[0_2px_6px_rgb(0_0_0/0.45)] transition-colors motion-reduce:transition-none ${
                turn
                  ? "border-beermat bg-beermat text-maroon"
                  : "border-chalk/60 bg-chalkboard text-chalk"
              } ${wip?.player === i ? "animate-hop" : ""}`}
            >
              <span className="block font-chalk text-[15px] leading-tight sm:text-lg">
                {p.name}
              </span>
              {inPlay && (
                <span className="block text-[11px] leading-tight opacity-85 sm:text-xs">
                  {cardsWord(p.hand.length)}
                  {p.wips.length > 0 && ` · ${wipsWord(p.wips.length)}`}
                </span>
              )}
              {away && (
                <span className="block text-[11px] leading-tight italic opacity-85 sm:text-xs">
                  {away}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** What every build in the pot is worth, just below it; your own builds have a cream tag. */
export function BuildTags({ view }: { view: GameView }) {
  const spots = useBuildSpots((s) => s.spots);
  const dealing = useMotion((s) => s.dealing);
  if (dealing || view.phase !== "playing") return null;
  return (
    <ul aria-label="Bouwen in de pot" className="absolute inset-0">
      {view.pot.map(({ spot, build }) => {
        const at = spots[spot];
        if (!build || !at) return null;
        const mine = build.owner === view.me;
        const owner = mine ? "jij" : view.players[build.owner]?.name;
        return (
          <li
            key={`${spot}-${build.value}-${build.double}`}
            aria-label={`${buildName(build)}, van ${owner}`}
            style={{ left: at.x, top: at.y }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 animate-fade-in rounded-full border-2 px-2 text-center font-chalk text-[13px] leading-snug whitespace-nowrap shadow-[0_2px_5px_rgb(0_0_0/0.45)] [animation-delay:500ms] sm:text-base ${
              mine
                ? "border-maroon bg-beermat text-maroon"
                : "border-chalk/70 bg-chalkboard text-chalk"
            }`}
          >
            {build.double ? `dubbel ${build.value}` : build.value}
          </li>
        );
      })}
    </ul>
  );
}

/** "Wip!" over the empty pot, for a moment, once the cards are on their pile. */
export function WipMoment({ view }: { view: GameView }) {
  const wip = useWip();
  if (!wip) return null;
  const mine = wip.player === view.me;
  const name = view.players[wip.player]?.name;
  return (
    <div
      key={wip.turn}
      aria-live="polite"
      className="absolute inset-x-0 top-[38%] flex justify-center sm:top-[30%]"
    >
      <p className="animate-wip text-center font-chalk text-chalk [text-shadow:0_3px_10px_rgb(0_0_0/0.75)]">
        <span className="block text-7xl leading-none sm:text-8xl">Wip!</span>
        <span className="mt-1 block text-lg sm:text-2xl">
          {mine ? "Jij maakt de pot leeg" : `${name} maakt de pot leeg`}: 1 punt
        </span>
      </p>
    </div>
  );
}
