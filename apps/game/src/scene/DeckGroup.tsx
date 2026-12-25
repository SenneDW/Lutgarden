import { useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import type { Group } from "three";
import { useReducedMotion } from "./useReducedMotion";

/**
 * Where a deck and everything that belongs to it are: in play, waiting at the back of the table
 * while you look at a game with other cards, or away, while that other game is being played.
 */
export type DeckPlace = "front" | "waiting" | "away";

/** From the front to the waiting place, and from there off the table: [x, z]. */
const WAITING = { wide: [3.55, -2.6], narrow: [4.4, 0] } as const;
const AWAY = [5.5, -1.5] as const;
/** The two decks pass each other in a curve instead of straight through each other. */
const PASS = 1.15;
/** How fast a deck slides (a critically damped spring, per second). */
const RATE = 9;
const SETTLED = 1e-3;

/** One number that follows its target smoothly. */
interface Follow {
  at: number;
  speed: number;
}

/** Moves a step closer to the target; true while it still moves. */
function follow(value: Follow, target: number, delta: number): boolean {
  const pull = (target - value.at) * RATE * RATE - 2 * RATE * value.speed;
  value.speed += pull * delta;
  value.at += value.speed * delta;
  if (
    Math.abs(target - value.at) > SETTLED ||
    Math.abs(value.speed) > SETTLED
  ) {
    return true;
  }
  value.at = target;
  value.speed = 0;
  return false;
}

/** A deck with its cards, that slides to its place on the table as one. */
export function DeckGroup({
  place,
  side,
  narrow,
  children,
}: {
  place: DeckPlace;
  /** Which side this deck passes the other one on. */
  side: 1 | -1;
  narrow: boolean;
  children: ReactNode;
}) {
  const group = useRef<Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const reducedMotion = useReducedMotion();
  const waiting = useRef<Follow>({ at: place === "front" ? 0 : 1, speed: 0 });
  const away = useRef<Follow>({ at: place === "away" ? 1 : 0, speed: 0 });

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new place starts the slide.
  useLayoutEffect(() => invalidate(), [place, narrow, invalidate]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const back = place === "front" ? 0 : 1;
    const off = place === "away" ? 1 : 0;
    if (reducedMotion) {
      waiting.current = { at: back, speed: 0 };
      away.current = { at: off, speed: 0 };
    } else {
      // Small steps, so a slow frame can't make the spring overshoot.
      const step = Math.min(delta, 0.05) / 4;
      let moving = false;
      for (let i = 0; i < 4; i++) {
        const a = follow(waiting.current, back, step);
        const b = follow(away.current, off, step);
        moving = a || b;
      }
      if (moving) state.invalidate();
    }
    const u = waiting.current.at;
    const v = away.current.at;
    const [wx, wz] = narrow ? WAITING.narrow : WAITING.wide;
    // On a phone there is no room to wait at the back: the decks leave on their own side.
    const dx = narrow ? wx * side : wx;
    const curve = narrow ? 0 : Math.sin(Math.PI * Math.min(1, u)) * PASS * side;
    g.position.set(dx * u + AWAY[0] * v, 0, wz * u + AWAY[1] * v + curve);
    // Out of sight, it doesn't have to be drawn.
    g.visible = v < 0.98 && !(narrow && u > 0.98);
  });

  return <group ref={group}>{children}</group>;
}
