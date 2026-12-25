import { STRENGTHS, type Strength } from "@lutgarden/engine";
import { useId } from "react";
import { STRENGTH_LABELS } from "../game/opponents";

/**
 * How well the grandmothers play: the four levels next to each other, the chosen one underlined.
 * Every word is always bold, so choosing one never moves the others.
 */
export function StrengthChoice({
  value,
  onChange,
  legend = "Hoe goed spelen de oma's?",
  showLegend = false,
}: {
  value: Strength;
  onChange: (strength: Strength) => void;
  legend?: string;
  /** Shows the legend as a label above the words; otherwise only screen readers read it. */
  showLegend?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className={showLegend ? "text-left" : "text-center"}>
      <legend
        className={
          showLegend
            ? "block font-body text-sm font-bold text-chalk"
            : "sr-only"
        }
      >
        {legend}
      </legend>
      <div
        className={
          showLegend
            ? "-mx-1 mt-0.5 flex flex-wrap justify-between"
            : "-mx-2 flex flex-wrap justify-center"
        }
      >
        {STRENGTHS.map((s) => (
          <label
            key={s}
            className={`pointer-events-auto flex min-h-10 cursor-pointer items-center rounded px-1 font-body text-sm font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-chalk ${value === s ? "text-chalk underline decoration-2 underline-offset-4" : "text-chalk/60 hover:text-chalk"}`}
          >
            <input
              type="radio"
              name={name}
              value={s}
              checked={value === s}
              onChange={() => onChange(s)}
              className="sr-only"
            />
            {STRENGTH_LABELS[s]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
