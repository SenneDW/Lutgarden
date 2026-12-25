import { type GameView, legalMoves, mySituation } from "@lutgarden/wippen";
import type { ReactNode } from "react";
import { cardName } from "../../game/cardNames";
import { useMotion } from "../../game/motion";
import { useHard } from "../../game/store";
import {
  type Choice,
  chosenCard,
  chosenFromPot,
  movesFor,
  myHand,
} from "../../game/wippen/choice";
import { useWippen } from "../../game/wippen/store";
import { CardChip, CardChips } from "../CardChip";
import { capital, Dots } from "../HudBits";
import { chalkboard, outlineButton, primaryButton } from "../styles";
import { moveLabel, refusalText, stackName } from "./sentences";

/** What you can do now, in a sentence. With help it says whether you can take or build. */
function statusText(
  view: GameView,
  choice: Choice,
  dealing: boolean,
  help: boolean,
): ReactNode {
  const name = (player: number) =>
    view.players[player]?.name ?? `Speler ${player + 1}`;
  if (dealing) {
    return (
      <>
        {view.dealer === view.me ? "Je deelt" : `${name(view.dealer)} deelt`} de
        kaarten
        <Dots />
      </>
    );
  }
  if (view.current !== view.me) {
    return (
      <>
        {capital(name(view.current))} denkt na
        <Dots />
      </>
    );
  }
  const card = chosenCard(view, choice);
  const pot = chosenFromPot(view, choice);
  if (card && pot.length > 0) {
    return (
      <>
        Je speelt <CardChip card={card.face} /> met <CardChips cards={pot} />{" "}
        uit de pot.
      </>
    );
  }
  if (pot.length > 0) {
    return (
      <>
        Je koos <CardChips cards={pot} />. Kies nu een kaart uit je hand.
      </>
    );
  }
  const now = help ? mySituation(view) : null;
  const moves = now ? legalMoves(now).filter((m) => m.type !== "lay") : null;
  if (card) {
    const works = moves?.some((m) => m.cardId === card.id);
    return (
      <>
        Je speelt <CardChip card={card.face} />.{" "}
        {moves && !works
          ? "Daarmee kan je niets nemen of bouwen, wel in de pot leggen."
          : "Tik in de pot aan wat je ermee wil nemen of bouwen, of leg ze in de pot."}
      </>
    );
  }
  if (moves && moves.length > 0) {
    return "Jij bent aan de beurt. Met de kaarten die omhoog komen, kan je nemen of bouwen.";
  }
  if (moves) {
    return "Je kan niets nemen of bouwen: leg een kaart in de pot.";
  }
  return "Jij bent aan de beurt: kies een kaart uit je hand.";
}

/**
 * Your hand and the pot as buttons, for who plays with the keyboard or a screen reader. They only
 * come into view when one of them has the focus.
 */
function CardButtons({ view, choice }: { view: GameView; choice: Choice }) {
  const toggleCard = useWippen((s) => s.toggleCard);
  const dealing = useMotion((s) => s.dealing);
  if (dealing) return null;
  const button = (chosen: boolean) =>
    `rounded border-2 px-2 py-1 font-body text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalk ${chosen ? "border-beermat bg-beermat text-maroon" : "border-chalk/40 text-chalk"}`;
  return (
    <div
      className={`${chalkboard} pointer-events-auto max-w-2xl gap-x-6 gap-y-2 border-[5px] px-3 py-2 not-focus-within:sr-only focus-within:flex focus-within:flex-wrap focus-within:justify-center`}
    >
      <fieldset className="flex flex-wrap items-center gap-1.5">
        <legend className="float-left mr-1 font-chalk text-chalk">
          Je hand
        </legend>
        {myHand(view).map(({ id, face }) => (
          <button
            key={id}
            type="button"
            aria-pressed={choice.card === id}
            onClick={() => toggleCard(id)}
            className={button(choice.card === id)}
          >
            {cardName(face)}
          </button>
        ))}
      </fieldset>
      {view.pot.length > 0 && (
        <fieldset className="flex flex-wrap items-center gap-1.5">
          <legend className="float-left mr-1 font-chalk text-chalk">
            De pot
          </legend>
          {view.pot.map((stack) => {
            const id = stack.cards[0]?.id ?? "";
            const chosen = choice.pot.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={chosen}
                onClick={() => toggleCard(id)}
                className={button(chosen)}
              >
                {stackName(stack)}
              </button>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}

/** The sentence about your turn, and a button for every move your choice can be. */
export function TurnControls() {
  const view = useWippen((s) => s.view);
  const choice = useWippen((s) => s.choice);
  const refused = useWippen((s) => s.refused);
  const act = useWippen((s) => s.act);
  const clearSelection = useWippen((s) => s.clearSelection);
  const dealing = useMotion((s) => s.dealing);
  const help = !useHard();
  const myTurn = !dealing && view.current === view.me;
  const moves = myTurn ? movesFor(view, choice) : [];
  const any = choice.card !== null || choice.pot.length > 0;
  const statusKey = dealing
    ? "deal"
    : `${view.turn}-${choice.card}-${choice.pot.length}-${refused?.problem}`;

  return (
    <>
      <CardButtons view={view} choice={choice} />
      <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
        <p
          aria-live="polite"
          className={`${chalkboard} max-w-xl border-[5px] px-4 py-1.5 text-center font-chalk text-[15px] leading-snug text-chalk text-balance sm:text-[17px]`}
        >
          <span key={statusKey} className="inline-block animate-fade-in">
            {refused && myTurn
              ? refusalText(view, refused.action, refused.problem)
              : statusText(view, choice, dealing, help)}
          </span>
        </p>
        {!dealing && any && (
          <div className="flex shrink-0 animate-pop-in flex-wrap justify-center gap-2 sm:gap-3">
            {moves.map((move, i) => (
              <button
                key={move.type === "build" ? `build-${move.value}` : move.type}
                type="button"
                onClick={() => act(move)}
                className={i === 0 ? primaryButton : outlineButton}
              >
                {moveLabel(view, move)}
              </button>
            ))}
            <button
              type="button"
              onClick={clearSelection}
              className={outlineButton}
            >
              Wis keuze
            </button>
          </div>
        )}
      </div>
    </>
  );
}
