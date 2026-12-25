import { CODE_LENGTH, cleanCode } from "@lutgarden/table";
import {
  type FormEvent,
  type Ref,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { GRANDMOTHERS } from "../../game/opponents";
import { EXAMPLE_CODE } from "../../game/tables";
import { useBarSpot } from "../../scene/barSpot";
import { useMedia } from "../../scene/useMedia";
import { chalkboard, outlineButton, primaryButton } from "../styles";
import { joinNames } from "../TableBits";
import type { ShelfGame } from "./shelves";

/** The room on the bar for the cards: the camera above the 3D table puts them there. */
function CardsHere() {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = place.current;
    if (!el) return;
    const measure = () => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      // Rounded: the camera should only move when the room really changes.
      const spot = {
        left: Math.round(left),
        right: Math.round(right),
        top: Math.round(top),
        bottom: Math.round(bottom),
      };
      const before = useBarSpot.getState().spot;
      if (JSON.stringify(before) !== JSON.stringify(spot)) {
        useBarSpot.setState({ spot });
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      useBarSpot.setState({ spot: null });
    };
  }, []);
  return (
    <div
      ref={place}
      aria-hidden="true"
      className="w-32 shrink-0 max-[22rem]:w-28 self-stretch sm:w-72 lg:w-64 xl:w-80 low:max-w-44"
    />
  );
}

const shade = "[text-shadow:0_1px_3px_rgb(0_0_0/0.8)]";
const eyebrow = `font-body text-[17px] leading-none text-cream italic sm:text-[20px] ${shade}`;
const heading = `font-chalk text-[30px] leading-[1.05] text-card text-balance sm:text-[42px] sm:short:text-4xl ${shade}`;
const words = `font-body text-base leading-snug text-cream text-pretty sm:text-[17px] ${shade}`;

/** Lines such as "Ronde 1 · tegen Annie" never start with the dot. */
const dotted = (text: string) => text.replaceAll(" · ", "\u00a0· ");

/** The game you point at on the shelf: its cards lie on the bar, and this is what it is. */
function LookingAt({ game }: { game: ShelfGame }) {
  return (
    <>
      <p className={eyebrow}>
        {game.resume ? "Je kaarten liggen nog klaar" : "Even kijken naar"}
      </p>
      <p className={heading}>{game.name}</p>
      <p className={`${words} line-clamp-3`}>
        {game.resume ? dotted(game.resume) : game.about}
      </p>
    </>
  );
}

/** The game you were playing, one press away; without one, a word of welcome. */
function OnTheBar<G extends ShelfGame>({
  game,
  onResume,
}: {
  game: G | undefined;
  onResume: (game: G) => void;
}) {
  if (!game) {
    return (
      <>
        <h2 className={heading}>Kies een doos uit het rek</h2>
        <p className={`${words} mt-1 max-w-[26rem]`}>
          {joinNames(GRANDMOTHERS)} zitten al klaar.
          <span className="max-sm:hidden low:hidden">
            {" "}
            Versla ze alle vier, in elk spel.
          </span>
        </p>
      </>
    );
  }
  return (
    <div className="low:flex low:items-center low:justify-between low:gap-4">
      <div>
        {/* On a phone the button says enough. */}
        <p className={`${eyebrow} max-sm:hidden low:hidden`}>
          Je kaarten liggen nog klaar
        </p>
        <h2 className={heading}>{game.name}</h2>
        <p className={`${words} max-sm:text-balance`}>
          {dotted(game.resume ?? "")}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onResume(game)}
        className={`${primaryButton} shrink-0 px-5 text-lg whitespace-nowrap not-low:mt-2 max-[22rem]:px-3`}
      >
        Speel verder
        <span className="sr-only"> met {game.name}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="ml-1.5 size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 12h15m-6-7 7 7-7 7" />
        </svg>
      </button>
    </div>
  );
}

/** Up to two more games you are in the middle of, where the bar has room for them. */
function AlsoGoing<G extends ShelfGame>({
  games,
  onResume,
}: {
  games: readonly G[];
  onResume: (game: G) => void;
}) {
  if (games.length === 0) return null;
  return (
    <div className="hidden shrink-0 flex-col items-stretch gap-2 xl:flex">
      <p className={eyebrow}>Ook nog bezig</p>
      {games.slice(0, 2).map((game) => (
        <button
          key={game.id}
          type="button"
          onClick={() => onResume(game)}
          title={game.resume ?? undefined}
          className={outlineButton}
        >
          {game.name}
          <span className="sr-only"> verder spelen</span>
        </button>
      ))}
    </div>
  );
}

/** A code to sit down at someone else's table, without opening anything first. */
function CodeField({ onCode }: { onCode: (code: string) => void }) {
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const hint = useId();
  const join = (event: FormEvent) => {
    event.preventDefault();
    const clean = cleanCode(code);
    setWrong(!clean);
    if (clean) onCode(clean);
    else field.current?.focus();
  };
  return (
    <form onSubmit={join} noValidate className="min-w-0 flex-1">
      <div className="flex gap-2">
        <input
          ref={field}
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase());
            setWrong(false);
          }}
          aria-label="Code van een tafel"
          aria-invalid={wrong}
          aria-describedby={wrong ? hint : undefined}
          placeholder={`Code, bv. ${EXAMPLE_CODE}`}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={CODE_LENGTH + 2}
          className="min-h-11 w-full min-w-0 rounded-md border-2 border-chalk/50 bg-wood-dark/30 px-3 font-body text-base font-bold tracking-wide text-chalk placeholder:font-normal placeholder:tracking-normal placeholder:text-chalk/65 focus-visible:border-chalk focus-visible:outline-none"
        />
        <button
          type="submit"
          className={`${outlineButton} shrink-0 px-3.5 whitespace-nowrap`}
        >
          Schuif aan
        </button>
      </div>
      {wrong && (
        <p
          id={hint}
          role="alert"
          className="mt-1.5 font-body text-sm leading-tight font-bold text-beermat"
        >
          Een code heeft {CODE_LENGTH} letters, zoals {EXAMPLE_CODE}.
        </p>
      )}
    </form>
  );
}

