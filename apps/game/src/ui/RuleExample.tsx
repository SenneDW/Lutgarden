import {
  type Card,
  isJoker,
  isRed,
  type Suit,
  sameCard,
} from "@lutgarden/engine";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { cardName, RANK_LABELS } from "../game/cardNames";
import { useReducedMotion } from "../scene/useReducedMotion";
import { forcedCards, penaltyCards, type RuleMove } from "./ruleExamples";

/*
 * A small animated table for the rules: the draw pile and the discard pile on a strip of green
 * mat, your hand below. The cards of the example slide from the hand onto the pile one by one;
 * after a jump the penalty cards come from the draw pile, and after a red queen the player on
 * your left draws. Then it rests, fades and starts again.
 *
 * The scene is SVG in its own units (WIDTH × HEIGHT) and scales with the width of the page.
 * Every card is a <g> with a CSS transform; a CSS transition does the moving, so a step of the
 * animation is just a new frame number.
 */

const WIDTH = 300;
const HEIGHT = 196;
const CARD_W = 46;
const CARD_H = 64;
const DRAW = { x: 48, y: 47 };
const PILE = { x: 134, y: 47 };
/** Each card on the pile lies a bit to the right of the one under it, so every corner shows. */
const FAN_STEP = 17;
const FAN_TILT = [-5, 4, -3, 5, -4, 3];
const HAND_Y = 146;
const HAND_STEP = 52;
const HAND_SPAN = 236;
/** The player on your left, who draws for a red queen: a few small cards, turned sideways. */
const LEFT_SEAT = { x: 32, y: 130, scale: 0.62, step: 13, cards: 3 };

/** Timing in ms. Every motion stays under 0.7 s. */
const MOVE_MS = 600;
const STEP_MS = 900;
const START_MS = 1300;
const END_MS = 2400;
const FADE_MS = 300;
const STAGGER_MS = 140;
const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";

/** Suit colours come from the card theme, in this one place. */
function suitFill(suit: Suit): string {
  return isRed(suit) ? "fill-card-red" : "fill-ink";
}

function suitStroke(suit: Suit): string {
  return isRed(suit) ? "stroke-card-red" : "stroke-ink";
}

/** The suit shapes of the game's cards, in a unit box (-0.5 to 0.5). */
const SUIT_PATHS: Record<Suit, string> = {
  hearts:
    "M0 .48C-.08 .36-.5 .12-.5-.18-.5-.38-.36-.5-.24-.5-.1-.5-.02-.42 0-.3 .02-.42 .1-.5 .24-.5 .36-.5 .5-.38 .5-.18 .5 .12 .08 .36 0 .48Z",
  diamonds: "M0-.5Q.18-.2 .38 0 .18 .2 0 .5-.18 .2-.38 0-.18-.2 0-.5Z",
  spades:
    "M0-.5C-.08-.36-.5-.12-.5 .12-.5 .3-.36 .38-.24 .38-.13 .38-.05 .32-.03 .24-.05 .42-.18 .5-.18 .5H.18Q.05 .42 .03 .24C.05 .32 .13 .38 .24 .38 .36 .38 .5 .3 .5 .12 .5-.12 .08-.36 0-.5Z",
  clubs:
    "M0-.48A.23 .23 0 0 1 .17-.1 .23 .23 0 1 1 .04 .2Q.05 .4 .18 .5H-.18Q-.05 .4-.04 .2A.23 .23 0 1 1-.17-.1 .23 .23 0 0 1 0-.48Z",
};

function Pip({
  suit,
  x,
  y,
  size,
}: {
  suit: Suit;
  x: number;
  y: number;
  size: number;
}) {
  return (
    <path
      d={SUIT_PATHS[suit]}
      transform={`translate(${x} ${y}) scale(${size})`}
      className={suitFill(suit)}
    />
  );
}

