import type { Strength } from "@lutgarden/engine";
import { useEffect, useRef, useState } from "react";
import { GAME_NAMES, type GameId, useHub } from "../game/hub";
import { useKoehandel } from "../game/koehandel/store";
import { usePresidenten } from "../game/presidenten/store";
import { useGame } from "../game/store";
import { TABLES_URL } from "../game/tables";
import { useWippen } from "../game/wippen/store";
import { useReducedMotion } from "../scene/useReducedMotion";
import { boardLayer, ChalkRule, HangingBoard } from "./HangingBoard";
import { ChooseOpponents, PickGrandmothers } from "./home/ChooseOpponents";
import { GameMenu } from "./home/GameMenu";
import { useGameStatuses, useShelfGames } from "./home/games";
import { Hub } from "./home/Hub";
import { PlaceLink } from "./home/PlaceLink";
import { SettingsMenu } from "./SettingsMenu";
import { SoundButton } from "./SoundButton";
import { TogetherPanel } from "./TogetherPanel";

/** Whether the board hung here before: then you come back from a game. */
let returning = false;

/** How long the chalkboard takes to come off its nail before the game starts. */
const LEAVE_MS = 280;

/** The way back to every game of the café, in the corner of a game's board. */
function OtherGames({ onOpenHub }: { onOpenHub: () => void }) {
  return (
    <PlaceLink
      href="/"
      onOpen={onOpenHub}
      className="group pointer-events-auto -ml-3 flex min-h-10 w-fit items-center gap-1.5 rounded-sm px-2 font-body text-[15px] font-bold text-chalk/80 transition-colors hover:text-chalk focus-visible:outline-2 focus-visible:outline-chalk sm:-ml-5"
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
 * a game's own address a chalkboard above the café table with that game's menu. Playing together
 * can be opened from both.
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
  const statuses = useGameStatuses();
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
  const newGame = useRef<HTMLButtonElement>(null);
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
  // on what you opened the last panel or menu with. Choosing whom to play focuses its question.
  useEffect(() => {
    if (panel === "together") title.current?.focus();
    const from = before.current;
    before.current = { menu, panel };
    if ((from.menu === menu && from.panel === panel) || panel !== "menu") {
      return;
    }
    // Gone somewhere else while the board was coming off its nail: hang it back.
    clearTimeout(timer.current);
    setLeaving(false);
    if (from.panel === "together") together.current?.focus();
    else if (from.panel === "choose") newGame.current?.focus();
    else if (menu) title.current?.focus();
    else {
      // The shelves measure their room first; right after that the boxes are on them.
      const box = `[data-game="${from.menu}"]`;
      const find = () => list.current?.querySelector<HTMLElement>(box)?.focus();
      const soon = setTimeout(find);
      return () => clearTimeout(soon);
    }
  }, [menu, panel]);

  /** Starts the game once the board is off its nail. */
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
  const playLutgarde = (names: readonly string[], strength?: Strength) =>
    leave(() => startLutgarde(names, strength));
  const playWith = (names: readonly string[], quick: boolean) =>
    leave(() => {
      if (menu === "koehandel") startKoehandel(names, quick);
      else if (menu === "wippen") startWippen(names);
      else startPresidenten(names);
    });

  const beaten = menu ? statuses[menu].beaten : [];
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

  const name =
    panel === "together" || !menu ? "Samen spelen" : GAME_NAMES[menu];

  return (
    <div className={boardLayer}>
      {/* Another board for every game: a new key hangs it up again. */}
      <HangingBoard
        key={menu ?? "hub"}
        labelledBy="home-title"
        leaving={leaving}
      >
        {menu && panel === "menu" && <OtherGames onOpenHub={hub.openHub} />}
        <h1
          id="home-title"
          ref={title}
          tabIndex={-1}
          className={`font-chalk leading-tight text-chalk outline-none ${panel === "menu" ? "text-5xl sm:text-6xl sm:short:text-5xl" : "text-4xl sm:text-5xl sm:short:text-4xl"}`}
        >
          {name}
        </h1>
        <ChalkRule />
        {menu && panel === "menu" && (
          <GameMenu
            game={menu}
            status={statuses[menu]}
            newGameRef={newGame}
            togetherRef={together}
            onResume={() => resume(menu)}
            onNewGame={() => hub.openPanel("choose")}
            onTogether={() => {
              setHasCode(false);
              hub.openPanel("together");
            }}
            onOpenRules={onOpenRules}
          />
        )}
        {panel === "choose" && menu === "lutgarde" && (
          <ChooseOpponents
            beaten={beaten}
            onChoose={playLutgarde}
            onBack={hub.closePanel}
          />
        )}
        {panel === "choose" && menu && menu !== "lutgarde" && (
          <PickGrandmothers
            game={menu}
            beaten={beaten}
            onChoose={playWith}
            onBack={hub.closePanel}
          />
        )}
        {panel === "together" && (
          <TogetherPanel
            codeFirst={hasCode}
            onBack={hub.closePanel}
            onOpenPrivacy={onOpenPrivacy}
          />
        )}
      </HangingBoard>
      <p className="absolute right-0 bottom-3 left-0 animate-fade-in text-center text-xs text-cream/60 [animation-delay:600ms] lg:right-6 lg:left-auto">
        {/* The game is still being worked on: say so, quietly, next to the line about saving. */}
        <span className="mr-2 inline-block rounded-full border border-cream/40 px-2 py-px align-middle text-[10px] font-bold tracking-wider text-cream/80 uppercase">
          Beta
        </span>
        Je spel wordt bewaard in deze browser.
      </p>
      <div className="absolute top-3 right-3 flex animate-fade-in gap-2 sm:top-6 sm:right-6">
        <SoundButton />
        <SettingsMenu />
      </div>
    </div>
  );
}
