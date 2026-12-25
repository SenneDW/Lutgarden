import { type ReactNode, useId } from "react";
import { BookIcon, HomeIcon, MenuIcon } from "./icons";
import { ROW, SettingsPanel } from "./SettingsMenu";
import { chalkboard, outlineButton } from "./styles";
import { LeaveTableButton } from "./TableBits";
import { useCountUp } from "./useCountUp";

/** Pieces of the HUD every game uses: text helpers, the beer mat and the phone menu. */

export function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Annie", "Annie en Janine", "Annie, Janine en Lilianne". */
export function joinNames(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} en ${list.at(-1)}`;
}

export function cardsWord(count: number, word = "kaart"): string {
  return `${count} ${count === 1 ? word : `${word}en`}`;
}

/** Three dots that take turns, while someone is busy. */
export function Dots() {
  return (
    <span className="thinking-dots" aria-hidden="true">
      <span>.</span>
      <span>.</span>
      <span>.</span>
    </span>
  );
}

/** Names up to here fit next to each other on a phone in the sign lettering. */
const SHORT_NAME = 9;

/**
 * The name on the tag at a player's seat. A long name gets the narrower text font, so it stays
 * clear of the sign in the corner; only a wide screen has room for the sign lettering. On a phone
 * the tags sit close together, and a name that is still too long is cut short.
 */
export function SeatName({ name }: { name: string }) {
  const long = name.length > SHORT_NAME;
  return (
    <span
      className={`block text-[15px] leading-tight sm:text-lg ${long ? "-mx-1.5 max-w-[23vw] truncate font-body font-bold sm:mx-0 sm:max-w-none xl:font-chalk xl:font-normal" : "font-chalk"}`}
    >
      {name}
    </span>
  );
}

export function Total({ score, points }: { score: number; points: number }) {
  return <>{useCountUp(score, score - points)}</>;
}

/** Tally marks for the rounds played, in groups of five, as scratched on a beer mat. */
export function Tally({ count }: { count: number }) {
  const shown = Math.min(count, 20);
  const groups = Math.ceil(shown / 5);
  const lines: ReactNode[] = [];
  for (let i = 0; i < shown; i++) {
    const x = Math.floor(i / 5) * 27 + 3;
    const k = i % 5;
    lines.push(
      k < 4 ? (
        <line
          key={i}
          x1={x + k * 5}
          y1={4 + (k % 2)}
          x2={x + k * 5 + 1}
          y2={19}
        />
      ) : (
        <line key={i} x1={x - 3} y1={15} x2={x + 19} y2={7} />
      ),
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${groups * 27} 22`}
      className="mt-1 h-4 w-auto opacity-80"
    >
      <g stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        {lines}
      </g>
    </svg>
  );
}

/**
 * One player's line on the beer mat: the name, and the score counting up to the new total. A
 * name too long for the mat is cut short, so every player keeps to one line.
 */
export function ScoreLine({ name, score }: { name: string; score: number }) {
  return (
    <>
      <span className="overflow-x-clip text-ellipsis whitespace-nowrap">
        {name}
      </span>
      <span className="text-right text-[1.2em] leading-[0.8]">
        {useCountUp(score)}
      </span>
    </>
  );
}

/** The size of the pencilled scores by number of players, so five still fit inside the print. */
export const SCORE_TEXT: Record<number, string> = {
  2: "text-[17px] sm:text-[30px]",
  3: "text-[15px] sm:text-[25px]",
  4: "text-[13px] sm:text-xl",
  5: "text-[10.5px] sm:text-[17px]",
};

/**
 * What is printed on the beer mat, in a 200 × 200 box: a double red ring with "STRAFPUNTEN"
 * curving along the top inside it, the limit along the bottom, and a diamond on either side.
 */
export function MatPrint({
  limit,
  title = "STRAFPUNTEN",
}: {
  limit: number;
  title?: string;
}) {
  // Two mats are on the page (phone and wide screen), so each needs its own path ids.
  const id = useId().replace(/[^\w-]/g, "");
  const red = "var(--color-card-red)";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 200"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        {/* Left to right over the top: the letters stand outwards from the line. */}
        <path id={`${id}-top`} d="M 30 100 A 70 70 0 0 1 170 100" />
        {/* Left to right under the bottom: the letters stand inwards, still upright. */}
        <path id={`${id}-bottom`} d="M 21 100 A 79 79 0 0 0 179 100" />
      </defs>
      <circle
        cx="100"
        cy="100"
        r="92"
        fill="none"
        stroke={red}
        strokeWidth="4"
      />
      <circle
        cx="100"
        cy="100"
        r="86"
        fill="none"
        stroke={red}
        strokeWidth="1.2"
      />
      <g fill={red} className="font-body font-bold">
        <text fontSize="13.5" letterSpacing="1.7">
          <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">
            {title}
          </textPath>
        </text>
        <text fontSize="11.5" letterSpacing="1.6">
          <textPath
            href={`#${id}-bottom`}
            startOffset="50%"
            textAnchor="middle"
          >
            TOT {limit}
          </textPath>
        </text>
        <path d="M 16.5 100 L 21 94 L 25.5 100 L 21 106 Z" />
        <path d="M 174.5 100 L 179 94 L 183.5 100 L 179 106 Z" />
      </g>
    </svg>
  );
}