/** A card face: cream paper, the rank and suit in the corner, a big suit or a court panel. */
function Face({ card }: { card: Card }) {
  const label = RANK_LABELS[card.rank];
  const court = card.rank >= 11;
  return (
    <>
      <rect
        x={-CARD_W / 2}
        y={-CARD_H / 2}
        width={CARD_W}
        height={CARD_H}
        rx={5}
        className="fill-card stroke-card-edge"
        strokeWidth={1}
      />
      <text
        transform={`translate(-14.5 -15.5) scale(${label.length > 1 ? 0.74 : 1} 1)`}
        textAnchor="middle"
        fontSize={15}
        fontWeight={700}
        className={`font-body ${suitFill(card.suit)}`}
      >
        {label}
      </text>
      <Pip suit={card.suit} x={-14.5} y={-6.5} size={9} />
      {court ? (
        <>
          <rect
            x={-6}
            y={-25}
            width={24}
            height={50}
            rx={3}
            className={`fill-beermat ${suitStroke(card.suit)}`}
            strokeWidth={1.2}
          />
          <text
            x={6}
            y={5}
            textAnchor="middle"
            fontSize={19}
            fontWeight={700}
            className={`font-body ${suitFill(card.suit)}`}
          >
            {label}
          </text>
          <Pip suit={card.suit} x={6} y={15} size={9} />
        </>
      ) : (
        <Pip suit={card.suit} x={4} y={8} size={card.rank === 1 ? 28 : 24} />
      )}
    </>
  );
}

/** The back: a cream border around a maroon field with a cream lattice and a diamond. */
function Back({ lattice }: { lattice: string }) {
  return (
    <>
      <rect
        x={-CARD_W / 2}
        y={-CARD_H / 2}
        width={CARD_W}
        height={CARD_H}
        rx={5}
        className="fill-cream stroke-card-edge"
        strokeWidth={1}
      />
      <rect
        x={-CARD_W / 2 + 3.5}
        y={-CARD_H / 2 + 3.5}
        width={CARD_W - 7}
        height={CARD_H - 7}
        rx={3}
        className="fill-maroon"
      />
      <rect
        x={-CARD_W / 2 + 3.5}
        y={-CARD_H / 2 + 3.5}
        width={CARD_W - 7}
        height={CARD_H - 7}
        rx={3}
        fill={`url(#${lattice})`}
      />
      <rect
        x={-CARD_W / 2 + 6}
        y={-CARD_H / 2 + 6}
        width={CARD_W - 12}
        height={CARD_H - 12}
        rx={1.5}
        fill="none"
        className="stroke-cream"
        strokeWidth={0.8}
      />
      <path
        d="M0-9 6 0 0 9-6 0Z"
        className="fill-maroon stroke-cream"
        strokeWidth={0.8}
      />
    </>
  );
}

interface Place {
  x: number;
  y: number;
  /** Degrees. */
  r: number;
  s: number;
}

function handPlace(i: number, n: number): Place {
  const step = n > 1 ? Math.min(HAND_STEP, HAND_SPAN / (n - 1)) : 0;
  const off = i - (n - 1) / 2;
  return {
    x: WIDTH / 2 + off * step,
    y: HAND_Y + off * off * 1.2,
    r: off * 2.5,
    s: 1,
  };
}

function pilePlace(j: number): Place {
  return {
    x: PILE.x + (j + 1) * FAN_STEP,
    y: PILE.y,
    r: FAN_TILT[j % FAN_TILT.length] ?? 0,
    s: 1,
  };
}

function seatPlace(i: number, n: number): Place {
  const step = n > 1 ? Math.min(LEFT_SEAT.step, 56 / (n - 1)) : 0;
  const off = i - (n - 1) / 2;
  return {
    x: LEFT_SEAT.x + Math.abs(off) * 1.5,
    y: LEFT_SEAT.y + off * step,
    r: 90 + off * 4,
    s: LEFT_SEAT.scale,
  };
}

const DRAW_PLACE: Place = { x: DRAW.x, y: DRAW.y, r: 0, s: 1 };

function transformOf(p: Place): string {
  return `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg) scale(${p.s})`;
}

/** The last frame: every card played, and the draw after it if there is one. */
function lastFrame(m: RuleMove): number {
  const draws = penaltyCards(m) + forcedCards(m) > 0;
  return m.play.length + (draws ? 1 : 0);
}

interface SceneCard {
  key: string;
  face: Card | null;
  place: Place;
  /** Waits this long before moving, so drawn cards come one after the other. */
  delay: number;
  /** The order on the pile, shown as a number on the card. */
  badge: number | null;
  /** Just drawn: a chalk line around the card. */
  ring: boolean;
  /** A card that may not be played here: a red cross over it. */
  cross: boolean;
}

interface Scene {
  cards: SceneCard[];
  /** "+2" above the penalty cards in your hand. */
  penaltyHint: { x: number; text: string } | null;
  /** "+2" beside the player on your left. */
  forcedHint: string | null;
  /** "als 8♠" under a black queen on the pile. */
  standInNote: { x: number; text: string } | null;
  seat: boolean;
}

