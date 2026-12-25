import type { Estimate } from "@lutgarden/koehandel";

/**
 * How much money another player has, as far as you could know: "120", or "± 120" once they
 * traded without you seeing the amounts. Only for whoever plays with help (Makkelijk); at the
 * other level you have to pay attention yourself, so this is null.
 */
export function purseText(estimate: Estimate, hard: boolean): string | null {
  if (hard) return null;
  return estimate.sure ? `${estimate.amount}` : `± ${estimate.amount}`;
}
