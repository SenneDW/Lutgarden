import type { Level } from "../game/settings";

/**
 * The two levels as the player sees them, with what each one means. The codes keep their old
 * names: "hard" is Standaard (see game/settings.ts).
 */
export const LEVELS: { value: Level; label: string; hint: string }[] = [
  {
    value: "standard",
    label: "Makkelijk",
    hint: "Je ziet welke kaarten passen en wanneer je moet springen",
  },
  {
    value: "hard",
    label: "Standaard",
    hint: "Geen hulp, zoals aan een echte tafel",
  },
];