const SUIT_SYMBOL: Record<Suit, string> = {
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  spades: "♠",
};

/** Where every card is at a frame: frame k has the first k cards of the move on the pile. */
function sceneAt(m: RuleMove, frame: number, still: boolean): Scene {
  const played = Math.min(frame, m.play.length);
  const drawn = frame > m.play.length;
  const penalty = penaltyCards(m);
  const forced = forcedCards(m);
  // For each hand card: its place in the move (0 = played first), or -1 when it stays.
  const steps = m.hand.map((h) => m.play.findIndex((c) => sameCard(c, h)));
  const stepOf = (i: number) => steps[i] ?? -1;
  const showBadges = m.play.length > 1 || still;
  const indexes = m.hand.map((_, i) => i);

  // The hand as it lies now: what is not on the pile yet, then the penalty cards once drawn.
  const inHand = indexes.filter((i) => stepOf(i) < 0 || stepOf(i) >= played);
  const handCount = inHand.length + (drawn ? penalty : 0);
  const handCard = (i: number): SceneCard => {
    const step = stepOf(i);
    const onPile = step >= 0 && step < played;
    return {
      key: `h${i}`,
      face: m.hand[i] as Card,
      place: onPile ? pilePlace(step) : handPlace(inHand.indexOf(i), handCount),
      delay: 0,
      badge: onPile && showBadges ? step + 1 : null,
      ring: false,
      cross: onPile && m.wrong !== null && step >= m.wrong,
    };
  };

  // The player on your left holds a few cards when a red queen will make her draw.
  const seatCount = LEFT_SEAT.cards + (drawn ? forced : 0);
  const cards: SceneCard[] = [];
  for (let i = 0; forced > 0 && i < LEFT_SEAT.cards; i++) {
    cards.push({
      key: `s${i}`,
      face: null,
      place: seatPlace(i, seatCount),
      delay: 0,
      badge: null,
      ring: false,
      cross: false,
    });
  }

  // Cards that are never played first, then the played ones in order, so the card that
  // moves is always drawn over the ones it passes and lands on.
  const order = [
    ...indexes.filter((i) => stepOf(i) < 0),
    ...m.play.map((c) => m.hand.findIndex((h) => sameCard(h, c))),
  ];
  cards.push(...order.map(handCard));

  // Drawn cards wait on top of the draw pile; the top one (last in the list) goes first.
  // Your own penalty cards get a chalk line, so you see which cards are new in your hand.
  const fromDraw = (
    prefix: string,
    count: number,
    place: (k: number) => Place,
    ring: boolean,
  ) => {
    for (let d = 0; d < count; d++) {
      const k = count - 1 - d;
      cards.push({
        key: `${prefix}${d}`,
        face: null,
        place: drawn ? place(k) : DRAW_PLACE,
        delay: drawn ? k * STAGGER_MS : 0,
        badge: null,
        ring: drawn && ring,
        cross: false,
      });
    }
  };
  fromDraw("p", penalty, (k) => handPlace(inHand.length + k, handCount), true);
  fromDraw(
    "f",
    forced,
    (k) => seatPlace(LEFT_SEAT.cards + k, seatCount),
    false,
  );

  let penaltyHint: Scene["penaltyHint"] = null;
  if (drawn && penalty > 0) {
    const first = handPlace(inHand.length, handCount);
    const last = handPlace(handCount - 1, handCount);
    penaltyHint = { x: (first.x + last.x) / 2, text: `+${penalty}` };
  }

  let standInNote: Scene["standInNote"] = null;
  const queen = m.play.findIndex(isJoker);
  if (m.standIn && queen >= 0 && queen < played) {
    standInNote = {
      x: pilePlace(queen).x,
      text: `als ${RANK_LABELS[m.standIn.rank]}${SUIT_SYMBOL[m.standIn.suit]}\uFE0E`,
    };
  }

  return {
    cards,
    penaltyHint,
    forcedHint: drawn && forced > 0 ? `+${forced}` : null,
    standInNote,
    seat: forced > 0,
  };
}

/** Fades a mark in once the card under it has landed. */
function appear(shown: boolean, instant: boolean, delay = 0): CSSProperties {
  return {
    opacity: shown ? 1 : 0,
    transition: instant
      ? "none"
      : `opacity 250ms ease-out ${MOVE_MS + delay}ms`,
  };
}

