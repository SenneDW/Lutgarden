import type { ReactNode } from "react";
import { chalkboard } from "./styles";

/**
 * A chalkboard hanging on a string from a nail, above the café table: the home menu and the
 * waiting room at a table. `leaving` lets it swing off before the game starts.
 */
export function HangingBoard({
  labelledBy,
  leaving = false,
  wide = false,
  children,
}: {
  labelledBy: string;
  leaving?: boolean;
  /** Room for a picture beside the text, as for the games on the hub. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={`relative w-full ${wide ? "max-w-[31rem]" : "max-w-[25rem]"} origin-top ${leaving ? "animate-unhang" : "animate-hang"}`}
    >
      {/* The string and the nail the board hangs from. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 24"
        preserveAspectRatio="none"
        className="mx-auto block h-7 w-1/2 short:h-4"
      >
        <polyline
          points="2,24 50,3 98,24"
          fill="none"
          stroke="#c9b48a"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute top-0 left-1/2 size-3 -translate-x-1/2 rounded-full bg-[#a08c68] shadow-[0_1px_2px_rgb(0_0_0/0.6)]"
      />
      <div
        className={`${chalkboard} pointer-events-auto border-8 px-6 pt-4 pb-6 text-center sm:px-8 sm:border-[10px] short:pb-4`}
      >
        {children}
      </div>
    </section>
  );
}

/** The layer the board hangs in: centred on a phone, to the left on a wide screen. */
export const boardLayer =
  "pointer-events-none absolute inset-0 flex justify-center overflow-y-auto p-4 pt-14 pb-10 sm:items-center sm:justify-start sm:p-10 lg:pl-20 sm:short:py-2";

/** A thin chalk line between the title and what follows. */
export function ChalkRule() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto my-3 h-0.5 w-2/3 rounded-full bg-chalk/25 short:my-2"
    />
  );
}

/** A text button on the chalkboard, for "Terug" and the like; 40 px tall, so it's easy to tap. */
export const chalkLink =
  "pointer-events-auto inline-flex min-h-10 items-center rounded-sm px-2 font-body text-[15px] text-chalk/80 underline underline-offset-4 hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalk";