interface TogetherProps {
  /** The button that opened playing together, where the focus returns to. */
  buttonRef?: Ref<HTMLButtonElement>;
  /** You went there last to fill in a code. */
  hadCode?: boolean;
  /** Opens playing together; `withCode` for who has a code from someone else. */
  onTogether: (withCode: boolean) => void;
  onCode: (code: string) => void;
}

/** The sign on the bar: open a table for your friends, or sit down at theirs with a code. */
function TogetherSign({ buttonRef, onTogether, onCode }: TogetherProps) {
  const title = useId();
  return (
    <section
      aria-labelledby={title}
      className={`${chalkboard} flex shrink-0 items-start gap-4 border-[7px] px-4 py-3 lg:w-[23.5rem] lg:flex-col lg:items-stretch lg:gap-2 lg:short:py-2.5`}
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id={title}
          className="font-chalk text-[26px] leading-none whitespace-nowrap text-chalk"
        >
          Samen spelen
        </h2>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => onTogether(false)}
          className={`${primaryButton} px-3.5 whitespace-nowrap`}
        >
          Open een tafel
        </button>
      </div>
      <p className="hidden font-body text-[15px] leading-snug text-chalk/85 lg:block short:hidden">
        Met vrienden aan één tafel, elk op je eigen toestel.
      </p>
      <CodeField onCode={onCode} />
    </section>
  );
}

/** The same on a phone, where the room is for the games: two buttons next to each other. */
function TwoButtons({ buttonRef, hadCode, onTogether }: TogetherProps) {
  return (
    <div className="grid shrink-0 grid-cols-2 gap-2 low:grid-cols-1">
      <button
        ref={hadCode ? undefined : buttonRef}
        type="button"
        onClick={() => onTogether(false)}
        className={`${outlineButton} px-2 whitespace-nowrap`}
      >
        Samen spelen
      </button>
      <button
        ref={hadCode ? buttonRef : undefined}
        type="button"
        onClick={() => onTogether(true)}
        className={`${outlineButton} px-2 whitespace-nowrap`}
      >
        Ik heb een code
      </button>
    </div>
  );
}

/**
 * The bar in front of the shelves: the café table in 3D, with the cards of the game you were
 * playing on it (or of the one you point at), and the sign for playing together. It is always
 * on the screen, however many games there are above it.
 */
export function Bar<G extends ShelfGame>({
  going,
  look,
  together,
  togetherRef,
  hadCode,
  onResume,
  onTogether,
  onCode,
}: {
  /** The games you can go on with, the last one first. */
  going: readonly G[];
  /** The game you point at. */
  look: G | null;
  /** Whether there is a table server to play together on. */
  together: boolean;
  togetherRef?: Ref<HTMLButtonElement>;
  hadCode?: boolean;
  onResume: (game: G) => void;
  onTogether: TogetherProps["onTogether"];
  onCode: (code: string) => void;
}) {
  const phone = !useMedia("(min-width: 40rem) and (min-height: 481px)");
  const Together = phone ? TwoButtons : TogetherSign;
  const [last, ...others] = going;
  const other = look !== null && look !== last;
  return (
    <section
      aria-label="Aan de toog"
      className="relative shrink-0 border-t-[5px] border-[#b67d47] bg-linear-to-t from-wood-dark/45 to-transparent px-4 pt-2.5 pb-2 sm:px-10 sm:short:pt-1.5 sm:short:pb-1"
    >
      <div className="flex justify-between gap-x-6 gap-y-2.5 lg:items-center low:items-center max-lg:not-low:flex-col">
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
          <CardsHere />
          {/* What you look at comes over the rest, which keeps its place and its buttons. */}
          <div className="relative min-w-0 flex-1 sm:content-center sm:not-low:min-h-36">
            <div className={other ? "opacity-0" : undefined}>
              <OnTheBar game={last} onResume={onResume} />
            </div>
            {other && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 content-center"
              >
                <LookingAt game={look} />
              </div>
            )}
          </div>
          <AlsoGoing games={others} onResume={onResume} />
        </div>
        {together && (
          <Together
            buttonRef={togetherRef}
            hadCode={hadCode}
            onTogether={onTogether}
            onCode={onCode}
          />
        )}
      </div>
      <p className="mt-1.5 text-center text-xs text-cream/75 sm:text-right sm:short:mt-0.5 low:hidden">
        {/* The game is still being worked on: say so, quietly, next to the line about saving. */}
        <span className="mr-2 inline-block rounded-full border border-cream/40 px-2 py-px align-middle text-[10px] font-bold tracking-wider text-cream/80 uppercase">
          Beta
        </span>
        Je spel wordt bewaard in deze browser.
      </p>
    </section>
  );
}