interface RuleSceneProps {
  move: RuleMove;
  frame: number;
  /** The moving cards are faded out, to start over. */
  fading: boolean;
  /** No transitions: cards jump to their place (the reset, or reduced motion). */
  instant: boolean;
  /** Reduced motion: the end shown still, with every played card numbered. */
  still: boolean;
  label: string;
}

/** The picture at one moment of the example. */
export function RuleScene({
  move,
  frame,
  fading,
  instant,
  still,
  label,
}: RuleSceneProps) {
  const lattice = `lattice-${useId().replace(/[^\w-]/g, "")}`;
  const scene = sceneAt(move, frame, still);
  const hintY = HAND_Y - CARD_H / 2 - 9;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={label}
      className="block h-auto w-full"
    >
      <defs>
        <pattern
          id={lattice}
          width={5}
          height={5}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path
            d="M0 0V5M0 0H5"
            className="stroke-cream/45"
            strokeWidth={0.7}
          />
        </pattern>
      </defs>

      {/* The mat: green felt with a dark band and a thin cream line, and the two pile spots. */}
      <rect width={WIDTH} height={HEIGHT} rx={14} className="fill-mat-dark" />
      <rect
        x={6}
        y={6}
        width={WIDTH - 12}
        height={HEIGHT - 12}
        rx={9}
        className="fill-mat stroke-cream/60"
        strokeWidth={0.8}
      />
      {[DRAW, PILE].map((spot) => (
        <rect
          key={spot.x}
          x={spot.x - CARD_W / 2 - 4}
          y={spot.y - CARD_H / 2 - 4}
          width={CARD_W + 8}
          height={CARD_H + 8}
          rx={6}
          fill="none"
          className="stroke-cream/35"
          strokeWidth={0.8}
          strokeDasharray="4 3"
        />
      ))}

      {/* The draw pile, a few cards thick, and the table card on the discard pile. */}
      {[2, 1].map((depth) => (
        <g
          key={depth}
          transform={`translate(${DRAW.x + depth * 1.2} ${DRAW.y + depth * 1.4})`}
        >
          <Back lattice={lattice} />
        </g>
      ))}
      <g transform={`translate(${DRAW.x} ${DRAW.y})`}>
        <Back lattice={lattice} />
      </g>
      <g transform={`translate(${PILE.x} ${PILE.y}) rotate(-2)`}>
        <Face card={move.top} />
      </g>

      <g
        style={{
          opacity: fading ? 0 : 1,
          transition: instant ? "none" : `opacity ${FADE_MS}ms ease`,
        }}
      >
        {scene.cards.map((c) => (
          <g
            key={c.key}
            style={{
              transform: transformOf(c.place),
              transition: instant
                ? "none"
                : `transform ${MOVE_MS}ms ${EASE} ${c.delay}ms`,
            }}
          >
            {c.face ? <Face card={c.face} /> : <Back lattice={lattice} />}
            <rect
              x={-CARD_W / 2 - 3}
              y={-CARD_H / 2 - 3}
              width={CARD_W + 6}
              height={CARD_H + 6}
              rx={7}
              fill="none"
              className="stroke-chalk"
              strokeWidth={1.8}
              style={appear(c.ring, instant, c.delay)}
            />
            {/* Not allowed: a red cross with a cream edge, so it shows on red cards too. */}
            <g
              fill="none"
              strokeLinecap="round"
              style={appear(c.cross, instant)}
            >
              <path
                d="M-8-4 16 20M16-4-8 20"
                className="stroke-cream"
                strokeWidth={8}
              />
              <path
                d="M-8-4 16 20M16-4-8 20"
                className="stroke-card-red"
                strokeWidth={4.5}
              />
            </g>
            <g
              transform={`translate(${-CARD_W / 2 + 8} ${CARD_H / 2 - 8})`}
              style={appear(c.badge !== null, instant)}
            >
              <circle
                r={7}
                className="fill-maroon stroke-cream"
                strokeWidth={1}
              />
              <text
                y={3.5}
                textAnchor="middle"
                fontSize={10}
                fontWeight={700}
                className="fill-cream font-body"
              >
                {c.badge}
              </text>
            </g>
          </g>
        ))}

        <text
          x={scene.penaltyHint?.x ?? 0}
          y={hintY}
          textAnchor="middle"
          fontSize={20}
          fontWeight={700}
          className="fill-chalk font-body"
          style={appear(scene.penaltyHint !== null, instant)}
        >
          {scene.penaltyHint?.text}
        </text>
        {scene.seat && (
          <text
            x={LEFT_SEAT.x + 42}
            y={LEFT_SEAT.y + 7}
            textAnchor="middle"
            fontSize={20}
            fontWeight={700}
            className="fill-chalk font-body"
            style={appear(scene.forcedHint !== null, instant)}
          >
            {scene.forcedHint}
          </text>
        )}
        <text
          x={scene.standInNote?.x ?? 0}
          y={PILE.y + CARD_H / 2 + 15}
          textAnchor="middle"
          fontSize={12}
          fontWeight={700}
          className="fill-chalk font-body"
          style={appear(scene.standInNote !== null, instant)}
        >
          {scene.standInNote?.text}
        </text>
      </g>
    </svg>
  );
}

