import { startAmbience } from "./ambience";
import { getAudio, unlockAudio } from "./context";
import { startMusic } from "./music";
import { loadCardSounds } from "./recordings";
import { type SoundKind, type SoundSettings, useSound } from "./settings";

/** How loud each part is when it's on: the music under the game, the café under that. */
const LEVELS: Record<SoundKind, number> = {
  music: 0.55,
  ambience: 0.09,
  effects: 0.9,
};

let stopMusic: (() => void) | null = null;
let stopAmbience: (() => void) | null = null;

/** Turns each part up or down to match the settings, and starts or stops music and café. */
function apply(settings: SoundSettings) {
  const g = getAudio();
  if (!g) return;
  const now = g.ctx.currentTime;
  for (const kind of ["music", "ambience", "effects"] as const) {
    g[kind].gain.setTargetAtTime(settings[kind] ? LEVELS[kind] : 0, now, 0.1);
  }
  if (settings.music && !stopMusic) stopMusic = startMusic(g);
  if (!settings.music && stopMusic) {
    stopMusic();
    stopMusic = null;
  }
  if (settings.ambience && !stopAmbience) stopAmbience = startAmbience(g);
  if (!settings.ambience && stopAmbience) {
    stopAmbience();
    stopAmbience = null;
  }
}

/**
 * Sets up sound once, at start: it begins with the first click or key press (browsers don't
 * allow sound before that), pauses while the tab is hidden and follows the sound settings.
 */
export function initSound() {
  const wake = () => {
    const first = getAudio() === null;
    const g = unlockAudio();
    if (!first || !g) return;
    void loadCardSounds(g);
    apply(useSound.getState());
  };
  // On touch screens only the end of a tap counts as a gesture, so listen to both.
  for (const type of ["pointerdown", "pointerup", "keydown"]) {
    window.addEventListener(type, wake, { capture: true });
  }
  document.addEventListener("visibilitychange", () => {
    const g = getAudio();
    if (!g) return;
    if (document.hidden) void g.ctx.suspend();
    else void g.ctx.resume();
  });
  useSound.subscribe(apply);
}
