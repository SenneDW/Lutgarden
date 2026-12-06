import type { Action } from "@lutgarden/engine";

/** Without thinking time: just long enough to see whose turn it is (ms), as before. */
export const QUICK_MS = 900;
/** The longest a grandmother ever thinks (ms), so the game never seems stuck. */
export const MAX_THINKING_MS = 4200;

/**
 * How long a grandmother thinks before her move (ms), like a player at a real table. Every
 * move takes a moment, with some variation; laying down several cards takes longer, and so
 * does finding a card to jump with. Passing in the opening is quick: there was nothing to
 * choose. With thinking time off, every move takes `QUICK_MS`.
 */
export function thinkingTime(
  action: Action,
  thinking: boolean,
  random: () => number = Math.random,
): number {
  if (!thinking) return QUICK_MS;
  const variation = random();
  let ms: number;
  if (action.type === "pass") ms = 900 + variation * 500;
  else if (action.type === "jump") ms = 2000 + variation * 1200;
  else ms = 1300 + variation * 1100 + (action.cardIds.length - 1) * 400;
  return Math.round(Math.min(MAX_THINKING_MS, ms));
}