function listOf(names: string[]): string {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} en ${names.at(-1)}`;
}

/** The move in words, for screen readers. */
function describe(m: RuleMove): string {
  const start = `Op de aflegstapel ligt ${cardName(m.top)}. In je hand: ${listOf(m.hand.map(cardName))}.`;
  if (m.jump) {
    const n = penaltyCards(m);
    const jumped = m.play[0] ? cardName(m.play[0]) : "";
    return `${start} Geen kaart past, dus je springt met ${jumped} en trekt ${n} ${n === 1 ? "strafkaart" : "strafkaarten"}.`;
  }
  if (m.wrong !== null) {
    const bad = m.play[m.wrong];
    return `${start} Dit mag niet: je legt na elkaar ${listOf(m.play.map(cardName))}, en bij ${bad ? cardName(bad) : ""} gaat het mis.`;
  }
  const names = m.play.map((c) =>
    isJoker(c) && m.standIn
      ? `${cardName(c)} (als ${cardName(m.standIn)})`
      : cardName(c),
  );
  const played =
    names.length > 1
      ? `Je legt na elkaar ${listOf(names)}.`
      : `Je legt ${names[0]}.`;
  const forced = forcedCards(m);
  const draws =
    forced > 0 ? ` De speler links van je trekt ${forced} kaarten.` : "";
  return `${start} ${played}${draws}`;
}

interface Step {
  frame: number;
  fading: boolean;
  instant: boolean;
  ms: number;
}

/** One loop: rest on the start, the moves, rest on the result, fade out, jump back. */
function loopOf(m: RuleMove): Step[] {
  const last = lastFrame(m);
  const steps: Step[] = [];
  for (let frame = 0; frame <= last; frame++) {
    const ms =
      frame === 0 ? START_MS : frame === last ? MOVE_MS + END_MS : STEP_MS;
    steps.push({ frame, fading: false, instant: false, ms });
  }
  steps.push({ frame: last, fading: true, instant: false, ms: FADE_MS });
  steps.push({ frame: 0, fading: true, instant: true, ms: 50 });
  return steps;
}

/** True while at least half of the element is on screen (not in a closed dialog). */
function useInView(ref: RefObject<Element | null>): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView((entry?.intersectionRatio ?? 0) >= 0.5),
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return inView;
}

interface RuleExampleProps {
  move: RuleMove;
  /** One line under the table that says what happens. */
  children: ReactNode;
}

/**
 * An example move from the rules, played out on a small table. It starts when it scrolls
 * into view and loops while it stays there. With reduced motion it shows the result, still.
 */
export function RuleExample({ move, children }: RuleExampleProps) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);
  const still = useReducedMotion();
  const loop = useMemo(() => loopOf(move), [move]);
  // -1: resting on the start without motion, before it plays or after it scrolled away.
  const [at, setAt] = useState(-1);

  useEffect(() => {
    if (!inView || still) {
      setAt(-1);
      return;
    }
    let i = 0;
    let timer = 0;
    const next = () => {
      setAt(i);
      timer = window.setTimeout(() => {
        i = (i + 1) % loop.length;
        next();
      }, loop[i]?.ms ?? START_MS);
    };
    next();
    return () => window.clearTimeout(timer);
  }, [inView, still, loop]);

  const step: Step = still
    ? { frame: lastFrame(move), fading: false, instant: true, ms: 0 }
    : (loop[at] ?? { frame: 0, fading: false, instant: true, ms: 0 });

  return (
    <figure ref={ref} className="mx-auto w-full max-w-sm py-1">
      <RuleScene
        move={move}
        frame={step.frame}
        fading={step.fading}
        instant={step.instant}
        still={still}
        label={describe(move)}
      />
      <figcaption className="mt-2 text-center text-sm leading-relaxed text-pretty">
        {children}
      </figcaption>
    </figure>
  );
}
