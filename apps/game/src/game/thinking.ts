import type { Action } from "@lutgarden/engine";
import type { Action as KoehandelAction, LogEntry } from "@lutgarden/koehandel";
import type { Action as PresidentenAction } from "@lutgarden/presidenten";
import type { Action as WippenAction } from "@lutgarden/wippen";

/** Without thinking time: just long enough to see whose turn it is (ms), as before. */
export const QUICK_MS = 900;
/** The longest a grandmother ever thinks (ms), so the game never seems stuck. */
export const MAX_THINKING_MS = 4200;

/**
 * How long a grandmother thinks before her move (ms), like a player at a real table. Every
 * move takes a moment, with some variation; laying down several cards takes longer, and so
 * does finding a card to jump with. Passing in the opening is quick: there was nothing to
 * choose. In Wippen building takes longest, and taking more cards longer. With thinking time off,
 * every move takes `QUICK_MS`.
 */
export function thinkingTime(
  action: Action | PresidentenAction | WippenAction,
  thinking: boolean,
  random: () => number = Math.random,
): number {
  if (!thinking) return QUICK_MS;
  const variation = random();
  let ms: number;
  if (action.type === "pass") ms = 900 + variation * 500;
  else if (action.type === "jump") ms = 2000 + variation * 1200;
  else if (action.type === "lay") ms = 1100 + variation * 900;
  else if (action.type === "take" || action.type === "build") {
    const looking = action.type === "build" ? 1900 : 1200;
    ms = looking + variation * 1000 + (action.potIds.length - 1) * 300;
  } else ms = 1300 + variation * 1100 + (action.cardIds.length - 1) * 400;
  return Math.round(Math.min(MAX_THINKING_MS, ms));
}

/** Koehandel, without thinking time: a bid just follows the one before it (ms). */
export const QUICK_BID_MS = 450;
/** A new animal turned up: a moment to look at it before the first bid (ms). */
const LOOK_MS = 800;
/** From this many bids in one auction, the bids follow each other ever faster. */
const LONG_AUCTION = 5;

/** How many bids and passes there were since the last animal turned up. */
function callsSoFar(log: readonly LogEntry[]): number {
  let calls = 0;
  while (calls < log.length && log.at(-1 - calls)?.event.type !== "auction") {
    calls++;
  }
  return calls;
}

/**
 * How long a grandmother thinks before a move in Koehandel (ms). Bids and passes come quickly,
 * and quicker still when an auction goes on, so it never drags; paying a price that is agreed
 * already is quick too. Choosing what to do and trading take more time. `log` is what happened before, to know how long the auction runs.
 */
export function koehandelThinkingTime(
  action: KoehandelAction,
  log: readonly LogEntry[],
  thinking: boolean,
  random: () => number = Math.random,
): number {
  if (action.type === "pay") {
    return thinking ? Math.round(700 + random() * 700) : QUICK_BID_MS;
  }
  if (action.type !== "bid" && action.type !== "pass") {
    return thinking ? Math.round(1500 + random() * 1500) : QUICK_MS;
  }
  const calls = callsSoFar(log);
  const look = calls === 0 ? LOOK_MS : 0;
  if (!thinking) return QUICK_BID_MS + look;
  const pace = Math.max(0.5, 1 - 0.06 * Math.max(0, calls - LONG_AUCTION));
  return Math.round((700 + random() * 700) * pace) + look;
}
