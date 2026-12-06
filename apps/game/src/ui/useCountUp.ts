import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../scene/useReducedMotion";

/**
 * A number that counts to its new value instead of jumping. With `start`, it also counts up
 * when it first appears.
 */
export function useCountUp(value: number, start = value, ms = 650): number {
  const reducedMotion = useReducedMotion();
  const first = reducedMotion ? value : start;
  const [shown, setShown] = useState(first);
  // What is on screen right now, so a new value counts on from there.
  const current = useRef(first);

  useEffect(() => {
    const begin = current.current;
    if (reducedMotion || begin === value) {
      current.current = value;
      setShown(value);
      return;
    }
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / ms);
      const next = Math.round(begin + (value - begin) * (1 - (1 - t) ** 3));
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, ms, reducedMotion]);

  return shown;
}
