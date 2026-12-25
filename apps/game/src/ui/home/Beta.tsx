/** The game is still being worked on: say so, quietly. */
export function Beta({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block rounded-full border border-cream/40 px-2 py-px align-middle font-body text-[10px] leading-normal font-bold tracking-wider text-cream/80 uppercase not-italic ${className}`}
    >
      Beta
    </span>
  );
}
