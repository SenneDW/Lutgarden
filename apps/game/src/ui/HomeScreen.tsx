import { useEffect, useRef, useState } from "react";
import { type GameId, useHub } from "../game/hub";
import { useKoehandel } from "../game/koehandel/store";
import { usePresidenten } from "../game/presidenten/store";
import { useGame } from "../game/store";
import { TABLES_URL } from "../game/tables";
import { useWippen } from "../game/wippen/store";
import { useReducedMotion } from "../scene/useReducedMotion";
import { ChalkRule, HangingBoard } from "./HangingBoard";
import { Beta } from "./home/Beta";
import { BoxInFront, GameWelcome } from "./home/GameWelcome";
import { useShelfGames } from "./home/games";
import { Hub } from "./home/Hub";
import { PlaceLink } from "./home/PlaceLink";
import type { PlayOptions } from "./home/PlayWith";
import { WALL } from "./home/wall";
import { WELCOMES } from "./home/welcomes";
import { SettingsMenu } from "./SettingsMenu";
import { SoundButton } from "./SoundButton";
import { TogetherPanel } from "./TogetherPanel";

/** Whether the board hung here before: then you come back from a game. */
let returning = false;

/** How long the wall takes to make way for the table before the game starts. */
const LEAVE_MS = 280;

/** The way back to every game of the café, in the corner of a game's page. */
function OtherGames({ onOpenHub }: { onOpenHub: () => void }) {
  return (
    <PlaceLink
      href="/"
      onOpen={onOpenHub}
      className="group -ml-2 flex min-h-10 w-fit items-center gap-1.5 rounded-sm px-2 font-body text-[15px] font-bold text-chalk/80 transition-colors hover:text-chalk focus-visible:outline-2 focus-visible:outline-chalk"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m15 5-7 7 7 7" />
      </svg>
      Andere spellen
    </PlaceLink>
  );
}

/**
 * The start screen. At the hub that is the shelf with every game of the café, behind the bar; at
 * a game's own address its box, in front of the same wall, with a welcome. Playing together can
 * be opened from both. The table with its mat only shows once the wall goes up and you play.
 */
