import { useId } from "react";
import { type SoundKind, useSound } from "../audio/settings";
import { chalkboard, outlineButton } from "./styles";

const CHOICES: { kind: SoundKind; label: string; hint: string }[] = [
  { kind: "music", label: "Muziek", hint: "Rustige jazz op de piano" },
  { kind: "ambience", label: "Café", hint: "Geroezemoes van een vol café" },
  {
    kind: "effects",
    label: "Kaarten en tafel",
    hint: "Schudden, delen, leggen en kloppen",
  },
];

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 9h3l5-4v14l-5-4H4z" fill="currentColor" />
      {muted ? (
        <path d="m16 9 5 6m0-6-5 6" />
      ) : (
        <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
      )}
    </svg>
  );
}

/** One on/off switch in the sound menu. */
function Switch({
  label,
  hint,
  on,
  onToggle,
}: {
  label: string;
  hint: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-chalk/10 focus-visible:outline-2 focus-visible:outline-chalk"
    >
      <span>
        <span className="block font-body text-[15px] font-bold">{label}</span>
        <span className="block font-body text-xs text-chalk/75">{hint}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 shrink-0 rounded-full border-2 transition-colors motion-reduce:transition-none ${on ? "border-beermat bg-beermat" : "border-chalk/70 bg-transparent"}`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full transition-[left] motion-reduce:transition-none ${on ? "left-[22px] bg-maroon" : "left-0.5 bg-chalk/70"}`}
        />
      </span>
    </button>
  );
}

/**
 * A speaker button that opens a small chalkboard with the sound switches. It uses the
 * browser's popover, which closes with Esc or a click elsewhere.
 */
export function SoundMenu({ className = "" }: { className?: string }) {
  const settings = useSound();
  const id = useId();
  const silent = !settings.music && !settings.ambience && !settings.effects;

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={silent ? "Geluid (uit)" : "Geluid"}
        className={`${outlineButton} px-3 ${className}`}
      >
        <SpeakerIcon muted={silent} />
      </button>
      <div
        id={id}
        popover="auto"
        className={`${chalkboard} pointer-events-auto fixed inset-auto top-16 right-3 m-0 w-72 max-w-[calc(100vw-1.5rem)] border-[5px] p-3 text-chalk sm:top-20 sm:right-6`}
      >
        <p className="px-2 pb-1 font-chalk text-xl">Geluid</p>
        {CHOICES.map((choice) => (
          <Switch
            key={choice.kind}
            label={choice.label}
            hint={choice.hint}
            on={settings[choice.kind]}
            onToggle={() => settings.toggle(choice.kind)}
          />
        ))}
      </div>
    </>
  );
}