/** The scores pencilled on a printed beer mat, with a tally of the rounds. */
export function BeerMat({
  players,
  round,
  limit,
  title,
  label,
  className = "",
}: {
  players: readonly { name: string; score: number }[];
  round: number;
  /** The game stops at this many points. */
  limit: number;
  /** What is counted, as printed on the mat. */
  title: string;
  /** The same in words, for who can't see the mat. */
  label: string;
  className?: string;
}) {
  const scores = players.map((p) => `${p.name} ${p.score}`).join(", ");
  return (
    <div
      role="img"
      aria-label={`${label}: ${scores}. Het spel stopt bij ${limit}.`}
      className={`relative size-24 shrink-0 animate-mat-in motion-reduce:-rotate-8 rounded-full bg-beermat bg-[radial-gradient(circle_at_38%_30%,rgb(255_255_255/0.45),transparent_62%)] text-pencil shadow-[0_3px_8px_rgb(0_0_0/0.5),inset_0_0_0_1.5px_rgb(110_80_40/0.28),inset_0_-3px_6px_rgb(110_80_40/0.12)] [animation-delay:200ms] sm:size-44 ${className}`}
    >
      <MatPrint limit={limit} title={title} />
      <div className="absolute inset-x-[19%] top-[28%] bottom-[21%] flex flex-col items-center justify-center">
        <p
          className={`grid max-w-full grid-cols-[minmax(0,auto)_auto] items-baseline gap-x-1.5 font-pencil leading-[0.95] tabular-nums sm:gap-x-2.5 ${SCORE_TEXT[players.length] ?? SCORE_TEXT[4]}`}
        >
          {players.map((p) => (
            <ScoreLine key={p.name} name={p.name} score={p.score} />
          ))}
        </p>
        <div className="hidden sm:block">
          <Tally count={round} />
        </div>
      </div>
    </div>
  );
}

/**
 * Where the score card goes after a round: at the bottom in the middle, over the table, apart
 * from the rest. Between the score board and the beer mat it can so use the whole height of a
 * low screen; a card that is taller still scrolls.
 */
export const scoreCardPlace =
  "absolute inset-x-0 bottom-[env(safe-area-inset-bottom)] mx-auto max-h-[calc(100dvh-9rem)] max-w-sm overflow-y-auto sm:max-h-[calc(100dvh-3rem)]";

const MENU_ROW = `${ROW} justify-start font-body text-[15px] font-bold`;

/**
 * On a phone the home, rules and settings buttons fold into one menu button, so the score
 * board and the table keep their room. The settings sit in the menu itself.
 */
export function PhoneMenu({
  together,
  onHome,
  onOpenRules,
}: {
  together: boolean;
  onHome: () => void;
  onOpenRules: () => void;
}) {
  const id = useId();
  const close = () => document.getElementById(id)?.hidePopover();

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label="Menu"
        title="Menu"
        className={`${outlineButton} px-3`}
      >
        <MenuIcon />
      </button>
      <div
        id={id}
        popover="auto"
        className={`${chalkboard} pointer-events-auto fixed inset-auto top-16 right-3 m-0 max-h-[calc(100dvh-5rem)] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto border-[5px] p-3 text-chalk`}
      >
        <nav aria-label="Spel">
          {together ? (
            <LeaveTableButton rowClassName={MENU_ROW} />
          ) : (
            <button
              type="button"
              onClick={() => {
                close();
                onHome();
              }}
              className={MENU_ROW}
            >
              <HomeIcon />
              Hoofdmenu
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              close();
              onOpenRules();
            }}
            className={MENU_ROW}
          >
            <BookIcon />
            Spelregels
          </button>
        </nav>
        <div className="mt-2 border-t-2 border-chalk/25 pt-2">
          <p className="px-2 pb-1 font-chalk text-xl">Instellingen</p>
          <SettingsPanel />
        </div>
      </div>
    </>
  );
}

/**
 * How a note about an earlier move looks: on a phone only the newest shows; the rest of this
 * round is a little faded, and the round before more, so the newest stand out.
 */
export function noteFade(
  index: number,
  count: number,
  players: number,
): string {
  if (index === count - 1) return "";
  return index < count - players
    ? "hidden opacity-60 sm:block"
    : "hidden opacity-80 sm:block";
}
