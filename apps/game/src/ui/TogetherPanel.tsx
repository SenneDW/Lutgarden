import type { Strength } from "@lutgarden/engine";
import {
  CODE_LENGTH,
  cleanCode,
  cleanName,
  type Level,
  NAME_MAX,
  NAME_MIN,
} from "@lutgarden/table";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useSettings } from "../game/settings";
import { rememberName, savedName, useTables } from "../game/tables";
import { chalkLink } from "./HangingBoard";
import { StrengthChoice } from "./StrengthChoice";
import { outlineButton, primaryButton } from "./styles";

const SEATS = [2, 3, 4] as const;
/** The level codes keep their old names: "hard" is Standaard (see game/settings.ts). */
const LEVELS: { value: Level; label: string }[] = [
  { value: "standard", label: "Makkelijk" },
  { value: "hard", label: "Standaard" },
];

/** A text field, as tall as the buttons (no margin of its own, so it lines up beside one). */
const field =
  "pointer-events-auto block min-h-11 w-full rounded-md border-2 border-chalk/50 bg-wood-dark/30 px-3 py-1.5 font-body text-[17px] text-chalk placeholder:text-chalk/45 focus-visible:border-chalk focus-visible:outline-none";
const label = "block text-left font-body text-sm font-bold text-chalk";

/** A choice of a few options, drawn as one switch with a part per option. */
function Segmented<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="mt-3 text-left short:mt-2">
      <legend className="sr-only">{legend}</legend>
      {/* The name sits beside the switch, so each choice takes one line. */}
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={`${label} w-16 shrink-0`}>
          {legend}
        </span>
        <div
          className="grid flex-1 gap-1 rounded-md border-2 border-chalk/40 p-0.5"
          style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
        >
          {options.map((option) => (
            <label
              key={option.value}
              className={`pointer-events-auto flex min-h-9 cursor-pointer items-center justify-center rounded font-body text-sm font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-chalk ${value === option.value ? "bg-beermat text-maroon" : "text-chalk hover:bg-chalk/10"}`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

/**
 * Playing together: your name, then a new table or the code of someone else's. With a code in
 * the address (a link someone sent), joining comes first.
 */
export function TogetherPanel({
  urlCode,
  onBack,
  onOpenPrivacy,
}: {
  urlCode: string | null;
  onBack: () => void;
  onOpenPrivacy: () => void;
}) {
  const open = useTables((s) => s.open);
  const join = useTables((s) => s.join);
  const opening = useTables((s) => s.opening);
  const connecting = useTables((s) => s.status === "connecting");
  const busy = opening || connecting;
  const [name, setName] = useState(savedName);
  const [seats, setSeats] = useState<2 | 3 | 4>(4);
  const [level, setLevel] = useState<Level>("hard");
  // The grandmothers at a table play at the level you last chose on the home screen.
  const [strength, setStrength] = useState<Strength>(
    () => useSettings.getState().strength,
  );
  const [code, setCode] = useState(urlCode ?? "");
  const [hint, setHint] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const ids = { name: useId(), code: useId(), hint: useId() };
  useEffect(() => heading.current?.focus(), []);

  /** Your name, cleaned up; null (with a hint) when it can't be used. */
  const checkedName = () => {
    const clean = cleanName(name);
    if (!clean) {
      setHint(`Kies een naam van ${NAME_MIN} tot ${NAME_MAX} tekens.`);
      nameField.current?.focus();
    } else {
      rememberName(clean);
    }
    return clean;
  };

  const openTable = () => {
    if (busy) return;
    const clean = checkedName();
    if (clean) {
      setHint(null);
      void open({ seats, level, strength }, clean);
    }
  };

  const joinTable = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const clean = checkedName();
    if (!clean) return;
    const table = cleanCode(code);
    if (!table) {
      setHint(`Een code heeft ${CODE_LENGTH} letters, zoals KLAVR.`);
      return;
    }
    setHint(null);
    join(table, clean);
  };

  const joinForm = (
    <form onSubmit={joinTable} className="mt-4 text-left short:mt-3">
      <label htmlFor={ids.code} className={label}>
        {urlCode
          ? "Je bent uitgenodigd aan tafel"
          : "Of schuif aan met een code"}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={ids.code}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="KLAVR"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={CODE_LENGTH + 2}
          aria-describedby={hint ? ids.hint : undefined}
          className={`${field} font-chalk tracking-[0.25em] uppercase`}
        />
        <button
          type="submit"
          disabled={busy}
          className={`${urlCode ? primaryButton : outlineButton} shrink-0 disabled:opacity-60`}
        >
          Schuif aan
        </button>
      </div>
    </form>
  );

  const newTable = (
    <div className="mt-4 short:mt-3">
      <p className={`${label} ${urlCode ? "" : "short:hidden"}`}>
        {urlCode ? "Of open een nieuwe tafel" : "Een nieuwe tafel"}
      </p>
      <Segmented
        legend="Stoelen"
        options={SEATS.map((n) => ({ value: n, label: `${n}` }))}
        value={seats}
        onChange={setSeats}
      />
      <Segmented
        legend="Niveau"
        options={LEVELS}
        value={level}
        onChange={setLevel}
      />
      <div className="mt-3 short:mt-2">
        <StrengthChoice
          legend="Niveau van de oma's"
          showLegend
          value={strength}
          onChange={setStrength}
        />
      </div>
      <button
        type="button"
        onClick={openTable}
        disabled={busy}
        className={`${urlCode ? outlineButton : primaryButton} mt-4 w-full short:mt-3 disabled:opacity-60`}
      >
        {busy ? "Even geduld…" : "Open een tafel"}
      </button>
    </div>
  );

  return (
    <div className="mt-2 animate-fade-in">
      <h2
        ref={heading}
        tabIndex={-1}
        className="font-chalk text-2xl text-chalk outline-none"
      >
        Samen spelen
      </h2>
      <p className="mt-1 font-body text-[15px] leading-snug text-chalk/80 text-pretty short:hidden">
        Speel met anderen aan één tafel, elk op je eigen toestel. Lege stoelen
        vul je met oma's.
      </p>
      <div className="mt-3 text-left">
        <label htmlFor={ids.name} className={label}>
          Je naam aan tafel
        </label>
        <input
          ref={nameField}
          id={ids.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="nickname"
          maxLength={NAME_MAX + 4}
          aria-describedby={hint ? ids.hint : undefined}
          className={`${field} mt-1`}
        />
      </div>
      {hint && (
        <p
          id={ids.hint}
          role="alert"
          className="mt-2 text-left font-body text-sm font-bold text-beermat"
        >
          {hint}
        </p>
      )}
      {urlCode ? (
        <>
          {joinForm}
          {newTable}
        </>
      ) : (
        <>
          {newTable}
          {joinForm}
        </>
      )}
      <div className="mt-2 flex justify-center gap-1">
        <button type="button" onClick={onBack} className={chalkLink}>
          Terug
        </button>
        <button type="button" onClick={onOpenPrivacy} className={chalkLink}>
          Privacy
        </button>
      </div>
    </div>
  );
}
