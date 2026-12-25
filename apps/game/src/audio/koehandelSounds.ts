import type { GameView } from "@lutgarden/koehandel";
import type { Effect } from "./effects";

/**
 * What you hear when Koehandel goes from one view to the next: a knock on the table for a
 * pass (or for a buyer who turns out not to have the money), the auctioneer's hammer when an
 * animal is sold, coins when money changes hands. Worked out from the log, so a table that
 * tells about several moves at once still sounds right, each sound at most once.
 */
export function koehandelSounds(before: GameView, now: GameView): Effect[] {
  const seen = before.log.at(-1)?.seq ?? 0;
  const sounds = new Set<Effect>();
  // The hammer falls when the auctioneer decides, before the buyer looks for the money.
  if (now.auction?.payment && !before.auction?.payment) sounds.add("hammer");
  for (const { seq, event } of now.log) {
    if (seq <= seen) continue;
    switch (event.type) {
      case "pass":
      case "exposed":
        sounds.add("knock");
        break;
      case "free":
        sounds.add("hammer");
        break;
      case "auction":
        // A donkey: everyone gets money from the bank.
        if (event.payout !== null) sounds.add("coins");
        break;
      case "sold":
      case "accepted":
      case "traded":
        sounds.add("coins");
        break;
    }
  }
  // When the hammer falls on the last pass, the hammer says enough.
  if (sounds.has("hammer")) sounds.delete("knock");
  return [...sounds];
}
