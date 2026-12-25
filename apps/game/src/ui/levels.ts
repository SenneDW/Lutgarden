import type { GameId } from "@lutgarden/table";
import type { Level } from "../game/settings";

/**
 * The two levels as the player sees them. The codes keep their old names: "hard" is Standaard
 * (see game/settings.ts).
 */
export const LEVELS: { value: Level; label: string }[] = [
  { value: "standard", label: "Makkelijk" },
  { value: "hard", label: "Standaard" },
];

/** What Makkelijk helps you with in each game. */
const HELP: Record<GameId, string> = {
  lutgarde: "Je ziet welke kaarten passen en wanneer je moet springen",
  presidenten: "Je ziet welke kaarten je kan leggen",
  koehandel: "Je ziet hoeveel geld iedereen heeft, voor zover je dat kan weten",
  wippen: "Je ziet waarmee je kan nemen of bouwen",
};

export function levelLabel(level: Level): string {
  return LEVELS.find((l) => l.value === level)?.label ?? "";
}

/** What a level means in a game; without a game (at the hub), what it means in every one. */
export function levelHint(level: Level, game: GameId | null): string {
  if (level === "hard") return "Geen hulp, zoals aan een echte tafel";
  return game ? HELP[game] : "Een beetje hulp bij elk spel";
}
