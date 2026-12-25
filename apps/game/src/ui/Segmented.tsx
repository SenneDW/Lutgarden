import { useId } from "react";

const label = "block text-left font-body text-sm font-bold text-chalk";

/** A choice of a few options, drawn as one switch with a part per option. */
export function Segmented<T extends string | number>({
  legend,
  options,
  value,
  onChange,
  hint,
}: {
  legend: string;
  /** An option that is `disabled` is shown faded and can't be chosen. */
  options: readonly { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  /** A line under the switch saying what the chosen option means. */
  hint?: string;
}) {
  const name = useId();
  const hintId = useId();
  return (
    <fieldset
      aria-describedby={hint ? hintId : undefined}
      className="mt-3 text-left short:mt-2"
    >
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
              className={`pointer-events-auto flex min-h-10 items-center justify-center rounded font-body text-sm font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-chalk ${value === option.value ? "bg-beermat text-maroon" : option.disabled ? "text-chalk/35" : "cursor-pointer text-chalk hover:bg-chalk/10"}`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                disabled={option.disabled}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </div>
      {hint && (
        <p
          id={hintId}
          className="mt-1 ml-19 font-body text-xs leading-snug text-chalk/70 text-pretty"
        >
          {hint}.
        </p>
      )}
    </fieldset>
  );
}
