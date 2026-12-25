import { type Ref, useEffect, useRef, useState } from "react";
import { SettingsMenu } from "../SettingsMenu";
import { SoundButton } from "../SoundButton";
import { outlineButton } from "../styles";
import { Bar } from "./Bar";
import { Filters } from "./Filters";
import { Shelf } from "./Shelf";
import {
  type Filter,
  filterGames,
  NO_FILTER,
  resumable,
  type ShelfGame,
} from "./shelves";

/** The wall behind the bar: dark boards in the light of the lamp. */
const WALL =
  "bg-[#2a180d] bg-[radial-gradient(ellipse_at_50%_18%,rgb(255_186_96/0.32),rgb(30_14_5/0.1)_48%,rgb(8_4_1/0.62)_100%),repeating-linear-gradient(90deg,rgb(10_4_1/0.55)_0_2px,rgb(255_210_150/0.05)_2px_4px,transparent_4px_96px)]";

/**
 * The hub: the shelf with every game of the café, and the bar in front of it with the game you
 * were playing. It shows the games it is given and knows none of them by name, so a new game
 * is one more entry in `games.ts`.
 */
export function Hub<G extends ShelfGame>({
  games,
  together,
  leaving = false,
  titleRef,
  listRef,
  togetherRef,
  hadCode,
  onLay,
  onOpen,
  onResume,
  onTogether,
  onCode,
}: {
  games: readonly G[];
  /** Whether there is a table server to play together on. */
  together: boolean;
  /** You go on with your game: the shelves make way for the table. */
  leaving?: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
  listRef?: Ref<HTMLUListElement>;
  togetherRef?: Ref<HTMLButtonElement>;
  /** You come back from filling in a code: the focus returns to that button. */
  hadCode?: boolean;
  /** Lays the cards of a game on the bar. */
  onLay: (game: G) => void;
  onOpen: (game: G) => void;
  onResume: (game: G) => void;
  /** Opens playing together; `withCode` for who has a code from someone else. */
  onTogether: (withCode: boolean) => void;
  onCode: (code: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [look, setLook] = useState<G | null>(null);
  const shown = filterGames(games, filter);
  const filtered = shown.length < games.length;
  const going = resumable(games);

  // The cards on the bar are those of the game you point at, or else of the one you can go on
  // with. Without either, the last ones stay.
  const laid = look ?? going[0];
  const lay = useRef(onLay);
  lay.current = onLay;
  // biome-ignore lint/correctness/useExhaustiveDependencies: another game, not another render.
  useEffect(() => {
    if (laid) lay.current(laid);
  }, [laid?.id]);

  return (
    <div
      className={`absolute inset-0 flex flex-col overflow-y-auto ${leaving ? "pointer-events-none" : ""}`}
    >
      <div
        className={`relative flex-1 not-low:min-h-72 low:min-h-0 overflow-x-hidden overflow-y-auto px-4 pt-3 shadow-[0_10px_18px_rgb(0_0_0/0.45)] [scrollbar-color:#8a5a33_transparent] [scrollbar-width:thin] sm:px-9 sm:pt-4 sm:short:pt-2.5 ${WALL} ${leaving ? "animate-lift-away" : "animate-fade-in"}`}
      >
        <header className="flex flex-wrap items-start justify-between gap-x-2 gap-y-3 pb-4 sm:items-center sm:gap-x-8 sm:short:pb-3">
          <div>
            <h1
              id="home-title"
              ref={titleRef}
              tabIndex={-1}
              className="font-chalk text-[40px] leading-none text-card outline-none max-[22rem]:text-[32px] [text-shadow:0_2px_4px_rgb(0_0_0/0.6)] sm:text-[52px] sm:short:text-[44px]"
            >
              Lutgarden
            </h1>
            <p className="mt-1 ml-0.5 font-body text-[17px] leading-none whitespace-nowrap text-cream italic max-[22rem]:text-[15px] sm:text-[21px] low:hidden">
              Welk spel spelen we vandaag?
            </p>
          </div>
          <div className="flex gap-1.5 sm:gap-2 lg:order-last">
            <SoundButton short />
            <SettingsMenu className="max-sm:px-2.5" />
          </div>
          <Filters games={games} value={filter} onChange={setFilter} />
        </header>
        <output className="sr-only">
          {filtered &&
            (shown.length === 1 ? "1 spel past" : `${shown.length} spellen`)}
        </output>
        {shown.length === 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center">
            <p className="font-body text-[21px] leading-none text-cream italic">
              Daar hebben we geen spel voor in het rek.
            </p>
            <button
              type="button"
              onClick={() => setFilter(NO_FILTER)}
              className={outlineButton}
            >
              Toon alle spellen
            </button>
          </div>
        )}
        <Shelf
          games={shown}
          total={games.length}
          listRef={listRef}
          onLook={setLook}
          onOpen={onOpen}
        />
      </div>
      <div className={leaving ? "animate-fade-out" : "animate-fade-in"}>
        <Bar
          going={going}
          look={look}
          together={together}
          togetherRef={togetherRef}
          hadCode={hadCode}
          onResume={onResume}
          onTogether={onTogether}
          onCode={onCode}
        />
      </div>
    </div>
  );
}
