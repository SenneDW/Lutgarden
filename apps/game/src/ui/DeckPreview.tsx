import { type Card, standardDeck } from "@lutgarden/engine";
import { useEffect, useRef } from "react";
import { cardName } from "../game/cardNames";
import { drawFace } from "../scene/cardTextures";

function CardCanvas({ card }: { card: Card }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) drawFace(ctx, card);
  }, [card]);
  return (
    <canvas
      ref={ref}
      width={512}
      height={717}
      className="w-full rounded-lg shadow-md"
      aria-label={cardName(card)}
    />
  );
}

/** All 52 card faces side by side, for checking the card art. Open with `?deck`. */
export function DeckPreview() {
  return (
    <main className="min-h-dvh overflow-auto bg-table p-6">
      <h1 className="mb-4 font-serif text-2xl font-semibold text-gold">
        Lutgarden: alle kaarten
      </h1>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-7 lg:grid-cols-13">
        {standardDeck().map((card) => (
          <CardCanvas key={`${card.suit}-${card.rank}`} card={card} />
        ))}
      </div>
    </main>
  );
}
