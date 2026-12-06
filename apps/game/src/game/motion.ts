import { create } from "zustand";

/**
 * What the cards on the table are doing, so the rest of the game can wait for them: the
 * computer doesn't play while cards are still flying, and the status line says who deals.
 */
interface MotionStore {
  /** Cards are being gathered or dealt; nobody can play yet. */
  dealing: boolean;
  /** Time (Date.now()) when the last card of the latest move is in place. */
  settledAt: number;
}

export const useMotion = create<MotionStore>(() => ({
  dealing: false,
  settledAt: 0,
}));
