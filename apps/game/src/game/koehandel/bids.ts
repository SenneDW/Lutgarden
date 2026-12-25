import { BID_STEP } from "@lutgarden/koehandel";

/** What the bid buttons add to the lowest possible bid. */
const RAISES = [0, 10, 20, 50, 100] as const;

/**
 * The bids that get a button of their own: the lowest possible one and a few higher, but only
 * what you can pay. Bidding more than you have is allowed too, but never with one click.
 */
export function quickBids(min: number, max: number, purse: number): number[] {
  return RAISES.map((raise) => min + raise).filter(
    (amount) => amount <= max && amount <= purse,
  );
}

/** An amount someone is making up in steps, kept within what is allowed. */
export function clampBid(amount: number, min: number, max: number): number {
  const whole = Math.round(amount / BID_STEP) * BID_STEP;
  return Math.min(max, Math.max(min, whole));
}
