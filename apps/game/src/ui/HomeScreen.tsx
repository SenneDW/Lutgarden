import type { Strength } from "@lutgarden/engine";
import { useEffect, useRef, useState } from "react";
import { GAME_NAMES, GAMES, type GameId, useHub } from "../game/hub";
import {
  GRANDMOTHERS,
  type Grandmother,
  MAX_OPPONENTS,
  randomOpponents,
  STRENGTH_LABELS,
  STRENGTH_OF,
  usePresidentenProgress,
  useProgress,
} from "../game/opponents";
import { usePresidenten } from "../game/presidenten/store";
import { useSettings } from "../game/settings";
import { opponentsOf, useGame } from "../game/store";
import { codeFromUrl, TABLES_URL } from "../game/tables";
import { useReducedMotion } from "../scene/useReducedMotion";
import { boardLayer, ChalkRule, chalkLink, HangingBoard } from "./HangingBoard";
import { Segmented } from "./Segmented";
import { SettingsMenu } from "./SettingsMenu";
import { SoundButton } from "./SoundButton";
import { StrengthChoice } from "./StrengthChoice";
import { outlineButton, primaryButton } from "./styles";
import { TogetherPanel } from "./TogetherPanel";

/** How long the chalkboard takes to come off its nail before the game starts. */
const LEAVE_MS = 280;

/** "Annie", "Annie en Janine", "Annie, Janine en Lilianne". */
function joinNames(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} en ${list.at(-1)}`;
}

/** The four grandmothers in chalk; the ones you beat are crossed out. */
function Progress({ beaten }: { beaten: readonly Grandmother[] }) {
  const all = beaten.length === GRANDMOTHERS.length;
  return (
    <div className="mt-4">
      <p className="font-body text-sm text-chalk/70">
        {all ? "Je hebt ze alle vier verslagen!" : "Versla ze alle vier:"}
      </p>
      <ul className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 font-chalk text-xl text-chalk">
        {GRANDMOTHERS.map((name) => {
          const done = beaten.includes(name);
          return (
            <li
              key={name}
              className={
                done ? "text-chalk/55 line-through decoration-2" : undefined
              }
            >
              {name}
              {done && <span className="sr-only"> (verslagen)</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Choosing whom to play: one grandmother, each at her own strength from Janine (easy) to Lut
 * (the grandmaster), or two or three of them picked at random, at the strength you choose.
 * A grandmother you beat is crossed out, as on the home screen.
 */
function ChooseOpponents({
  beaten,
  onChoose,
  onBack,
}: {
  beaten: readonly Grandmother[];
  onChoose: (opponents: readonly string[], strength?: Strength) => void;
  onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const more = Array.from({ length: MAX_OPPONENTS - 1 }, (_, i) => i + 2);
  const strength = useSettings((s) => s.strength);
  const setStrength = useSettings((s) => s.setStrength);

  return (
    <div className="mt-3 animate-fade-in">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-chalk text-2xl text-chalk outline-none"
      >
        Tegen wie speel je?
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {GRANDMOTHERS.map((name) => {
          const done = beaten.includes(name);
          return (
            <button
              key={name}
              type="button"
              onClick={() => onChoose([name])}
              className={`${outlineButton} flex-col gap-0 py-1`}
            >
              <span
                className={`font-chalk text-xl font-normal ${done ? "line-through decoration-2 opacity-60" : ""}`}
              >
                {name}
              </span>
              <span className="text-xs font-normal text-cream/75">
                {STRENGTH_LABELS[STRENGTH_OF[name]]}
                {done && <span className="sr-only"> (verslagen)</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 font-body text-sm text-chalk/75">
        Of met meer oma's tegelijk:
      </p>
      <StrengthChoice value={strength} onChange={setStrength} />
      <div className="mt-1 grid grid-cols-2 gap-2">
        {more.map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => onChoose(randomOpponents(count), strength)}
            className={outlineButton}
          >
            {count} oma's
          </button>
        ))}
      </div>
      <button type="button" onClick={onBack} className={`${chalkLink} mt-1`}>
        Terug
      </button>
    </div>
  );
}

/**
 * Choosing whom to play Presidenten with: two or three grandmothers, each at her own level. You
 * pick them; they sit from your left in the order you picked them.
 */
function ChoosePresidenten({
  beaten,
  onChoose,
  onBack,
}: {
  beaten: readonly Grandmother[];
  onChoose: (opponents: readonly string[]) => void;
  onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const [chosen, setChosen] = useState<Grandmother[]>([]);
  const toggle = (name: Grandmother) =>
    setChosen((list) =>
      list.includes(name)
        ? list.filter((n) => n !== name)
        : list.length < MAX_OPPONENTS
          ? [...list, name]
          : list,
    );
  const ready = chosen.length >= 2;

  return (
    <div className="mt-3 animate-fade-in">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-chalk text-2xl text-chalk outline-none"
      >
        Met wie speel je?
      </h2>
      <p className="mt-1 font-body text-sm text-chalk/75">
        Kies twee of drie oma's. Elke oma speelt op haar eigen niveau.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {GRANDMOTHERS.map((name) => {
          const done = beaten.includes(name);
          const on = chosen.includes(name);
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(name)}
              className={`${on ? primaryButton : outlineButton} flex-col gap-0 py-1`}
            >
              <span
                className={`font-chalk text-xl font-normal ${done ? "line-through decoration-2 opacity-60" : ""}`}
              >
                {name}
              </span>
              <span
                className={`text-xs font-normal ${on ? "text-maroon/80" : "text-cream/75"}`}
              >
                {STRENGTH_LABELS[STRENGTH_OF[name]]}
                {done && <span className="sr-only"> (verslagen)</span>}
              </span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={!ready}
        onClick={() => onChoose(chosen)}
        className={`${primaryButton} mt-3 w-full disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {ready ? `Speel met ${joinNames(chosen)}` : "Kies nog een oma"}
      </button>
      <button type="button" onClick={onBack} className={`${chalkLink} mt-1`}>
        Terug
      </button>
    </div>
  );
}

