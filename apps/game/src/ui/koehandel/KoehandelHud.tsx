import { useKoehandel } from "../../game/koehandel/store";
import { useMotion } from "../../game/motion";
import { useGame } from "../../game/store";
import { useTables } from "../../game/tables";
import { PhoneMenu } from "../HudBits";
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
import { OverviewButton, OverviewPanel } from "./Overview";
import { ScoreCard } from "./ScoreCard";
import { SeatTags } from "./SeatTags";
import { peopleOf } from "./status";
import { TableNotes } from "./TableNotes";
import { TurnControls } from "./TurnControls";
import { tradeUnderWay, useSettledView } from "./useSettledView";

/** The steps where you need to see what lies in the middle of the table. */
const DECISIONS: ReadonlySet<string> = new Set([
  "bid",
  "decide",
  "pay",
  "respond",
  "reoffer",
]);

/** Everything of Koehandel that isn't on the table: plain HTML on top of the 3D view. */
export function KoehandelHud({ onOpenRules }: { onOpenRules: () => void }) {
  const view = useKoehandel((s) => s.view);
  const together = useKoehandel((s) => s.remote);
  const dealId = useKoehandel((s) => s.dealId);
  const goHome = useGame((s) => s.goHome);
  const dealing = useMotion((s) => s.dealing);
  const paused = useTables((s) => s.table?.phase === "paused") && together;
  const settled = useSettledView();
  const counting = tradeUnderWay(settled, view);
  const over = settled.phase === "match-over";
  const people = peopleOf(view);
  const left = settled.deck.length;

  return (
    <div className="pointer-events-none absolute inset-0 p-3 sm:p-6">
      <SeatTags view={counting ? settled : view} />
      <OverviewPanel view={settled} />
      <header className="relative flex items-start justify-between gap-2 sm:gap-3">
        <div className="flex min-w-0 flex-col items-start gap-2">
          {/* On a phone the newest note takes the place of the board, once there is one. */}
          <div
            className={`${chalkboard} animate-drop-in border-4 px-2.5 py-1 sm:block sm:border-8 sm:px-5 sm:py-2 ${settled.log.length > 0 && !over ? "hidden" : ""}`}
          >
            <h1 className="sr-only font-chalk text-3xl leading-tight text-chalk sm:not-sr-only sm:block">
              Koehandel
            </h1>
            <p className="font-chalk text-base leading-tight text-chalk sm:font-body sm:text-[15px] sm:font-bold sm:text-chalk/85">
              {left === 0
                ? "Alles is geveild"
                : `Nog ${left} ${left === 1 ? "dier" : "dieren"}`}
              {view.quick && left > 0 && (
                <span className="hidden sm:inline"> · per twee geveild</span>
              )}
            </p>
          </div>
          {!dealing && (
            <TableNotes
              key={dealId}
              view={settled}
              people={people}
              deciding={!counting && DECISIONS.has(view.options.kind)}
            />
          )}
        </div>
        <div className="flex shrink-0 animate-drop-in items-start gap-2 [animation-delay:80ms]">
          <OverviewButton view={settled} />
          <div className="sm:hidden">
            <PhoneMenu
              together={together}
              onHome={goHome}
              onOpenRules={onOpenRules}
            />
          </div>
          <nav aria-label="Spel" className="hidden gap-2 sm:flex">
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
        </div>
      </header>

      {/* Not in the flow: a long list of notes must never push your buttons off the screen. */}
      <footer className="absolute inset-x-3 bottom-3 flex flex-col items-center gap-2 pb-[env(safe-area-inset-bottom)] sm:inset-x-6 sm:bottom-4">
        {over ? (
          <ScoreCard view={settled} people={people} />
        ) : paused ? (
          <PauseCard />
        ) : (
          <>
            {together && <TableVote />}
            <TurnControls
              view={counting ? settled : view}
              counting={counting}
              people={people}
              clock={
                together && (
                  <div className="flex shrink-0 items-center gap-2">
                    <PauseButton />
                    <TurnClock />
                  </div>
                )
              }
            />
          </>
        )}
      </footer>
    </div>
  );
}
