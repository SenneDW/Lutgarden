/** Shared class names for the café look: chalkboards with a wooden frame and cream buttons. */

export const chalkboard =
  "rounded-[4px] border-frame bg-chalkboard bg-[radial-gradient(ellipse_at_25%_15%,rgb(255_255_255/0.07),transparent_65%)] shadow-[0_4px_10px_rgb(0_0_0/0.45)]";

const button =
  "pointer-events-auto inline-flex min-h-11 items-center justify-center gap-1 rounded-md border-2 px-4 py-2 font-body text-[15px] font-bold transition hover:-translate-y-0.5 active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalk";

/** The one main action: a cream button with maroon text. */
export const primaryButton = `${button} border-beermat bg-beermat text-maroon shadow-[0_2px_4px_rgb(0_0_0/0.35)] hover:bg-chalk`;

/** Everything else: a cream outline. */
export const outlineButton = `${button} border-cream/90 bg-wood-dark/30 text-cream hover:bg-cream/10`;

/** The main action on paper (the score card, the rules). */
export const paperButton = `${button} border-maroon bg-maroon text-cream hover:bg-card-red focus-visible:outline-maroon`;

/** A second action on paper: a maroon outline. */
export const paperOutlineButton = `${button} border-maroon bg-transparent text-maroon hover:bg-maroon/10 focus-visible:outline-maroon`;
