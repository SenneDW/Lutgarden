import { create } from "zustand";

/** A point on the screen, in CSS pixels from the top left of the table view. */
export interface ScreenSpot {
  x: number;
  y: number;
}

/**
 * Where each grandmother's name tag goes on the screen, by player number. The 3D view works it
 * out from her seat and the camera; the HUD draws the tags there.
 */
export const useSeatSpots = create<{ spots: Record<number, ScreenSpot> }>(
  () => ({ spots: {} }),
);

/** In Wippen: where the value of each build goes on the screen, by its place in the pot. */
export const useBuildSpots = create<{ spots: Record<number, ScreenSpot> }>(
  () => ({ spots: {} }),
);
