import {
  DEFAULT_STRENGTH,
  type GameId,
  type NewTable,
  SEATS,
  type TableView,
} from "@lutgarden/table";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { GAME_NAMES } from "../game/hub";
import { STRENGTH_LABELS } from "../game/opponents";
import { tableLink, useTables } from "../game/tables";
import { boardLayer, ChalkRule, chalkLink, HangingBoard } from "./HangingBoard";
import { TableFields } from "./home/TableFields";
import { levelHint, levelLabel } from "./levels";
import { SettingsMenu } from "./SettingsMenu";
import { outlineButton, primaryButton } from "./styles";
import { chairName } from "./TableBits";

/** The settings of a table, all of them, as a settings message wants them. */
function settingsOf(table: TableView): NewTable {
  return {
    game: table.gameId,
    seats: table.seats,
    level: table.level,
    // An older table server sends no strength: its grandmothers play Moeilijk.
    strength: table.strength ?? DEFAULT_STRENGTH,
    quick: table.quick,
  };
}

/**
 * How the table plays, in one line that everyone at it sees, and each change as it is made. For
 * whoever opened the table there is a button to change it.
 */
function TableSummary({
  settings,
  change,
}: {
  settings: NewTable;
  /** The button to change the settings, for the host. */
  change?: ReactNode;
}) {
  const { game, seats, level, strength, quick } = settings;
  const summary = [
    `${seats} stoelen`,
    levelLabel(level),
    game === "koehandel" && (quick ? "vluggertje" : "volledig spel"),
    `oma's ${STRENGTH_LABELS[strength].toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div>
      <div aria-live="polite">
        {/* A new key on every change, so a change fades in where everyone can see it. */}
        <p
          key={`${game} ${summary}`}
          className="animate-fade-in font-body text-[15px] text-chalk/85 text-pretty"
        >
          <span className="sr-only">{GAME_NAMES[game]}: </span>
          {summary}
        </p>
      </div>
      {change || (
        <p className="font-body text-xs text-chalk/65 text-pretty">
          {levelHint(level, game)}.
        </p>
      )}
    </div>
  );
}

/** The link to the table, with a button that copies it. */
function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const link = tableLink(code);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // No clipboard (an old browser, or not allowed): the link is there to select.
    }
  };

  return (
    <div className="mt-3 rounded-md border-2 border-dashed border-chalk/35 px-3 py-2.5 short:mt-2 short:py-1.5">
      <p className="font-body text-sm text-chalk/80">
        Nodig anderen uit met de code of de link:
      </p>
      {/* On a low screen the link hides and the button sits beside the code. */}
      <div className="short:flex short:flex-wrap short:items-center short:justify-between short:gap-x-3">
        <p className="mt-1 font-chalk text-4xl tracking-[0.2em] text-chalk short:text-xl short:tracking-[0.12em] sm:short:text-3xl sm:short:tracking-[0.2em]">
          {code}
        </p>
        <p className="mt-1 font-body text-sm break-all text-chalk/75 select-all short:hidden">
          {link}
        </p>
        <button
          type="button"
          onClick={copy}
          className={`${outlineButton} mt-2 w-full whitespace-nowrap short:mt-1 short:w-auto`}
        >
          {copied ? "Link gekopieerd" : "Kopieer de link"}
        </button>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? "De link is gekopieerd." : ""}
      </span>
    </div>
  );
}

/**
 * The waiting room: who sits where, the code to invite others, and Start for whoever opened
 * the table. Also what you see when a grandmother plays for you.
 */
export function WaitingRoom({ onOpenPrivacy }: { onOpenPrivacy: () => void }) {
  const table = useTables((s) => s.table);
  const send = useTables((s) => s.send);
  const leave = useTables((s) => s.leave);
  const rejoin = useTables((s) => s.rejoin);
  const [fill, setFill] = useState(true);
  // The host is changing the settings: they come in place of the chairs and the code.
  const [changing, setChanging] = useState(false);
  const changeButton = useRef<HTMLButtonElement>(null);
  const doneButton = useRef<HTMLButtonElement>(null);
  const wasChanging = useRef(false);
  useEffect(() => {
    if (changing) doneButton.current?.focus();
    else if (wasChanging.current) changeButton.current?.focus();
    wasChanging.current = changing;
  }, [changing]);

  const leaveButton = (
    <button
      type="button"
      onClick={leave}
      className={`${outlineButton} mt-3 w-full short:mt-2`}
    >
      Verlaat de tafel
    </button>
  );

  if (!table) return null;
  const settings = settingsOf(table);
  const { game } = settings;
  let content: ReactNode;
  if (table.phase !== "waiting") {
    // The game goes on without you: a grandmother took your chair.
    content = (
      <>
        <p className="font-body text-[17px] leading-snug text-chalk/85 text-pretty">
          Je reageerde niet, dus een oma speelt nu voor jou. Neem je plaats
          terug om zelf verder te spelen.
        </p>
        <button
          type="button"
          onClick={rejoin}
          className={`${primaryButton} mt-4 w-full`}
        >
          Neem je plaats terug
        </button>
        {leaveButton}
      </>
    );
  } else {
    const host = table.host;
    const isHost = host !== null && host === table.me;
    const people = table.chairs.filter((c) => c.kind === "person").length;
    const empty = table.chairs.filter((c) => c.kind === "empty").length;
    const needed = Math.min(...SEATS[game]);
    const enough = people + (fill ? empty : 0) >= needed;
    if (isHost && changing) {
      return (
        <WaitingBoard game={game} onOpenPrivacy={onOpenPrivacy}>
          <div className="animate-fade-in">
            <TableFields
              value={settings}
              people={people}
              onChange={(next) => send({ type: "settings", settings: next })}
            />
            <button
              ref={doneButton}
              type="button"
              onClick={() => setChanging(false)}
              className={`${primaryButton} mt-4 w-full short:mt-3`}
            >
              Klaar
            </button>
          </div>
        </WaitingBoard>
      );
    }
    content = (
      <>
        <TableSummary
          settings={settings}
          change={
            isHost && (
              <button
                ref={changeButton}
                type="button"
                onClick={() => setChanging(true)}
                className={chalkLink}
              >
                Ander spel of andere instellingen
              </button>
            )
          }
        />
        <ol
          aria-label="Stoelen"
          className="mt-3 space-y-1 text-left short:mt-2 short:space-y-0"
        >
          {table.chairs.map((chair, i) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: chairs never move.
              key={i}
              className="flex items-baseline justify-between gap-3 border-b border-dashed border-chalk/20 py-1 short:py-0.5"
            >
              <span
                className={`font-chalk text-xl ${chair.kind === "empty" ? "text-chalk/45" : "text-chalk"}`}
              >
                {chair.kind === "empty" ? "Vrij" : chair.name}
              </span>
              <span className="font-body text-xs text-chalk/70">
                {[
                  i === table.me && "jij",
                  i === host && "start het spel",
                  chair.kind === "person" && !chair.connected && "even weg",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </li>
          ))}
        </ol>
        <Invite code={table.code} />
        {isHost ? (
          <div className="mt-4 short:mt-3">
            {empty > 0 && (
              <label className="pointer-events-auto flex min-h-11 cursor-pointer items-center gap-3 text-left font-body text-[15px] text-chalk">
                <input
                  type="checkbox"
                  checked={fill}
                  onChange={(e) => setFill(e.target.checked)}
                  className="size-5 shrink-0 accent-beermat"
                />
                Vul de lege stoelen met oma's
              </label>
            )}
            <button
              type="button"
              onClick={() => send({ type: "start", fill })}
              disabled={!enough}
              className={`${primaryButton} mt-2 w-full text-base disabled:pointer-events-none disabled:opacity-50`}
            >
              Start het spel
            </button>
            {!enough && (
              <p className="mt-2 font-body text-sm text-chalk/80 text-pretty">
                {GAME_NAMES[game]} speel je met minstens {needed}: wacht op een
                medespeler, of vul de stoelen met oma's.
              </p>
            )}
          </div>
        ) : (
          <p className="mt-4 short:mt-3 font-body text-[15px] text-chalk/85 text-pretty">
            {host === null
              ? "Wachten tot het spel begint"
              : `Wachten tot ${chairName(table, host)} het spel start`}
            <span className="thinking-dots" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        )}
        {leaveButton}
      </>
    );
  }

  return (
    <WaitingBoard game={game} onOpenPrivacy={onOpenPrivacy}>
      {content}
    </WaitingBoard>
  );
}

/** The board of the waiting room, with the game of this table as its title. */
function WaitingBoard({
  game,
  onOpenPrivacy,
  children,
}: {
  game: GameId;
  onOpenPrivacy: () => void;
  children: ReactNode;
}) {
  return (
    <div className={boardLayer}>
      <HangingBoard labelledBy="table-title">
        <p className="font-body text-[20px] leading-none text-chalk/80 italic">
          Aan tafel voor
        </p>
        <h1
          key={game}
          id="table-title"
          className="animate-fade-in font-chalk text-4xl leading-tight text-chalk sm:text-5xl sm:short:text-4xl"
        >
          {GAME_NAMES[game]}
        </h1>
        <ChalkRule />
        {children}
        <button
          type="button"
          onClick={onOpenPrivacy}
          className={`${chalkLink} mt-2`}
        >
          Privacy
        </button>
      </HangingBoard>
      <div className="absolute top-3 right-3 animate-fade-in sm:top-6 sm:right-6">
        <SettingsMenu />
      </div>
    </div>
  );
}
