import { useTables } from "../game/tables";
import { capital } from "./HudBits";
import { paperButton, paperOutlineButton } from "./styles";
import { chairName, clock, joinNames, useServerNow } from "./TableBits";

/**
 * What comes after a round or a match at a table with other people, for every game: the
 * buttons under the score card. Names come from the table's chairs, so it doesn't matter
 * which game was played.
 */

/**
 * At a table, after the last round: ask for another match (everyone at the table has to say
 * yes), or leave. Whoever opened the table can also take it back to the waiting room, to
 * change it or let others sit down.
 */
export function MatchOverButtons() {
  const table = useTables((s) => s.table);
  const send = useTables((s) => s.send);
  const leave = useTables((s) => s.leave);
  if (!table || table.me === null) return null;
  const isHost = table.host === table.me;
  const vote = table.vote?.kind === "rematch" ? table.vote : null;

  const leaveButton = (
    <button type="button" onClick={leave} className={paperOutlineButton}>
      Verlaat de tafel
    </button>
  );
  const reopenButton = isHost && (
    <button
      type="button"
      onClick={() => send({ type: "reopen" })}
      className={`${paperOutlineButton} col-span-2`}
    >
      Terug naar de tafel
    </button>
  );

  if (!vote) {
    return (
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => send({ type: "vote", kind: "rematch", yes: true })}
          className={paperButton}
        >
          Nog een spel
        </button>
        {leaveButton}
        {reopenButton}
      </div>
    );
  }

  const asker = vote.yes[0] ?? 0;
  const toAnswer =
    vote.voters.includes(table.me) && !vote.yes.includes(table.me);
  const waitingFor = vote.voters
    .filter((v) => !vote.yes.includes(v))
    .map((v) => chairName(table, v));
  return (
    <div className="mt-4 rounded-sm border-2 border-dashed border-ink/30 p-3">
      <p className="font-bold text-pretty">
        {asker === table.me
          ? "Je vroeg nog een spel."
          : `${capital(chairName(table, asker))} wil nog een spel spelen. Speel je mee?`}
      </p>
      {toAnswer ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => send({ type: "vote", kind: "rematch", yes: true })}
            className={paperButton}
          >
            Speel mee
          </button>
          <button
            type="button"
            onClick={() => send({ type: "vote", kind: "rematch", yes: false })}
            className={paperOutlineButton}
          >
            Nee, bedankt
          </button>
        </div>
      ) : (
        <p className="mt-1 text-[15px] text-pretty">
          {waitingFor.length > 0
            ? `Wachten op ${joinNames(waitingFor)}.`
            : "Even geduld."}
        </p>
      )}
      <div className="mt-2 grid grid-cols-2 gap-2">
        {asker === table.me && (
          <button
            type="button"
            onClick={() => send({ type: "vote", kind: "rematch", yes: false })}
            className={paperOutlineButton}
          >
            Toch niet
          </button>
        )}
        {leaveButton}
      </div>
    </div>
  );
}

/**
 * At a table, after a round: you say you're ready, and the next round starts when everyone is
 * (or when the time is up). After the last round, see MatchOverButtons.
 */
export function TableRoundButtons({ matchOver }: { matchOver: boolean }) {
  const table = useTables((s) => s.table);
  const send = useTables((s) => s.send);
  const nextRoundAt = table?.nextRoundAt ?? null;
  const now = useServerNow(nextRoundAt !== null && !matchOver);
  if (!table) return null;
  if (matchOver) return <MatchOverButtons />;
  const ready = table.me !== null && table.ready.includes(table.me);
  const waiting = table.chairs.flatMap((c, i) =>
    c.kind === "person" && c.connected && !table.ready.includes(i)
      ? [chairName(table, i)]
      : [],
  );
  const left = nextRoundAt === null ? null : clock(nextRoundAt - now);
  return (
    <div className="mt-4">
      {ready ? (
        <p className="font-bold text-pretty">
          Je bent klaar.{" "}
          {waiting.length > 0 && `Wachten op ${joinNames(waiting)}.`}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => send({ type: "ready" })}
          className={`${paperButton} w-full`}
        >
          Klaar voor de volgende ronde
        </button>
      )}
      {left && (
        <p className="mt-2 text-sm text-ink/75 tabular-nums">
          De volgende ronde begint over {left}, of zodra iedereen klaar is.
        </p>
      )}
    </div>
  );
}
