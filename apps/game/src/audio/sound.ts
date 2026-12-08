import { create } from "zustand";
import { getAudio, unlockAudio } from "./context";
import { startMusic } from "./music";
import { loadCardSounds } from "./recordings";
import { type SoundKind, type SoundSettings, useSound } from "./settings";

/** How loud each part is when it's on: the music under the game. */
const LEVELS: Record<SoundKind, number> = {
  music: 0.55,
  effects: 0.9,
};

let stopMusic: (() => void) | null = null;

/** Turns each part up or down to match the settings, and starts or stops the music. */
function apply(settings: SoundSettings) {
  const g = getAudio();
  if (!g) return;
  const now = g.ctx.currentTime;
  for (const kind of ["music", "effects"] as const) {
    g[kind].gain.setTargetAtTime(settings[kind] ? LEVELS[kind] : 0, now, 0.1);
  }
  if (settings.music && !stopMusic) stopMusic = startMusic(g);
  if (!settings.music && stopMusic) {
    stopMusic();
    stopMusic = null;
  }
}

/**
 * Whether the browser has let sound play yet. Stays true once it has, also while the tab is
 * hidden and the sound paused, so the "Geluid aan" button doesn't come back.
 */
export const useAudioUnlocked = create<{ unlocked: boolean }>(() => ({
  unlocked: false,
}));

/**
 * Starts sound now. Call it from a click or key press, or when the browser already allows
 * sound without one (see {@link autoplayAllowed}).
 */
export function startSound() {
  const first = getAudio() === null;
  const g = unlockAudio();
  if (!first || !g) return;
  const sync = () => {
    if (g.ctx.state === "running")
      useAudioUnlocked.setState({ unlocked: true });
  };
  g.ctx.addEventListener("statechange", sync);
  sync();
  void loadCardSounds(g);
  apply(useSound.getState());
}

/**
 * Chrome and Firefox can tell whether this page may play sound before any click, for example
 * for players whose browser already trusts the site. Safari can't, and then it's no.
 */
function autoplayAllowed(): boolean {
  const nav = navigator as Navigator & {
    getAutoplayPolicy?: (type: "audiocontext") => string;
  };
  try {
    return nav.getAutoplayPolicy?.("audiocontext") === "allowed";
  } catch {
    return false;
  }
}

/**
 * Sets up sound once, at start: right away when the browser allows it, otherwise with the
 * first click or key press. It pauses while the tab is hidden and follows the sound settings.
 */
export function initSound() {
  if (autoplayAllowed()) startSound();
  // On touch screens only the end of a tap counts as a gesture, so listen to both.
  for (const type of ["pointerdown", "pointerup", "keydown"]) {
    window.addEventListener(type, startSound, { capture: true });
  }
  document.addEventListener("visibilitychange", () => {
    const g = getAudio();
    if (!g) return;
    if (document.hidden) void g.ctx.suspend();
    else void g.ctx.resume();
  });
  useSound.subscribe(apply);
}
