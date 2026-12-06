import { useEffect, useRef, useState } from "react";
import { useGame } from "../game/store";
import { useReducedMotion } from "../scene/useReducedMotion";
import { chalkboard, outlineButton, primaryButton } from "./styles";

/** How long the chalkboard takes to come off its nail before the game starts. */
const LEAVE_MS = 280;

/** The start screen: a chalkboard menu hanging above the café table with the deck on it. */
export function HomeScreen({ onOpenRules }: { onOpenRules: () => void }) {
  const view = useGame((s) => s.view);
  const resumable = useGame((s) => s.resumable);
  const startGame = useGame((s) => s.startGame);
  const reducedMotion = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const canResume = resumable && view.phase !== "match-over";
  const scores = view.players.map((p) => `${p.name} ${p.score}`).join(" · ");

  const start = (fresh: boolean) => {
    if (leaving) return;
    if (reducedMotion) {
      startGame(fresh);
      return;
    }
    setLeaving(true);
    timer.current = setTimeout(() => startGame(fresh), LEAVE_MS);
  };

  return (
    <div className="pointer-events-none absolute inset-0 flex justify-center overflow-y-auto p-4 pt-2 sm:items-center sm:justify-start sm:p-10 lg:pl-20">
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
          <p className="font-body text-[17px] leading-snug text-chalk/85 text-pretty">
            Jij tegen Lutgarde, met een gewoon kaartspel van 52 kaarten. Raak
            als eerste je kaarten kwijt en hou je strafpunten laag.
          </p>
          <div className="mt-5 flex flex-col gap-3">
            {canResume && (
              <button
                type="button"
                onClick={() => start(false)}
                className={`${primaryButton} flex-col gap-0 py-1.5 text-base`}
              >
                Verder spelen
                <span className="font-pencil text-[22px] leading-none font-normal text-pencil">
                  Ronde {view.round} · {scores}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => start(true)}
              className={
                canResume ? outlineButton : `${primaryButton} text-base`
              }
            >
              Nieuw spel
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              className={outlineButton}
            >
              Spelregels
            </button>
          </div>
        </div>
      </section>
      <p className="absolute right-0 bottom-3 left-0 animate-fade-in text-center text-xs text-cream/60 [animation-delay:600ms]">
        Je spel wordt bewaard in deze browser.
      </p>
    </div>
  );
}
