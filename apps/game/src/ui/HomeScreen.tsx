import { useEffect, useRef, useState } from "react";
import {
  GRANDMOTHERS,
  type Grandmother,
  MAX_OPPONENTS,
  randomOpponents,
  useProgress,
} from "../game/opponents";
import { opponentsOf, useGame } from "../game/store";
import { useReducedMotion } from "../scene/useReducedMotion";
import { SoundMenu } from "./SoundMenu";
import { chalkboard, outlineButton, primaryButton } from "./styles";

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

/** Choosing whom to play: one grandmother, or two or three of them picked at random. */
function ChooseOpponents({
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
  const more = Array.from({ length: MAX_OPPONENTS - 1 }, (_, i) => i + 2);

  return (
    <div className="mt-4 animate-fade-in">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-chalk text-2xl text-chalk outline-none"
      >
        Tegen wie speel je?
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {GRANDMOTHERS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onChoose([name])}
            className={`${outlineButton} flex-col gap-0 py-1.5`}
          >
            <span className="font-chalk text-xl font-normal">{name}</span>
            <span className="text-xs font-normal text-cream/70">
              {beaten.includes(name) ? "verslagen" : "nog te verslaan"}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-4 font-body text-sm text-chalk/75 text-pretty">
        Of speel met meer oma's aan tafel, willekeurig gekozen:
      </p>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {more.map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => onChoose(randomOpponents(count))}
            className={outlineButton}
          >
            {count} oma's
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onBack}
        className="pointer-events-auto mt-4 rounded-sm font-body text-[15px] text-chalk/80 underline underline-offset-4 hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalk"
      >
        Terug
      </button>
    </div>
  );
}

/** The start screen: a chalkboard menu hanging above the café table with the deck on it. */
export function HomeScreen({
  onOpenRules,
  onOpenCards,
}: {
  onOpenRules: () => void;
  onOpenCards: () => void;
}) {
  const view = useGame((s) => s.view);
  const state = useGame((s) => s.state);
  const resumable = useGame((s) => s.resumable);
  const startGame = useGame((s) => s.startGame);
  const beaten = useProgress((s) => s.beaten);
  const reducedMotion = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const newGameButton = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const canResume = resumable && view.phase !== "match-over";
  const against = joinNames(opponentsOf(state));

  /** Starts the game you were playing (null), or a new one against these grandmothers. */
  const start = (opponents: readonly string[] | null) => {
    if (leaving) return;
    if (reducedMotion) {
      startGame(opponents);
      return;
    }
    setLeaving(true);
    timer.current = setTimeout(() => startGame(opponents), LEAVE_MS);
  };
  const back = () => {
    setChoosing(false);
    requestAnimationFrame(() => newGameButton.current?.focus());
  };

  return (
    <div className="pointer-events-none absolute inset-0 flex justify-center overflow-y-auto p-4 pt-14 sm:items-center sm:justify-start sm:p-10 lg:pl-20">
      <section
        aria-labelledby="home-title"
        className={`relative w-full max-w-[25rem] origin-top ${leaving ? "animate-unhang" : "animate-hang"}`}
      >
        {/* The string and the nail the board hangs from. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 24"
          preserveAspectRatio="none"
          className="mx-auto block h-7 w-1/2"
        >
          <polyline
            points="2,24 50,3 98,24"
            fill="none"
            stroke="#c9b48a"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          aria-hidden="true"
          className="absolute top-0 left-1/2 size-3 -translate-x-1/2 rounded-full bg-[#a08c68] shadow-[0_1px_2px_rgb(0_0_0/0.6)]"
        />
        <div
          className={`${chalkboard} pointer-events-auto border-8 px-6 pt-4 pb-6 text-center sm:px-8 sm:border-[10px]`}
        >
          <p className="font-pencil text-2xl text-chalk/75">
            Een kaartspel van vroeger
          </p>
          <h1
            id="home-title"
            className="font-chalk text-5xl leading-tight text-chalk sm:text-6xl"
          >
            Lutgarden
          </h1>
          <div
            aria-hidden="true"
            className="mx-auto my-3 h-0.5 w-2/3 rounded-full bg-chalk/25"
          />
          {choosing ? (
            <ChooseOpponents
              beaten={beaten}
              onChoose={(opponents) => start(opponents)}
              onBack={back}
            />
          ) : (
            <>
              <p className="font-body text-[17px] leading-snug text-chalk/85 text-pretty">
                Jij tegen de oma's van het café, met een gewoon kaartspel van 52
                kaarten. Raak als eerste je kaarten kwijt en hou je strafpunten
                laag.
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
                      Ronde {view.round} · tegen {against}
                    </span>
                  </button>
                )}
                <button
                  ref={newGameButton}
                  type="button"
                  onClick={() => setChoosing(true)}
                  className={
                    canResume ? outlineButton : `${primaryButton} text-base`
                  }
                >
                  Nieuw spel
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={onOpenRules}
                    className={outlineButton}
                  >
                    Spelregels
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCards}
                    className={outlineButton}
                  >
                    Alle kaarten
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
      <p className="absolute right-0 bottom-3 left-0 animate-fade-in text-center text-xs text-cream/60 [animation-delay:600ms]">
        Je spel wordt bewaard in deze browser. ·{" "}
        <a
          href="https://github.com/SenneDW/Lutgarden"
          target="_blank"
          rel="noreferrer"
          className="pointer-events-auto underline underline-offset-2 hover:text-cream"
        >
          Broncode
        </a>
      </p>
      <div className="absolute top-3 right-3 animate-fade-in sm:top-6 sm:right-6">
        <SoundMenu />
      </div>
    </div>
  );
}
