import type { GameId } from "@lutgarden/table";
import type { ComponentProps, ReactNode, Ref } from "react";
import type { Grandmother } from "../../game/opponents";
import { TABLES_URL } from "../../game/tables";
import { useMedia } from "../../scene/useMedia";
import { chalkLink } from "../HangingBoard";
import { primaryButton } from "../styles";
import { StandingBox } from "./GameBox";
import { PlayWith } from "./PlayWith";
import type { ShelfGame } from "./shelves";
import { tasteImage } from "./tasteCards";
import { WallShelf } from "./WallShelf";
import type { ShortRule, Welcome } from "./welcomes";

const shade = "[text-shadow:0_1px_3px_rgb(0_0_0/0.8)]";
/** The one you should press: larger than the buttons next to it. */
const mainButton = `${primaryButton} min-h-12! px-7! text-lg!`;

/** The box of the game, taken off the shelf and put in front of you. */
export function BoxInFront({ game }: { game: ShelfGame }) {
  const wide = useMedia("(min-width: 64rem) and (min-height: 760px)");
  const middle = useMedia("(min-width: 48rem) and (min-height: 481px)");
  let box = { width: 138, height: 196 };
  if (wide) box = { width: 340, height: 482 };
  else if (middle) box = { width: 264, height: 374 };
  return (
    <div className="relative mr-[calc(9%+0.5rem)] shrink-0 animate-pop-in pb-4">
      <WallShelf
        scale={box.width / 340}
        top={box.height}
        left={-34}
        right={354}
        lean={{ left: 29, right: 44 }}
        back={7.5}
        boxes={[{ x: 0, width: 340 }]}
        brackets={[34, 260]}
        lamp={0.85}
      />
      <StandingBox game={game} box={box} />
    </div>
  );
}

/** Cards held like a small hand; the more there are, the closer together. */
function Hand({ cards }: Pick<ShortRule, "cards">) {
  const middle = (cards.length - 1) / 2;
  const overlap = cards.length > 3 ? 30 : 24;
  return (
    <span
      className="flex shrink-0 justify-center"
      style={{ paddingLeft: overlap }}
    >
      {cards.map((card, i) => (
        <img
          // biome-ignore lint/suspicious/noArrayIndexKey: the hand never changes, and the same card can be in it twice.
          key={i}
          src={tasteImage(card)}
          alt=""
          draggable={false}
          className="w-11 max-w-none rounded-[4px] shadow-[0_2px_5px_rgb(0_0_0/0.4)]"
          style={{
            marginLeft: -overlap,
            transform: `translateY(${Math.abs(i - middle) * 2}px) rotate(${(i - middle) * 6}deg)`,
          }}
        />
      ))}
    </span>
  );
}

/** The cards of a rule: what lies there, and what you do with it. */
function Shown({ from, cards }: Pick<ShortRule, "from" | "cards">) {
  return (
    <span
      aria-hidden="true"
      className="flex h-[4.25rem] items-center gap-2 text-maroon"
    >
      {from && (
        <>
          <Hand cards={from} />
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 12h15m-6-7 7 7-7 7" />
          </svg>
        </>
      )}
      <Hand cards={cards} />
    </span>
  );
}

/** The rules in short on one sheet of paper: enough to start, and the way to the rest. */
function ShortRules({
  rules,
  onOpenRules,
}: Pick<Welcome, "rules"> & { onOpenRules: () => void }) {
  return (
    <section
      aria-label="De regels in het kort"
      className="animate-rise-in rounded-[3px] bg-card px-4 pt-3.5 pb-1.5 text-ink shadow-[0_3px_8px_rgb(0_0_0/0.45)] sm:px-5"
    >
      <div className="grid gap-x-6 gap-y-4 lg:grid-cols-3">
        {rules.map((rule) => (
          <div key={rule.heading}>
            <h2 className="font-chalk text-lg leading-tight text-maroon">
              {rule.heading}
            </h2>
            <div className="mt-1.5 max-lg:flex max-lg:flex-col sm:max-lg:flex-row sm:max-lg:items-center sm:max-lg:gap-4">
              <span className="shrink-0 sm:max-lg:w-40">
                <Shown from={rule.from} cards={rule.cards} />
              </span>
              <p className="mt-1.5 font-body text-[15px] leading-snug text-pretty">
                {rule.text}
              </p>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onOpenRules}
        className="mt-1 -ml-2 inline-flex min-h-10 items-center rounded-sm px-2 font-body text-[15px] font-bold text-maroon underline underline-offset-4 hover:text-card-red focus-visible:outline-2 focus-visible:outline-maroon"
      >
        Alle spelregels
      </button>
    </section>
  );
}

function Quote({ by, children }: { by: Grandmother; children: ReactNode }) {
  return (
    <p
      className={`mt-2 font-body text-[17px] leading-snug text-cream text-pretty sm:text-[21px] ${shade}`}
    >
      <span className="italic">“{children}”</span>{" "}
      <span className="whitespace-nowrap text-cream/80">— {by}</span>
    </p>
  );
}

/**
 * The page of one game: its box in front of you, a grandmother who keeps a chair free, and the
 * rules in short. You start from here in one press; the table with its mat only comes once you play.
 */
export function GameWelcome({
  game,
  welcome,
  titleRef,
  togetherRef,
  onResume,
  onPlay,
  onTogether,
  onOpenRules,
}: {
  game: ShelfGame<GameId>;
  welcome: Welcome;
  titleRef: Ref<HTMLHeadingElement>;
  togetherRef: Ref<HTMLButtonElement>;
  onResume: () => void;
  onPlay: ComponentProps<typeof PlayWith>["onPlay"];
  onTogether: () => void;
  onOpenRules: () => void;
}) {
  const { resume, beaten } = game;
  return (
    <section
      aria-labelledby="home-title"
      className="mx-auto grid w-full max-w-[70rem] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 md:gap-x-14 lg:gap-x-20"
    >
      <div className="md:row-span-2 low:self-start">
        <BoxInFront game={game} />
      </div>
      <div className="md:self-end">
        <h1
          id="home-title"
          ref={titleRef}
          tabIndex={-1}
          className="font-chalk text-[clamp(1.6rem,7.4vw,2.1rem)] leading-[1.08] text-card text-balance outline-none [text-shadow:0_2px_4px_rgb(0_0_0/0.6)] md:text-[42px] lg:text-[54px] lg:short:text-[46px]"
        >
          <span className="sr-only">{game.name}: </span>
          {resume ? "Daar ben je weer!" : welcome.title}
        </h1>
        <Quote by={welcome.host}>
          {resume
            ? "We hebben je kaarten laten liggen, precies zoals ze lagen."
            : welcome.says}
        </Quote>
      </div>
      <div className="flex flex-col gap-4 max-md:col-span-2 md:self-start">
        {resume && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={onResume}
              className={`${mainButton} max-sm:w-full`}
            >
              Speel verder
            </button>
            <p className={`font-body text-base text-cream ${shade}`}>
              {resume}
            </p>
          </div>
        )}
        <PlayWith
          game={game.id}
          beaten={beaten}
          again={resume !== null}
          onPlay={onPlay}
        />
        <ShortRules rules={welcome.rules} onOpenRules={onOpenRules} />
        {TABLES_URL && (
          <p className={`font-body text-base text-cream ${shade}`}>
            Liever met vrienden?{" "}
            <button
              ref={togetherRef}
              type="button"
              onClick={onTogether}
              className={`${chalkLink} text-base! font-bold`}
            >
              Samen spelen
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
