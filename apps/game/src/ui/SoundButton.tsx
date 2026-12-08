import { useSound } from "../audio/settings";
import { startSound, useAudioUnlocked } from "../audio/sound";
import { SpeakerIcon } from "./icons";
import { outlineButton } from "./styles";

/**
 * "Geluid aan", next to the settings until sound plays. Browsers keep a page silent until the
 * player clicks or presses a key; this gives that first click an obvious place. Any other
 * click starts the sound too, and then the button goes away. Hidden when every sound is off.
 */
export function SoundButton() {
  const unlocked = useAudioUnlocked((s) => s.unlocked);
  const wanted = useSound((s) => s.music || s.effects);
  if (unlocked || !wanted) return null;

  return (
    <button
      type="button"
      onClick={startSound}
      className={`${outlineButton} gap-2 px-3`}
    >
      <SpeakerIcon />
      Geluid aan
    </button>
  );
}