export function HomeScreen({
  onOpenRules,
  onOpenPrivacy,
}: {
  onOpenRules: () => void;
  onOpenPrivacy: () => void;
}) {
  const hub = useHub();
  const { menu } = hub;
  // Without a table server there is no playing together, also not from an invitation.
  const panel = hub.panel === "together" && !TABLES_URL ? "menu" : hub.panel;
  const games = useShelfGames();
  const startLutgarde = useGame((s) => s.startGame);
  const startPresidenten = usePresidenten((s) => s.startGame);
  const startKoehandel = useKoehandel((s) => s.startGame);
  const startWippen = useWippen((s) => s.startGame);
  const reducedMotion = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const [hasCode, setHasCode] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const title = useRef<HTMLHeadingElement>(null);
  const together = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const before = useRef({ menu, panel });

  // Back from a game, whose buttons are gone: the focus starts at the title.
  useEffect(() => {
    if (returning && document.activeElement === document.body)
      title.current?.focus();
    returning = true;
  }, []);

  // Moving through the café keeps the focus where you were: on the title of what you opened, or
  // on what you opened the last panel or menu with.
  useEffect(() => {
    if (panel === "together") title.current?.focus();
    const from = before.current;
    before.current = { menu, panel };
    if ((from.menu === menu && from.panel === panel) || panel !== "menu") {
      return;
    }
    // Gone somewhere else while the wall was going up: let it down again.
    clearTimeout(timer.current);
    setLeaving(false);
    if (from.panel === "together") together.current?.focus();
    else if (menu) title.current?.focus();
    else {
      // The shelves measure their room first; right after that the boxes are on them.
      const box = `[data-game="${from.menu}"]`;
      const find = () => list.current?.querySelector<HTMLElement>(box)?.focus();
      const soon = setTimeout(find);
      return () => clearTimeout(soon);
    }
  }, [menu, panel]);

  /** Starts the game once the wall is out of the way. */
  const leave = (go: () => void) => {
    if (leaving) return;
    if (reducedMotion) {
      go();
      return;
    }
    setLeaving(true);
    timer.current = setTimeout(go, LEAVE_MS);
  };
  /** The game you were playing: from its menu, or straight from the bar. */
  const resume = (game: GameId) =>
    leave(() => {
      // From the bar you pass its menu, so back leads there, as from any game.
      if (!menu) hub.openMenu(game);
      if (game === "presidenten") startPresidenten(null);
      else if (game === "koehandel") startKoehandel(null);
      else if (game === "wippen") startWippen(null);
      else startLutgarde(null);
    });
  const play = (names: readonly string[], { strength, quick }: PlayOptions) =>
    leave(() => {
      if (menu === "koehandel") startKoehandel(names, quick);
      else if (menu === "wippen") startWippen(names);
      else if (menu === "presidenten") startPresidenten(names);
      else startLutgarde(names, strength);
    });

  const atHub = menu === null && panel === "menu";
  if (atHub) {
    return (
      <Hub
        games={games}
        together={TABLES_URL !== null}
        leaving={leaving}
        titleRef={title}
        listRef={list}
        togetherRef={together}
        hadCode={hasCode}
        onLay={(game) => hub.setGame(game.id)}
        onOpen={(game) => hub.openMenu(game.id)}
        onResume={(game) => resume(game.id)}
        onTogether={(withCode) => {
          setHasCode(withCode);
          hub.openPanel("together");
        }}
        onCode={hub.openInvitation}
      />
    );
  }

  const game = games.find(({ id }) => id === menu);

  return (
    <div
      className={`absolute inset-0 flex flex-col overflow-x-hidden overflow-y-auto px-4 pt-3 pb-3 [scrollbar-color:#8a5a33_transparent] [scrollbar-width:thin] sm:px-9 sm:pt-4 ${WALL} ${leaving ? "pointer-events-none animate-lift-away" : "animate-fade-in"}`}
    >
      <header className="flex min-h-11 shrink-0 items-center justify-between gap-2">
        {game && panel === "menu" ? (
          <OtherGames onOpenHub={hub.openHub} />
        ) : (
          <span />
        )}
        <div className="flex gap-1.5 sm:gap-2">
          <SoundButton short />
          <SettingsMenu className="max-sm:px-2.5" />
        </div>
      </header>
      {/* Margins instead of centring: what is too high for the screen can still be scrolled to. */}
      <div className="my-auto py-4 low:py-2">
        {game && panel === "menu" ? (
          <GameWelcome
            key={game.id}
            game={game}
            welcome={WELCOMES[game.id]}
            titleRef={title}
            togetherRef={together}
            onResume={() => resume(game.id)}
            onPlay={play}
            onTogether={() => {
              setHasCode(false);
              hub.openPanel("together");
            }}
            onOpenRules={onOpenRules}
          />
        ) : (
          <div className="mx-auto flex max-w-[70rem] items-center justify-center gap-x-14 lg:gap-x-20">
            {/* The box stays in sight while you open a table, where there is room next to the sign. */}
            {game && (
              <div className="max-md:hidden">
                <BoxInFront game={game} />
              </div>
            )}
            <HangingBoard labelledBy="home-title">
              <h1
                id="home-title"
                ref={title}
                tabIndex={-1}
                className="font-chalk text-4xl leading-tight text-chalk outline-none sm:text-5xl sm:short:text-4xl"
              >
                Samen spelen
              </h1>
              <ChalkRule />
              <TogetherPanel
                codeFirst={hasCode}
                onBack={hub.closePanel}
                onOpenPrivacy={onOpenPrivacy}
              />
            </HangingBoard>
          </div>
        )}
      </div>
      <p className="shrink-0 text-center text-xs text-cream/60 lg:text-right">
        <Beta className="mr-2" />
        Je spel wordt bewaard in deze browser.
      </p>
    </div>
  );
}