/** What each game is about, in one line on the menu. */
const GAME_LINES: Record<GameId, string> = {
  lutgarde:
    "Jij tegen de oma's van het café, met een gewoon kaartspel van 52 kaarten. Raak als eerste je kaarten kwijt en hou je strafpunten laag.",
  presidenten:
    "Leg hoger dan de vorige en raak als eerste je kaarten kwijt. Wie eerst uit is, wordt president; wie laatst is, de foet.",
};

/** The start screen: a chalkboard menu hanging above the café table with the deck on it. */
export function HomeScreen({
  onOpenRules,
  onOpenPrivacy,
}: {
  onOpenRules: () => void;
  onOpenPrivacy: () => void;
}) {
  const view = useGame((s) => s.view);
  const state = useGame((s) => s.state);
  const resumable = useGame((s) => s.resumable);
  const startGame = useGame((s) => s.startGame);
  const game = useHub((s) => s.game);
  const setGame = useHub((s) => s.setGame);
  const presidenten = game === "presidenten";
  const lutgardeBeaten = useProgress((s) => s.beaten);
  const presidentenBeaten = usePresidentenProgress((s) => s.beaten);
  const beaten = presidenten ? presidentenBeaten : lutgardeBeaten;
  const pView = usePresidenten((s) => s.view);
  const pResumable = usePresidenten((s) => s.resumable);
  const startPresidenten = usePresidenten((s) => s.startGame);
  const reducedMotion = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  // A link to a table (/t/KLAVR) opens "Samen spelen" with its code filled in.
  const [urlCode] = useState(() => (TABLES_URL ? codeFromUrl() : null));
  const [panel, setPanel] = useState<"menu" | "choose" | "together">(
    urlCode ? "together" : "menu",
  );
  const newGameButton = useRef<HTMLButtonElement>(null);
  const togetherButton = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const canResume = presidenten
    ? pResumable && pView.phase !== "match-over"
    : resumable && view.phase !== "match-over";
  const strength = useGame((s) => s.strength);
  const against = presidenten
    ? joinNames(
        pView.players.flatMap((p, i) => (i === pView.me ? [] : [p.name])),
      )
    : joinNames(opponentsOf(state));
  const resumeLine = presidenten
    ? `Ronde ${pView.round} · met ${against}`
    : `Ronde ${view.round} · tegen ${against} · ${STRENGTH_LABELS[strength].toLowerCase()}`;

  /** Starts the game you were playing (null), or a new one against these grandmothers. */
  const start = (opponents: readonly string[] | null, strength?: Strength) => {
    if (leaving) return;
    const go = () =>
      presidenten
        ? startPresidenten(opponents)
        : startGame(opponents, strength);
    if (reducedMotion) {
      go();
      return;
    }
    setLeaving(true);
    timer.current = setTimeout(go, LEAVE_MS);
  };
  const back = () => {
    const from = panel;
    setPanel("menu");
    requestAnimationFrame(() =>
      (from === "together" ? togetherButton : newGameButton).current?.focus(),
    );
  };

  return (
    <div className={boardLayer}>
      <HangingBoard labelledBy="home-title" leaving={leaving}>
        <h1
          id="home-title"
          className="font-chalk text-5xl leading-tight text-chalk sm:text-6xl sm:short:text-5xl"
        >
          Lutgarden
        </h1>
        <ChalkRule />
        {panel === "choose" && !presidenten && (
          <ChooseOpponents beaten={beaten} onChoose={start} onBack={back} />
        )}
        {panel === "choose" && presidenten && (
          <ChoosePresidenten beaten={beaten} onChoose={start} onBack={back} />
        )}
        {panel === "together" && (
          <TogetherPanel
            urlCode={urlCode}
            onBack={back}
            onOpenPrivacy={onOpenPrivacy}
          />
        )}
        {panel === "menu" && (
          <>
            <Segmented
              legend="Spel"
              options={GAMES.map((g) => ({ value: g, label: GAME_NAMES[g] }))}
              value={game}
              onChange={setGame}
            />
            <p className="mt-3 font-body text-[17px] leading-snug text-chalk/85 text-pretty">
              {GAME_LINES[game]}
            </p>
            <Progress beaten={beaten} />
            <div className="mt-5 flex flex-col gap-3">
              {canResume && (
                <button
                  type="button"
                  onClick={() => start(null)}
                  className={`${primaryButton} flex-col gap-0 py-1.5 text-base`}
                >
                  Verder spelen
                  <span className="font-pencil text-[22px] leading-none font-normal text-pencil">
                    {resumeLine}
                  </span>
                </button>
              )}
              <button
                ref={newGameButton}
                type="button"
                onClick={() => setPanel("choose")}
                className={
                  canResume ? outlineButton : `${primaryButton} text-base`
                }
              >
                Nieuw spel
              </button>
              {TABLES_URL && !presidenten && (
                <button
                  ref={togetherButton}
                  type="button"
                  onClick={() => setPanel("together")}
                  className={outlineButton}
                >
                  Samen spelen
                </button>
              )}
              <button
                type="button"
                onClick={onOpenRules}
                className={outlineButton}
              >
                Spelregels
              </button>
            </div>
          </>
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
