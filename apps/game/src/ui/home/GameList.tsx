import type { GameId } from "@lutgarden/table";
import { useMemo } from "react";
import { GAME_NAMES, GAMES, gamePath } from "../../game/hub";
import { GRANDMOTHERS, type Grandmother } from "../../game/opponents";
import {
  GAME_INTROS,
  type GameStatus,
  playersLine,
  useGameStatuses,
} from "./games";
import { PlaceLink } from "./PlaceLink";

/**
 * Where each of the three cards lies: fanned a little, and wider when you point at the game (not
 * on a phone, where the text is close).
 */
const FAN = [
  "-translate-x-5 translate-y-1 -rotate-[14deg] sm:group-hover:-translate-x-7 sm:group-hover:-rotate-[20deg] sm:group-focus-visible:-translate-x-7 sm:group-focus-visible:-rotate-[20deg]",
  "-translate-y-0.5 -rotate-2 sm:group-hover:-translate-y-1.5 sm:group-focus-visible:-translate-y-1.5",
  "translate-x-5 translate-y-1 rotate-[11deg] sm:group-hover:translate-x-7 sm:group-hover:rotate-[17deg] sm:group-focus-visible:translate-x-7 sm:group-focus-visible:rotate-[17deg]",
];

/** The game's cards; with a note on them when your last game still lies there. */
function CardFan({ game, waiting }: { game: GameId; waiting: boolean }) {
  const cards = useMemo(() => GAME_INTROS[game].cards(), [game]);
  return (
    <span
      aria-hidden="true"
      className="relative flex h-16 w-20 shrink-0 items-center justify-center sm:h-20 sm:w-24"
    >
      {cards.map((src, i) => (
        <img
          key={src.slice(-80)}
          src={src}
          alt=""
          className={`absolute h-14 w-auto sm:h-[4.25rem] rounded-[4px] shadow-[0_2px_4px_rgb(0_0_0/0.5)] transition-transform duration-300 ease-out motion-reduce:transition-none ${FAN[i]}`}
        />
      ))}
      {waiting && (
        <span className="absolute bottom-0.5 -rotate-3 rounded-[2px] bg-beermat px-1.5 pt-0.5 pb-1 font-pencil text-[19px] leading-none whitespace-nowrap text-pencil shadow-[0_1px_3px_rgb(0_0_0/0.6)]">
          speel verder
        </span>
      )}
    </span>
  );
}

function beatenLine(beaten: number): string {
  if (beaten === 0) return "nog geen oma verslagen";
  if (beaten === GRANDMOTHERS.length) return "alle vier de oma's verslagen";
  return `${beaten} van de ${GRANDMOTHERS.length} oma's verslagen`;
}

/**
 * The grandmothers you beat, tallied in chalk as on the back of a beer mat: one stroke for each
 * of the four, faint while she is still to beat.
 */
function Tally({ beaten }: { beaten: readonly Grandmother[] }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <svg
        aria-hidden="true"
        viewBox="0 0 34 18"
        className="h-4 w-auto"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
      >
        {GRANDMOTHERS.map((name, i) => (
          <path
            key={name}
            d={`M${6 + i * 7.4} ${2.5 + (i % 2)}l${-1.6 + (i % 3) * 0.7} ${12.5 - (i % 2)}`}
            opacity={i < beaten.length ? 1 : 0.28}
          />
        ))}
      </svg>
      {beatenLine(beaten.length)}
    </span>
  );
}

/** One game on the board: its cards, its name and what it is, as one big link to its menu. */
function GameRow({
  game,
  status,
  onLook,
  onOpen,
}: {
  game: GameId;
  status: GameStatus;
  onLook: () => void;
  onOpen: () => void;
}) {
  return (
    <PlaceLink
      href={gamePath(game)}
      data-game={game}
      onOpen={onOpen}
      onPointerEnter={onLook}
      onFocus={onLook}
      className="group pointer-events-auto relative flex items-center gap-3 rounded-md px-2 py-3 sm:gap-4 text-left transition-colors hover:bg-chalk/10 focus-visible:bg-chalk/10 focus-visible:outline-2 focus-visible:outline-chalk short:py-2"
    >
      <CardFan game={game} waiting={status.resume !== null} />
      <span className="min-w-0 flex-1">
        <span className="block font-chalk text-[28px] leading-tight text-chalk">
          {GAME_NAMES[game]}
        </span>
        <span className="mt-0.5 block font-body text-[15px] leading-snug text-chalk/85 text-pretty">
          {GAME_INTROS[game].line}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 font-body text-[13px] text-chalk/70">
          <span className="whitespace-nowrap">{playersLine(game)}</span>
          <Tally beaten={status.beaten} />
        </span>
        {status.resume && (
          <span className="sr-only">Je kan je laatste spel verder spelen.</span>
        )}
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="hidden size-5 shrink-0 text-chalk/50 transition group-hover:translate-x-1 group-hover:text-chalk group-focus-visible:text-chalk motion-reduce:transition-none sm:block"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m9 5 7 7-7 7" />
      </svg>
    </PlaceLink>
  );
}

/**
 * The games of the café, one under the other like the dishes on a chalkboard. Pointing at a game
 * lays its cards on the table behind the board; choosing it opens its menu.
 */
export function GameList({
  onLook,
  onOpen,
}: {
  onLook: (game: GameId) => void;
  onOpen: (game: GameId) => void;
}) {
  const statuses = useGameStatuses();
  return (
    <ul className="-mx-2 divide-y-2 divide-dashed divide-chalk/15">
      {GAMES.map((game) => (
        <li key={game}>
          <GameRow
            game={game}
            status={statuses[game]}
            onLook={() => onLook(game)}
            onOpen={() => onOpen(game)}
          />
        </li>
      ))}
    </ul>
  );
}
