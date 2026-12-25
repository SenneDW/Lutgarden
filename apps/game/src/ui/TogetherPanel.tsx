import {
  CODE_LENGTH,
  cleanCode,
  cleanName,
  NAME_MAX,
  NAME_MIN,
  type NewTable,
} from "@lutgarden/table";
import { type FormEvent, useId, useRef, useState } from "react";
import { useHub } from "../game/hub";
import { useSettings } from "../game/settings";
import {
  codeFromUrl,
  EXAMPLE_CODE,
  rememberName,
  savedName,
  useTables,
} from "../game/tables";
import { chalkLink } from "./HangingBoard";
import { TableFields } from "./home/TableFields";
import { outlineButton, primaryButton } from "./styles";

/** A text field, as tall as the buttons (no margin of its own, so it lines up beside one). */
const field =
  "pointer-events-auto block min-h-11 w-full rounded-md border-2 border-chalk/50 bg-wood-dark/30 px-3 py-1.5 font-body text-[17px] text-chalk placeholder:text-chalk/45 focus-visible:border-chalk focus-visible:outline-none";
const label = "block text-left font-body text-sm font-bold text-chalk";

/** A new table as you find it: for the game you came from, with room for four. */
function firstSettings(): NewTable {
  return {
    game: useHub.getState().game,
    seats: 4,
    level: "hard",
    // The grandmothers at a table play at the level you last chose for playing alone.
    strength: useSettings.getState().strength,
    quick: false,
  };
}

/**
 * Playing together: your name, then a new table or the code of someone else's. With a code in
 * the address (a link someone sent), joining comes first: the table knows which game it plays.
 */
export function TogetherPanel({
  codeFirst = false,
  onBack,
  onOpenPrivacy,
}: {
  /** You said you have a code: that comes first, as with one in the address. */
  codeFirst?: boolean;
  onBack: () => void;
  onOpenPrivacy: () => void;
}) {
  const open = useTables((s) => s.open);
  const join = useTables((s) => s.join);
  const opening = useTables((s) => s.opening);
  const connecting = useTables((s) => s.status === "connecting");
  const busy = opening || connecting;
  const [name, setName] = useState(savedName);
  const [settings, setSettings] = useState(firstSettings);
  const [urlCode] = useState(codeFromUrl);
  const [code, setCode] = useState(urlCode ?? "");
  const joining = codeFirst || urlCode !== null;
  const [hint, setHint] = useState<string | null>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const ids = { name: useId(), code: useId(), hint: useId() };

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
      void open(settings, clean);
    }
  };

  const joinTable = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const clean = checkedName();
    if (!clean) return;
    const table = cleanCode(code);
    if (!table) {
      setHint(`Een code heeft ${CODE_LENGTH} letters, zoals ${EXAMPLE_CODE}.`);
      return;
    }
    setHint(null);
    join(table, clean);
  };

  const joinForm = (
    <form onSubmit={joinTable} className="mt-3 text-left">
      <label htmlFor={ids.code} className={label}>
        {urlCode && "Je bent uitgenodigd aan tafel"}
        {!urlCode && (joining ? "Je code" : "Of schuif aan met een code")}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={ids.code}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder={EXAMPLE_CODE}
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
          className={`${joining ? primaryButton : outlineButton} shrink-0 disabled:opacity-60`}
        >
          Schuif aan
        </button>
      </div>
    </form>
  );

  const newTable = (
    <div className="mt-3">
      <p className={`${label} ${joining ? "" : "short:hidden"}`}>
        {joining ? "Of open een nieuwe tafel" : "Een nieuwe tafel"}
      </p>
      <div className="mt-1">
        <TableFields value={settings} onChange={setSettings} />
      </div>
      <button
        type="button"
        onClick={openTable}
        disabled={busy}
        className={`${joining ? outlineButton : primaryButton} mt-3 w-full disabled:opacity-60`}
      >
        {busy ? "Even geduld…" : "Open een tafel"}
      </button>
    </div>
  );

  return (
    <div className="animate-fade-in">
      <p className="font-body text-[15px] leading-snug text-chalk/80 text-pretty short:hidden">
        Speel met anderen aan één tafel, elk op je eigen toestel. Lege stoelen
        vul je met oma's.
      </p>
      <div className="mt-3 flex items-center gap-3 short:mt-0">
        <label htmlFor={ids.name} className={`${label} w-16 shrink-0`}>
          Je naam
        </label>
        <input
          ref={nameField}
          id={ids.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="nickname"
          maxLength={NAME_MAX + 4}
          aria-describedby={hint ? ids.hint : undefined}
          className={field}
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
      {joining ? (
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
      <div className="mt-2 flex justify-center gap-1 short:mt-1.5">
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
