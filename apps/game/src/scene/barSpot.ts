import { create } from "zustand";
import type { Free } from "./camera";

/**
 * Where on the screen the hub keeps room for the cards on the bar (px in the picture), or null
 * when the hub isn't there. The hub measures it, and the camera puts the cards in it.
 */
export const useBarSpot = create<{ spot: Free | null }>(() => ({
  spot: null,
}));
