import { useId, useState } from "react";
import { type SoundKind, useSound } from "../audio/settings";
import { type Level, useSettings } from "../game/settings";
import { useGame } from "../game/store";
import { GearIcon } from "./icons";
import { chalkboard, outlineButton } from "./styles";

const SOUNDS: { kind: SoundKind; label: string; hint: string }[] = [
  { kind: "music", label: "Muziek", hint: "Stille jazz van een pianotrio" },
  {
    kind: "effects",
    label: "Kaarten en tafel",
    hint: "Schudden, delen, leggen en kloppen",
  },
];

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`size-5 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export const ROW =
  "flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-chalk/10 focus-visible:outline-2 focus-visible:outline-chalk";

function RowText({ label, hint }: { label: string; hint: string }) {
  return (
    <span>
      <span className="block font-body text-[15px] font-bold">{label}</span>
      <span className="block font-body text-xs text-chalk/75">{hint}</span>
    </span>
  );
}

/** One on/off switch in the menu. */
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
      className={ROW}
    >
      <RowText label={label} hint={hint} />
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

const LEVELS: { level: Level; label: string; hint: string }[] = [
  {
    level: "standard",
    label: "Makkelijk",
    hint: "Je ziet welke kaarten passen",
  },
  {
    level: "hard",
    label: "Standaard",
    hint: "Geen hulp, zoals aan een echte tafel",
  },
];

/** At a table its own level counts, chosen when it was opened. */
function TableLevel({ level }: { level: Level }) {
  const choice = LEVELS.find((l) => l.level === level) ?? LEVELS[0];
  return (
    <div className="px-2 py-1.5">
      <RowText
        label={`Niveau aan deze tafel: ${choice?.label ?? ""}`}
        hint="Gekozen toen de tafel geopend werd"
      />
    </div>
  );
}

/** Standard or hard: two radio buttons side by side, drawn as one switch with two halves. */
function LevelChoice() {
  const level = useSettings((s) => s.level);
  const setLevel = useSettings((s) => s.setLevel);
  const clearSelection = useGame((s) => s.clearSelection);
  const name = useId();
  const current = LEVELS.find((l) => l.level === level) ?? LEVELS[0];

  const choose = (next: Level) => {
    if (next === level) return;
    // A choice made with the other level's rules may not make sense any more.
    clearSelection();
    setLevel(next);
  };

  return (
    <div className="px-2 py-1.5">
      <RowText label="Niveau" hint={current?.hint ?? ""} />
      <fieldset className="mt-2 grid grid-cols-2 gap-1 rounded-md border-2 border-chalk/40 p-0.5">
        <legend className="sr-only">Niveau</legend>
        {LEVELS.map((l) => (
          <label
            key={l.level}
            className={`flex min-h-9 cursor-pointer items-center justify-center rounded font-body text-sm font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-chalk ${level === l.level ? "bg-beermat text-maroon" : "text-chalk hover:bg-chalk/10"}`}
          >
            <input
              type="radio"
              name={name}
              value={l.level}
              checked={level === l.level}
              onChange={() => choose(l.level)}
              className="sr-only"
            />
            {l.label}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

/** What the sound row says while it is folded: how many of the sounds are on. */
function soundSummary(on: number): string {
  if (on === SOUNDS.length) return "Alles aan";
  if (on === 0) return "Alles uit";
  return `${on} van de ${SOUNDS.length} aan`;
}

/** The sound switches, folded under one row so the menu stays short. */
function SoundSettings() {
  const settings = useSound();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const on = SOUNDS.filter((s) => settings[s.kind]).length;

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className={ROW}
      >
        <RowText label="Geluid" hint={soundSummary(on)} />
        <Chevron open={open} />
      </button>
      <div
        id={listId}
        hidden={!open}
        className="mt-1.5 ml-2 border-l-2 border-chalk/25 pl-2"
      >
        {SOUNDS.map((sound) => (
          <Switch
            key={sound.kind}
            label={sound.label}
            hint={sound.hint}
            on={settings[sound.kind]}
            onToggle={() => settings.toggle(sound.kind)}
          />
        ))}
      </div>
    </div>
  );
}

/** The settings themselves: the level, thinking time for the grandmothers, and the sounds. */
export function SettingsPanel() {
  const thinking = useSettings((s) => s.thinking);
  const toggleThinking = useSettings((s) => s.toggleThinking);
  const tableLevel = useGame((s) => s.tableLevel);

  return (
    <>
      {tableLevel ? (
        <TableLevel level={tableLevel} />
      ) : (
        <>
          <LevelChoice />
          <Switch
            label="Bedenktijd"
            hint={
              thinking
                ? "De oma's denken even na voor ze spelen"
                : "De oma's spelen meteen"
            }
            on={thinking}
            onToggle={toggleThinking}
          />
        </>
      )}
      <SoundSettings />
    </>
  );
}

/**
 * A gear button that opens a small chalkboard with the settings. It uses the browser's
 * popover, which closes with Esc or a click elsewhere.
 */
export function SettingsMenu({ className = "" }: { className?: string }) {
  const id = useId();

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label="Instellingen"
        title="Instellingen"
        className={`${outlineButton} px-3 ${className}`}
      >
        <GearIcon />
      </button>
      <div
        id={id}
        popover="auto"
        className={`${chalkboard} pointer-events-auto fixed inset-auto top-16 right-3 m-0 w-72 max-w-[calc(100vw-1.5rem)] border-[5px] p-3 text-chalk sm:top-20 sm:right-6`}
      >
        <p className="px-2 pb-1 font-chalk text-xl">Instellingen</p>
        <SettingsPanel />
      </div>
    </>
  );
}
