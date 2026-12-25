import { type ReactNode, useEffect, useId, useRef } from "react";
import { paperButton } from "./styles";

interface PaperDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Label of the × button, e.g. "Spelregels sluiten". */
  closeLabel: string;
  /** Room for a wide grid, like the 13 cards of a suit side by side. */
  wide?: boolean;
  /** The button at the bottom: back to the table, or to the menu on the home screen. */
  backLabel?: string;
  children: ReactNode;
}

/**
 * A modal on paper in a wooden frame, with an enamel header: the rules and the card
 * overview. Closes with Esc, the × button, the button at the bottom or a click beside it.
 */
export function PaperDialog({
  open,
  onClose,
  title,
  closeLabel,
  wide = false,
  backLabel = "Terug naar het spel",
  children,
}: PaperDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; keyboard users close with Esc (native to <dialog>) or the buttons.
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog itself, not on its content.
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby={titleId}
      className={`m-auto max-h-[90dvh] ${wide ? "w-[min(60rem,calc(100%-1rem))]" : "w-[min(42rem,calc(100%-2rem))]"} overflow-hidden rounded-md border-[6px] border-frame bg-card p-0 text-ink shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-[2px]`}
    >
      {/* The frame takes 2 × 6 px of the dialog's height: without it, the footer is cut off. */}
      <div className="flex max-h-[calc(90dvh-12px)] flex-col select-text">
        <header className="flex items-center justify-between gap-4 border-b-[6px] border-frame bg-chalkboard px-5 py-3 text-chalk sm:px-7">
          <div>
            <p className="font-body text-lg leading-none text-chalk/70 italic">
              Lutgarden
            </p>
            <h2 id={titleId} className="font-chalk text-3xl">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-2xl leading-none text-chalk/80 transition-colors hover:bg-chalk/10 hover:text-chalk focus-visible:outline-2 focus-visible:outline-chalk"
          >
            ×
          </button>
        </header>
        <div className="overflow-y-auto bg-[radial-gradient(ellipse_at_50%_0%,transparent_55%,rgb(140_105_60/0.12))] px-4 py-6 sm:px-7">
          {children}
        </div>
        <footer className="border-t border-ink/10 px-5 py-3 text-right sm:px-7">
          <button type="button" onClick={onClose} className={paperButton}>
            {backLabel}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
