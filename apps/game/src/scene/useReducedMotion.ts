import { useMedia } from "./useMedia";

/** True when the player turned off animations in their system settings. */
export function useReducedMotion(): boolean {
  return useMedia("(prefers-reduced-motion: reduce)");
}
