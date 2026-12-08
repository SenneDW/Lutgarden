import {
  DEFAULT_STRENGTH,
  type NewTable,
  type TableView,
} from "@lutgarden/table";
import { type ReactNode, useEffect, useState } from "react";
import { STRENGTH_LABELS } from "../game/opponents";
import { tableLink, useTables } from "../game/tables";
import { boardLayer, ChalkRule, chalkLink, HangingBoard } from "./HangingBoard";
import { LEVELS } from "./levels";
import { Segmented } from "./Segmented";
import { SettingsMenu } from "./SettingsMenu";
import { StrengthChoice } from "./StrengthChoice";
import { outlineButton, primaryButton } from "./styles";
import { chairName } from "./TableBits";

const SEATS = [2, 3, 4] as const;

/**
 * How the table plays. Whoever opened it changes it here; the others see the settings, and
 * each change as it is made.
 */
function TableSettings({
  table,
  isHost,
}: {
  table: TableView;
  isHost: boolean;
}) {
  const send = useTables((s) => s.send);
  // An older table server sends no strength: its grandmothers play Moeilijk.
  const strength = table.strength ?? DEFAULT_STRENGTH;
  const level = LEVELS.find((l) => l.value === table.level);

  if (!isHost) {
    const summary = `${table.seats} stoelen · ${level?.label ?? ""} · oma's ${STRENGTH_LABELS[strength].toLowerCase()}`;
    return (
      <div aria-live="polite">
        {/* A new key on every change, so a change fades in where everyone can see it. */}
        <p
          key={summary}
          className="animate-fade-in font-body text-[15px] text-chalk/80"
        >
          {summary}
        </p>
        {level && (
          <p className="font-body text-xs text-chalk/65 text-pretty">
            {level.hint}.
          </p>
        )}
      </div>
    );
  }

  const change = (next: Partial<NewTable>) =>
    send({
      type: "settings",
      settings: { seats: table.seats, level: table.level, strength, ...next },
    });
  const people = table.chairs.filter((c) => c.kind === "person").length;
  return (
    <div className="-mt-3 short:-mt-2">
      <Segmented
        legend="Stoelen"
        options={SEATS.map((n) => ({
          value: n,
          label: `${n}`,
          // Fewer chairs than people would leave someone standing.
          disabled: n < people,
        }))}
        value={table.seats}
        onChange={(seats) => change({ seats })}
      />
      <Segmented
        legend="Niveau"
        options={LEVELS}
        value={table.level}
        onChange={(next) => change({ level: next })}
        hint={level?.hint}
      />
      <div className="mt-3 short:mt-2">
        <StrengthChoice
          legend="Niveau van de oma's"
          showLegend
          value={strength}
          onChange={(next) => change({ strength: next })}
        />
      </div>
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
        <p className="mt-1 font-chalk text-4xl short:text-3xl tracking-[0.2em] text-chalk">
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
    const enough = people + (fill ? empty : 0) >= 2;
    content = (
      <>
        <TableSettings table={table} isHost={isHost} />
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
                Wacht op een medespeler, of vul de stoelen met oma's.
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
    <div className={boardLayer}>
      <HangingBoard labelledBy="table-title">
        <p className="font-pencil text-2xl text-chalk/75 short:hidden">
          Samen spelen
        </p>
        <h1
          id="table-title"
          className="font-chalk text-4xl leading-tight text-chalk sm:text-5xl sm:short:text-4xl"
        >
          Aan tafel
        </h1>
        <ChalkRule />
        {content}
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
