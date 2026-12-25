import type { GameId } from "@lutgarden/table";
import type { Ref } from "react";
import { GRANDMOTHERS, type Grandmother } from "../../game/opponents";
import { TABLES_URL } from "../../game/tables";
import { outlineButton, primaryButton } from "../styles";
import { GAME_INTROS, type GameStatus } from "./games";

/** The four grandmothers by name; the ones you beat are crossed out. */
function Progress({ beaten }: { beaten: readonly Grandmother[] }) {
  const all = beaten.length === GRANDMOTHERS.length;
  return (
    <div className="mt-4 short:mt-3">
      <p className="font-body text-sm text-chalk/70">
        {all ? "Je hebt ze alle vier verslagen!" : "Versla ze alle vier:"}
      </p>
      <ul className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 font-chalk text-lg text-chalk sm:gap-x-4 sm:text-xl">
        {GRANDMOTHERS.map((name) => {
          const done = beaten.includes(name);
          return (
            <li
              key={name}
              className={
                done ? "text-chalk/55 line-through decoration-2" : undefined
              }
            >
              {name}
              {done && <span className="sr-only"> (verslagen)</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The menu of one game: go on, start a new one, play together or read the rules. */
export function GameMenu({
  game,
  status,
  newGameRef,
  togetherRef,
  onResume,
  onNewGame,
  onTogether,
  onOpenRules,
}: {
  game: GameId;
  status: GameStatus;
  newGameRef: Ref<HTMLButtonElement>;
  togetherRef: Ref<HTMLButtonElement>;
  onResume: () => void;
  onNewGame: () => void;
  onTogether: () => void;
  onOpenRules: () => void;
}) {
  const { beaten, resume } = status;
  return (
    <>
      <p className="font-body text-[17px] leading-snug text-chalk/85 text-pretty">
        {GAME_INTROS[game].about}
      </p>
      <Progress beaten={beaten} />
      <div className="mt-5 flex flex-col gap-3 short:mt-4 short:gap-2.5">
        {resume && (
          <button
            type="button"
            onClick={onResume}
            className={`${primaryButton} flex-col gap-0 py-1.5 text-base`}
          >
            Verder spelen
            <span className="font-pencil text-[22px] leading-none font-normal text-pencil text-pretty">
              {resume}
            </span>
          </button>
        )}
        <button
          ref={newGameRef}
          type="button"
          onClick={onNewGame}
          className={resume ? outlineButton : `${primaryButton} text-base`}
        >
          Nieuw spel
        </button>
        {TABLES_URL && (
          <button
            ref={togetherRef}
            type="button"
            onClick={onTogether}
            className={outlineButton}
          >
            Samen spelen
          </button>
        )}
        <button type="button" onClick={onOpenRules} className={outlineButton}>
          Spelregels
        </button>
      </div>
    </>
  );
}
