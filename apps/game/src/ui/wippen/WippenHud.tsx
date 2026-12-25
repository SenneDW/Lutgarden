import type { GameView, LastMove } from "@lutgarden/wippen";
import { type ReactNode, useEffect, useState } from "react";
import { useMotion } from "../../game/motion";
import { useGame } from "../../game/store";
import { useTables } from "../../game/tables";
import { useWippen } from "../../game/wippen/store";
import { CardChip, CardChips } from "../CardChip";
import { BeerMat, cardsWord, noteFade, PhoneMenu } from "../HudBits";
import { BookIcon, HomeIcon } from "../icons";
import { SettingsMenu } from "../SettingsMenu";
import { chalkboard, outlineButton } from "../styles";
import {
  LeaveTableButton,
  PauseButton,
  PauseCard,
  TableVote,
  TurnClock,
} from "../TableBits";
import { RoundSummary } from "./RoundSummary";
import { wipsWord } from "./sentences";
import { BuildTags, SeatTags, WipMoment } from "./TableTags";
import { TurnControls } from "./TurnControls";

/** What someone did, as it goes on after their name: "nam 4♦ met 4♠". */
function deedText({ kind, card, taken, build }: LastMove): ReactNode {
  const played = <CardChip card={card} />;
  if (kind === "take") {
    return (
      <>
        nam <CardChips cards={taken} /> met {played}
      </>
    );
  }
  if (!build) return <>legde {played} in de pot</>;
  const how = build.raised
    ? `boven tot ${build.value}`
    : `${build.double ? "dubbel " : ""}voor ${build.value}`;
  return (
    <>
      bouwde {how} met {played}
    </>
  );
}

/** One line about a turn, so you can follow what the others did. */
function lastMoveText(move: LastMove, view: GameView): ReactNode {
  const name = (player: number) =>
    player === view.me ? "Je" : (view.players[player]?.name ?? "Iemand");
  const { leftover } = move;
  return (
    <>
      {name(move.player)} {move.timeout && "was te laat en "}
      {deedText(move)}.{move.wip && <strong> Wip!</strong>}
      {leftover &&
        ` ${name(leftover.player)} nam het laatst en krijgt nog ${cardsWord(leftover.count)} uit de pot.`}
      {move.dealt && " Iedereen krijgt vier nieuwe kaarten."}
    </>
  );
}

/** Whether the round is over and its last cards, and what was left in the pot, lie on their piles. */
function useRoundSettled(roundDone: boolean): boolean {
  const settledAt = useMotion((s) => s.settledAt);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!roundDone) {
      setSettled(false);
      return;
    }
    const wait = Math.max(0, settledAt - Date.now());
    const timer = setTimeout(() => setSettled(true), wait);
    return () => clearTimeout(timer);
  }, [roundDone, settledAt]);
  return roundDone && settled;
}

/** Everything of Wippen that isn't on the table: plain HTML on top of the 3D view. */
export function WippenHud({ onOpenRules }: { onOpenRules: () => void }) {
  const view = useWippen((s) => s.view);
  const recent = useWippen((s) => s.recent);
  const together = useWippen((s) => s.remote);
  const paused = useTables((s) => s.table?.phase === "paused");
  const goHome = useGame((s) => s.goHome);
  const roundDone = view.phase !== "playing";
  const counting = useRoundSettled(roundDone);
  const myWips = view.players[view.me]?.wips.length ?? 0;
  const mat = {
    players: view.players,
    round: view.round,
    limit: view.scoreTarget,
    title: "PUNTEN",
    label: "Punten",
  };

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-6">
      <SeatTags view={view} />
      <BuildTags view={view} />
      <WipMoment view={view} />
      <header className="relative flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div
            className={`${chalkboard} animate-drop-in border-4 px-2.5 py-1 sm:border-8 sm:px-5 sm:py-2`}
          >
            <h1 className="sr-only font-chalk text-3xl leading-tight text-chalk sm:not-sr-only sm:block">
              Wippen
            </h1>
            <p className="font-chalk text-base leading-tight text-chalk sm:font-body sm:text-[15px] sm:font-bold sm:text-chalk/85">
              Ronde {view.round} · tot {view.scoreTarget}
              <span className="hidden sm:inline"> punten</span>
            </p>
            {!roundDone && (
              <p className="font-chalk text-sm leading-tight text-chalk/80 sm:font-body sm:text-[15px] sm:font-bold sm:text-chalk/85">
                {view.stock.length > 0
                  ? `Nog ${view.stock.length} te delen`
                  : "Laatste kaarten"}
              </p>
            )}
            {myWips > 0 && (
              <p className="font-chalk text-sm leading-tight text-beermat sm:font-body sm:text-[15px] sm:font-bold">
                Jij hebt {wipsWord(myWips)}
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-col items-end gap-4">
            <div className="flex items-start gap-2 sm:hidden">
              <BeerMat {...mat} />
              <div className="animate-drop-in [animation-delay:80ms]">
                <PhoneMenu
                  together={together}
                  onHome={goHome}
                  onOpenRules={onOpenRules}
                />
              </div>
            </div>
            <nav
              aria-label="Spel"
              className="hidden animate-drop-in gap-2 [animation-delay:80ms] sm:flex"
            >
              {together ? (
                <LeaveTableButton />
              ) : (
                <button
                  type="button"
                  onClick={goHome}
                  aria-label="Menu"
                  title="Menu"
                  className={`${outlineButton} px-3`}
                >
                  <HomeIcon />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenRules}
                aria-label="Spelregels"
                title="Spelregels"
                className={`${outlineButton} px-3`}
              >
                <BookIcon />
              </button>
              <SettingsMenu />
            </nav>
            <BeerMat {...mat} className="hidden sm:mr-4 sm:flex" />
          </div>
        </div>
        {!counting && recent.length > 0 && (
          <ol
            aria-label="Vorige zetten"
            className="flex flex-col items-start gap-1.5"
          >
            {recent.map(({ turn, move }, i) => (
              <li
                key={turn}
                className={`max-w-xs animate-slip-in rounded-sm bg-beermat px-3 py-1.5 text-sm leading-snug text-ink shadow-[0_2px_6px_rgb(0_0_0/0.4)] text-pretty ${i % 2 === 0 ? "-rotate-1" : "rotate-[0.6deg]"} ${noteFade(i, recent.length, view.players.length)}`}
              >
                {lastMoveText(move, view)}
              </li>
            ))}
          </ol>
        )}
      </header>

      <footer className="relative flex flex-col items-center gap-2.5 pb-[env(safe-area-inset-bottom)]">
        {roundDone ? (
          counting && <RoundSummary />
        ) : paused ? (
          <PauseCard />
        ) : (
          <>
            {together && <TableVote />}
            {together && (
              <div className="flex items-center gap-2">
                <PauseButton />
                <TurnClock />
              </div>
            )}
            <TurnControls />
          </>
        )}
      </footer>
    </div>
  );
}
