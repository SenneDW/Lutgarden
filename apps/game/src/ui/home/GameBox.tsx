import { type ReactNode, useRef } from "react";
import { GRANDMOTHERS, type Grandmother } from "../../game/opponents";
import { joinNames } from "../TableBits";
import { useCover } from "./cover";
import { PlaceLink } from "./PlaceLink";
import {
  beatenLine,
  playersRange,
  type ShelfGame,
  type ShelfPlan,
} from "./shelves";

/**
 * The grandmothers you beat, tallied as on the back of a beer mat: one stroke for each of the
 * four, from Janine to Lut, faint while she is still to beat.
 */
function Tally({
  beaten,
  always,
}: {
  beaten: readonly Grandmother[];
  /** Also on a small ticket: the strokes are then all it says about them. */
  always: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 30 18"
      // Without a stroke yet it only takes room from the words on a small ticket.
      className={`h-3.5 w-auto shrink-0 text-maroon ${always ? "" : `@max-[9.75rem]:hidden ${beaten.length === 0 ? "@max-[11rem]:hidden" : ""}`}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.8}
      strokeLinecap="round"
    >
      {GRANDMOTHERS.map((name, i) => (
        <path
          key={name}
          d={`M${5 + i * 7} ${2.5 + (i % 2)}l${-1.6 + (i % 3) * 0.7} ${12.5 - (i % 2)}`}
          opacity={beaten.includes(name) ? 1 : 0.28}
        />
      ))}
    </svg>
  );
}

/** What the ticket and the box show, said in full. */
function spoken({ seats, minutes, fromAge, beaten, resume }: ShelfGame) {
  const whom =
    beaten.length === 0
      ? "Nog geen oma verslagen."
      : `Verslagen: ${joinNames(beaten)}.`;
  const going = resume ? " Je laatste spel ligt nog klaar." : "";
  return `Vanaf ${fromAge} jaar, ${playersRange(seats).replace("–", " tot ")} spelers, ongeveer ${minutes} minuten. ${whom}${going}`;
}

/** One fact on the strip: in one line on a small box, with its unit below it on a large one. */
function Fact({
  icon,
  value,
  unit,
  short,
}: {
  icon?: ReactNode;
  value: string;
  unit: string;
  /** The unit behind the value on a small box, where the picture doesn't say it. */
  short?: string;
}) {
  return (
    <span className="flex items-center justify-center gap-[3px] in-data-big:gap-1.5">
      {icon}
      <span className="flex flex-col items-start font-body leading-none font-bold whitespace-nowrap">
        <span className="text-[13px] leading-none in-data-big:text-[clamp(1rem,7.4cqw,1.4rem)]">
          {value}
          {short && <span className="in-data-big:hidden">{short}</span>}
        </span>
        <span className="hidden text-[12px] font-medium in-data-big:block">
          {unit}
        </span>
      </span>
    </span>
  );
}

const icon =
  "h-[15px] w-auto shrink-0 in-data-big:h-[clamp(1.4rem,9cqw,1.75rem)]";

/** What is printed on the box of every real game: from which age, how many players, how long. */
function Facts({ game }: { game: ShelfGame }) {
  return (
    <span
      aria-hidden="true"
      className="relative grid h-[26px] shrink-0 grid-cols-[auto_1fr_1.25fr] items-center divide-x divide-ink/25 bg-card text-ink lining-nums in-data-big:h-[46px] in-data-big:grid-cols-3"
    >
      <span className="flex h-full items-center justify-center px-1.5">
        <span
          className="flex h-[19px] items-center rounded-full px-1.5 font-body text-[13px] leading-none font-bold text-card in-data-big:h-[34px] in-data-big:px-2.5 in-data-big:text-[clamp(1rem,7cqw,1.3rem)]"
          style={{ backgroundColor: game.colour }}
        >
          {game.fromAge}+
        </span>
      </span>
      <Fact
        value={playersRange(game.seats)}
        unit="spelers"
        icon={
          // Two pawns, one behind the other.
          <svg
            aria-hidden="true"
            viewBox="0 0 26 24"
            className={icon}
            fill="currentColor"
          >
            <path
              opacity={0.5}
              d="M18 3a4 4 0 0 1 2.6 7c.4 4 1.6 7 4.4 9.5V22h-8V3.1z"
            />
            <path d="M10 2a4.6 4.6 0 0 1 3 8.1c.4 4 1.8 7 5 9.4V22H2v-2.5c3.2-2.4 4.6-5.4 5-9.4A4.6 4.6 0 0 1 10 2z" />
          </svg>
        }
      />
      <Fact
        value={`${game.minutes}`}
        unit="minuten"
        short=" min"
        icon={
          <svg
            aria-hidden="true"
            viewBox="0 0 18 24"
            className={icon}
            fill="currentColor"
          >
            <path d="M1.5 1h15v2.6h-1.4c0 4.2-1.9 6.4-4.3 8.4 2.4 2 4.3 4.2 4.3 8.4h1.4V23h-15v-2.6h1.4c0-4.2 1.9-6.4 4.3-8.4C4.8 10 2.9 7.8 2.9 3.6H1.5zM5 3.6c0 3.9 1.9 5.6 4 7.3 2.1-1.7 4-3.4 4-7.3z" />
          </svg>
        }
      />
    </span>
  );
}

/** The ground behind the figure, in two shades of the tint of the box. */
function groundOf({ tint, ground }: ShelfGame["cover"]): string {
  const light = `color-mix(in oklab, ${tint}, white 38%)`;
  const glow = `radial-gradient(circle at 50% 46%, ${light}, transparent 62%)`;
  switch (ground) {
    case "rays":
      return `${glow}, repeating-conic-gradient(from 4deg at 50% 50%, ${light} 0 8deg, transparent 8deg 20deg)`;
    case "stripes":
      return `${glow}, repeating-linear-gradient(90deg, ${light} 0 5%, transparent 5% 12.5%)`;
    case "lozenges":
      return `${glow}, repeating-linear-gradient(60deg, ${light} 0 1px, transparent 1px 18px), repeating-linear-gradient(-60deg, ${light} 0 1px, transparent 1px 18px)`;
    case "dots":
      return `${glow}, radial-gradient(circle, ${light} 22%, transparent 25%) 0 0 / 15px 15px`;
  }
}

/** The name in thick printed letters. */
const lettering =
  "font-chalk whitespace-nowrap text-card [text-shadow:0.05em_0.07em_0_rgb(0_0_0/0.55),0_0_0.18em_rgb(0_0_0/0.45)]";

/** The front of the box: the name, someone from its cards, what you do in it, and the facts. */
function Front({ game, height }: { game: ShelfGame; height: number }) {
  const picture = useRef<HTMLSpanElement>(null);
  const src = useCover(game.cover, picture);
  const { colour, cover } = game;
  return (
    <span
      className="relative flex flex-col overflow-hidden rounded-[3px] text-center text-card"
      style={{ height, backgroundColor: colour }}
    >
      <span
        ref={picture}
        aria-hidden="true"
        className="absolute inset-x-0 top-0 bottom-[26px] in-data-big:bottom-[46px]"
        style={{
          backgroundColor: cover.tint,
          backgroundImage: groundOf(cover),
        }}
      />
      {/* The band with the name arches over the head. */}
      <span className="relative z-10 shrink-0 px-2 pt-1 pb-2 in-data-big:pt-2 in-data-big:pb-4">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
        >
          <path
            d="M0 0H100V100Q50 62 0 100Z"
            fill={colour}
            stroke="#e3c27a"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          aria-hidden="true"
          className="relative hidden font-body text-[12px] leading-none font-bold tracking-[0.22em] text-[#e3c27a] uppercase in-data-big:block"
        >
          Kaartspel
        </span>
        <span
          className={`relative block text-[clamp(1rem,12cqw,2.75rem)] leading-[1.1] ${lettering}`}
        >
          {game.name}
        </span>
      </span>
      <span aria-hidden="true" className="relative min-h-0 flex-1">
        {src && (
          <img
            src={src}
            alt=""
            draggable={false}
            className="absolute inset-x-0 -top-[7%] h-[158%] w-full max-w-none object-contain object-top animate-fade-in drop-shadow-[0_2px_5px_rgb(0_0_0/0.35)]"
          />
        )}
      </span>
      <span
        className="relative z-10 flex shrink-0 items-center justify-center px-2 pt-1 pb-1.5 font-body text-[clamp(0.8125rem,6.2cqw,1.0625rem)] leading-[1.18] text-balance"
        style={{ backgroundColor: colour, borderTop: "2px solid #e3c27a" }}
      >
        {game.line}
      </span>
      <Facts game={game} />
      {/* Cardboard under a lamp: linen, a shine, light along the lid and rubbed corners. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[3px] bg-[linear-gradient(115deg,rgb(255_255_255/0.2),transparent_32%_68%,rgb(0_0_0/0.16)),repeating-linear-gradient(0deg,rgb(0_0_0/0.02)_0_1px,transparent_1px_3px),repeating-linear-gradient(90deg,rgb(255_255_255/0.035)_0_1px,transparent_1px_3px)] shadow-[inset_0_1px_0_rgb(255_245_220/0.6),inset_1px_0_0_rgb(255_245_220/0.35),inset_-1px_0_0_rgb(0_0_0/0.3),inset_0_-2px_1px_rgb(0_0_0/0.35)]"
      />
    </span>
  );
}

/** The side of the box, seen a little from the right: it gets smaller towards the wall. */
function Side({ game }: { game: ShelfGame }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 left-full flex w-[7cqw] items-center justify-center overflow-hidden [clip-path:polygon(0_0,100%_2.5%,100%_98.8%,0_100%)] in-data-big:w-[9cqw]"
      style={{
        backgroundColor: `color-mix(in oklab, ${game.colour}, black 22%)`,
      }}
    >
      <span className="hidden font-chalk text-[1.05rem] leading-none tracking-wide whitespace-nowrap text-card/90 [writing-mode:vertical-rl] in-data-big:block">
        {game.name}
      </span>
      {/* The lid goes almost all the way back; behind it is the box itself. */}
      <span className="absolute inset-y-0 right-0 w-[16%] border-l border-black/60 bg-card/25" />
      <span className="absolute inset-0 bg-linear-to-r from-black/25 via-transparent to-black/35" />
    </span>
  );
}

/** Large enough for the print of a large box, with its units and all. */
const isBig = (box: ShelfPlan["box"]) =>
  (box.width >= 208 && box.height >= 270) || undefined;

/** The box on its own, taken off the shelf. */
export function StandingBox({
  game,
  box,
}: {
  game: ShelfGame;
  box: ShelfPlan["box"];
}) {
  return (
    <div
      data-big={isBig(box)}
      className="@container"
      style={{ width: box.width }}
    >
      <span
        aria-hidden="true"
        className="relative block w-full rounded-[3px] shadow-[6px_2px_16px_rgb(0_0_0/0.55)]"
      >
        <Side game={game} />
        <Front game={game} height={box.height} />
      </span>
      <span className="sr-only">{spoken(game)}</span>
    </div>
  );
}

/** One game on the shelf: its box, and the paper ticket on the edge of the shelf under it. */
export function GameBox({
  game,
  box,
  onLook,
  onOpen,
}: {
  game: ShelfGame;
  box: ShelfPlan["box"];
  onLook: () => void;
  onOpen: () => void;
}) {
  return (
    <PlaceLink
      href={game.href}
      data-game={game.id}
      data-big={isBig(box)}
      onOpen={onOpen}
      onPointerEnter={(event) => {
        // A finger doesn't point first: it opens the game right away.
        if (event.pointerType !== "touch") onLook();
      }}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) onLook();
      }}
      className="group @container flex flex-col items-center outline-none"
      style={{ width: box.width }}
    >
      <span className="relative block w-full rounded-[3px] shadow-[6px_2px_16px_rgb(0_0_0/0.55)] outline-offset-3 outline-chalk transition-transform duration-200 ease-out group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5 group-focus-visible:outline-3 motion-reduce:transition-none">
        <Side game={game} />
        <Front game={game} height={box.height} />
      </span>
      <span
        aria-hidden="true"
        className="relative z-10 mt-2.5 flex items-center gap-1.5 bg-card in-data-big:mt-3 px-2 pt-1 pb-1.5 font-body text-[13px] leading-[1.15] whitespace-nowrap text-ink shadow-[0_2px_4px_rgb(0_0_0/0.5)]"
      >
        <Tally beaten={game.beaten} always={game.resume !== null} />
        {game.resume ? (
          <span className="font-pencil text-[21px] leading-[15px] text-pencil">
            ligt nog klaar
          </span>
        ) : (
          beatenLine(game.beaten)
        )}
      </span>
      <span className="sr-only">{spoken(game)}</span>
    </PlaceLink>
  );
}
