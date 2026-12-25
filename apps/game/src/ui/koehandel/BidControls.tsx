import { useEffect, useRef, useState } from "react";
import { clampBid, quickBids } from "../../game/koehandel/bids";
import { outlineButton, primaryButton } from "../styles";

const STEPS = [-100, -10, 10, 100] as const;

/**
 * Bidding: a few amounts for one click, or an amount of your own. Everything above your money
 * goes through that second way, which says what happens if you have to pay it.
 */
export function BidControls({
  min,
  max,
  purse,
  onBid,
  onPass,
}: {
  min: number;
  max: number;
  purse: number;
  onBid: (amount: number) => void;
  onPass: () => void;
}) {
  const [own, setOwn] = useState<number | null>(null);
  const quick = quickBids(min, max, purse);
  // The button you pressed goes away with the other view, so the focus moves along.
  const bid = useRef<HTMLButtonElement>(null);
  const other = useRef<HTMLButtonElement>(null);
  const choosing = own !== null;
  const before = useRef(choosing);
  useEffect(() => {
    if (before.current === choosing) return;
    before.current = choosing;
    (choosing ? bid : other).current?.focus({ preventScroll: true });
  }, [choosing]);

  if (own !== null) {
    const bluff = own > purse;
    const step = (by: number) => (
      <button
        key={by}
        type="button"
        onClick={() => setOwn(clampBid(own + by, min, max))}
        aria-disabled={clampBid(own + by, min, max) === own}
        aria-label={by < 0 ? `${-by} minder` : `${by} meer`}
        className={`${outlineButton} px-2.5! lining-nums tabular-nums aria-disabled:opacity-40`}
      >
        {by < 0 ? `−${-by}` : `+${by}`}
      </button>
    );
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: Escape is a shortcut for the button "Terug".
      <div
        className="flex flex-col items-center gap-2"
        onKeyDown={(e) => {
          if (e.key === "Escape") setOwn(null);
        }}
      >
        {bluff && (
          <p
            role="alert"
            className="max-w-xl rounded-sm bg-maroon px-3 py-1 text-center text-sm leading-snug font-bold text-cream text-balance shadow-[0_2px_6px_rgb(0_0_0/0.4)]"
          >
            Opgelet: je hebt maar {purse}. Moet je {own} betalen, dan ziet
            iedereen al je geld en begint de veiling opnieuw.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="flex items-center gap-1.5">
            {STEPS.slice(0, 2).map(step)}
            <output className="min-w-16 text-center font-chalk text-2xl text-chalk lining-nums tabular-nums [text-shadow:0_1px_3px_rgb(0_0_0/0.7)]">
              {own}
            </output>
            {STEPS.slice(2).map(step)}
          </div>
          <div className="flex gap-2">
            <button
              ref={bid}
              type="button"
              onClick={() => onBid(own)}
              className={bluff ? outlineButton : primaryButton}
            >
              {bluff ? `Toch ${own} bieden` : `Bied ${own}`}
            </button>
            <button
              type="button"
              onClick={() => setOwn(null)}
              className={bluff ? primaryButton : outlineButton}
            >
              Terug
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
      {quick.length > 0 && (
        <div className="flex gap-1.5 sm:gap-2">
          {quick.map((amount, i) => (
            <button
              key={amount}
              type="button"
              onClick={() => onBid(amount)}
              aria-label={`Bied ${amount}`}
              className={`${i === 0 ? primaryButton : outlineButton} px-3! lining-nums tabular-nums sm:px-4!`}
            >
              {i === 0 ? `Bied ${amount}` : amount}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2 sm:gap-3">
        {max >= min && (
          <button
            ref={other}
            type="button"
            onClick={() => setOwn(min)}
            className={outlineButton}
          >
            {quick.length > 0 ? "Ander bod" : "Toch bieden"}
          </button>
        )}
        <button
          type="button"
          onClick={onPass}
          className={quick.length > 0 ? outlineButton : primaryButton}
        >
          Pas
        </button>
      </div>
    </div>
  );
}
