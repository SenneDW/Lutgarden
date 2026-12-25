import type { Strength } from "@lutgarden/engine";
import {
  type AnyAction,
  type AnyState,
  type GameId,
  type GameStates,
  SEATS,
} from "./games";
import { moduleOf } from "./modules";
import {
  cleanName,
  DEFAULT_STRENGTH,
  GRANDMOTHERS,
  type Level,
  MISSES_BEFORE_REPLACE,
  NEXT_ROUND_SECONDS,
  type NewTable,
  type TableError,
  type TablePhase,
  type TableView,
  TURN_SECONDS,
  type VoteKind,
} from "./protocol";

/**
 * One table, as pure functions: `reduce` takes the table and something that happened (a
 * player's message, a lost connection, the alarm) and returns the new table. The server only
 * keeps the table, sends every player `viewOf` it and wakes up at `nextWake`. All randomness
 * (the shuffle's seed) and the clock come in from outside, so every step can be tested.
 *
 * The table knows no rules: whatever is played, it goes through that game's `GameModule`.
 */

export interface Chair {
  kind: "person" | "grandmother" | "empty";
  name: string;
  /**
   * A person's secret key. A grandmother playing in a person's chair keeps that person's key,
   * so they can come back; after someone leaves, the key is gone.
   */
  key: string | null;
  connected: boolean;
  /** Turns in a row this person's hourglass ran out. */
  missed: number;
}

export interface Vote {
  kind: VoteKind;
  about: number | null;
  yes: number[];
}

export interface TableState<G extends GameId = GameId> {
  version: 1;
  code: string;
  /** Which game is played here; missing in tables stored when Lutgarde was the only one. */
  gameId?: G;
  seats: number;
  level: Level;
  /** How well the grandmothers play; missing in tables stored before they had levels. */
  strength?: Strength;
  /** Koehandel: the short version. Missing in tables stored before there was one. */
  quick?: boolean;
  phase: TablePhase;
  host: number | null;
  chairs: Chair[];
  /** The game named in `gameId`, once it has started. */
  game: GameStates[G] | null;
  /** When the hourglass of the person whose turn it is runs out. */
  deadline: number | null;
  /** When the grandmother whose turn it is makes her move. */
  botAt: number | null;
  /** After a round: when the next one starts anyway. */
  nextRoundAt: number | null;
  ready: number[];
  vote: Vote | null;
  /** When the game was paused. When it goes on, every timer moves on by the length of the pause. */
  pausedAt: number | null;
  /** When the table closes because nobody is connected. */
  closeAt: number | null;
  /** The last time a person did something. */
  activeAt: number;
  /** Since when the host is away while others are here; missing in older tables. */
  hostAwayAt?: number | null;
}

export type TableEvent =
  | { type: "hello"; key: string; name: string }
  | { type: "disconnect"; key: string }
  | { type: "start"; key: string; fill: boolean; seed: number }
  | { type: "action"; key: string; action: AnyAction }
  | { type: "vote"; key: string; kind: VoteKind; yes: boolean }
  | { type: "ready"; key: string }
  | { type: "reopen"; key: string }
  | { type: "settings"; key: string; settings: NewTable }
  | { type: "leave"; key: string }
  /** The alarm: whatever timer was due. */
  | { type: "wake" };

export type TableResult =
  | { ok: true; state: TableState }
  | { ok: false; error: TableError };

/** A table with nobody connected closes after ten minutes. */
export const IDLE_CLOSE_MS = 10 * 60_000;
/** Any table closes six hours after the last thing a person did. */
export const MAX_IDLE_MS = 6 * 60 * 60_000;
/** When the others wait for a host who is away, someone else becomes host after this long. */
export const HOST_AWAY_MS = 60_000;

const TURN_MS = TURN_SECONDS * 1000;

const ok = (state: TableState): TableResult => ({ ok: true, state });
const fail = (error: TableError): TableResult => ({ ok: false, error });

const emptyChair = (): Chair => ({
  kind: "empty",
  name: "",
  key: null,
  connected: false,
  missed: 0,
});

export function newTable(
  code: string,
  { game, seats, level, strength, quick }: NewTable,
  now: number,
): TableState {
  return {
    version: 1,
    code,
    gameId: game,
    seats,
    level,
    strength,
    quick,
    phase: "waiting",
    host: null,
    chairs: Array.from({ length: seats }, emptyChair),
    game: null,
    deadline: null,
    botAt: null,
    nextRoundAt: null,
    ready: [],
    vote: null,
    pausedAt: null,
    closeAt: now + IDLE_CLOSE_MS,
    activeAt: now,
  };
}

const gameIdOf = (state: TableState): GameId => state.gameId ?? "lutgarde";

/** The game's own functions, for whatever is played at this table. */
const rulesOf = (state: TableState) => moduleOf(gameIdOf(state));

/** The chair whose turn it is; null before the game, between rounds and after the match. */
const currentChair = (state: TableState) =>
  state.game && rulesOf(state).currentPlayer(state.game);

const matchPhase = (state: TableState) =>
  state.game && rulesOf(state).phase(state.game);

/** The chair of the person with this key, also while a grandmother plays for them. */
const chairOf = (state: TableState, key: string) =>
  state.chairs.findIndex((c) => c.key === key);

/** The chair of the person with this key, when they sit there themselves. */
function personOf(state: TableState, key: string): number | null {
  const index = chairOf(state, key);
  return state.chairs[index]?.kind === "person" ? index : null;
}

function withChair(
  state: TableState,
  index: number,
  change: Partial<Chair>,
): TableState {
  return {
    ...state,
    chairs: state.chairs.map((c, i) => (i === index ? { ...c, ...change } : c)),
  };
}

/** The name, or the name with a number when someone at the table already has it. */
function uniqueName(chairs: readonly Chair[], name: string): string {
  const taken = new Set(
    chairs.filter((c) => c.kind !== "empty").map((c) => c.name.toLowerCase()),
  );
  let candidate = name;
  for (let n = 2; taken.has(candidate.toLowerCase()); n++) {
    candidate = `${name} ${n}`;
  }
  return candidate;
}

/**
 * The people whose yes a vote needs: everyone connected, apart from who it is about and from
 * who let their own turns pass. Otherwise two people who walked away keep each other's chair.
 */
export function voters(state: TableState, vote: Vote): number[] {
  return state.chairs.flatMap((c, i) =>
    c.kind === "person" &&
    c.connected &&
    c.missed < MISSES_BEFORE_REPLACE &&
    i !== vote.about
      ? [i]
      : [],
  );
}

/**
 * Starts the hourglass, or the grandmother's thinking, for whoever's turn it is, once the
 * cards had `settle` milliseconds to come to rest. During a pause the clock stands still at the
 * moment it began, as going on adds the whole pause to every timer.
 */
function scheduleTurn(
  state: TableState,
  now: number,
  settle: number,
): TableState {
  const { game } = state;
  const current = currentChair(state);
  if (!game || current === null) {
    return { ...state, deadline: null, botAt: null };
  }
  const from = (state.pausedAt ?? now) + settle;
  if (state.chairs[current]?.kind === "person") {
    return { ...state, deadline: from + TURN_MS, botAt: null };
  }
  const think = rulesOf(state).thinkMs(game);
  return { ...state, deadline: null, botAt: from + think };
}

/** The first turn of a round, once its cards are dealt. */
const scheduleRound = (state: TableState, game: AnyState, now: number) =>
  scheduleTurn({ ...state, game }, now, rulesOf(state).dealMs(game));

/** After a move: the next turn, or the end of a round. */
function afterMove(state: TableState, now: number): TableState {
  const { game } = state;
  if (!game) return state;
  const rules = rulesOf(state);
  const phase = rules.phase(game);
  if (phase === "round-over") {
    return {
      ...state,
      deadline: null,
      botAt: null,
      ready: [],
      nextRoundAt: now + NEXT_ROUND_SECONDS * 1000,
    };
  }
  if (phase === "match-over") {
    // A question about someone who didn't respond no longer matters once the match is over.
    return {
      ...state,
      deadline: null,
      botAt: null,
      nextRoundAt: null,
      vote: null,
    };
  }
  return scheduleTurn(state, now, rules.settleMs(game));
}

function startRound(state: TableState, now: number): TableState {
  if (!state.game) return state;
  return scheduleRound(
    { ...state, ready: [], nextRoundAt: null },
    rulesOf(state).nextRound(state.game),
    now,
  );
}

const matchOver = (state: TableState) =>
  state.phase === "playing" && matchPhase(state) === "match-over";

/** Another match with the same chairs, once everyone said yes. */
function rematch(state: TableState, now: number): TableState {
  if (!state.game) return state;
  return scheduleRound(
    {
      ...state,
      chairs: state.chairs.map((c) => ({ ...c, missed: 0 })),
      ready: [],
      nextRoundAt: null,
      activeAt: now,
    },
    rulesOf(state).again(
      state.game,
      state.chairs.map((c) => c.name),
    ),
    now,
  );
}

/**
 * What the grandmother on this chair does. Null when she doesn't know: then the game makes the
 * most ordinary move for her. A mistake in her thinking may cost her a turn, but never leaves
 * the others waiting at a table that is stuck.
 */
function botAction(
  state: TableState,
  game: AnyState,
  player: number,
): AnyAction | null {
  const rules = rulesOf(state);
  try {
    const strength = state.strength ?? DEFAULT_STRENGTH;
    return rules.bot(rules.view(game, player), strength);
  } catch {
    return null;
  }
}

function botMove(state: TableState, now: number): TableState {
  const { game } = state;
  const player = currentChair(state);
  if (!game || player === null) return { ...state, botAt: null };
  const rules = rulesOf(state);
  const action = botAction(state, game, player);
  // A grandmother makes no mistakes against the rules, whatever the table's level.
  const played = action && rules.apply(game, player, action, "standard");
  const result = played?.ok ? played : rules.timeOut(game, player);
  if (!result.ok) return { ...state, botAt: null };
  return afterMove({ ...state, game: result.state }, now);
}

/** The hourglass ran out: the game moves on, and after two misses the others are asked. */
function timeoutMove(state: TableState, now: number): TableState {
  const { game } = state;
  const player = currentChair(state);
  if (!game || player === null) return { ...state, deadline: null };
  const result = rulesOf(state).timeOut(game, player);
  if (!result.ok) return { ...state, deadline: null };
  const missed = (state.chairs[player]?.missed ?? 0) + 1;
  const next = afterMove(
    withChair({ ...state, game: result.state }, player, { missed }),
    now,
  );
  if (missed < MISSES_BEFORE_REPLACE || next.vote) return next;
  const vote: Vote = { kind: "replace", about: player, yes: [] };
  return voters(next, vote).length > 0 ? { ...next, vote } : next;
}

/** Closes a vote that no longer applies, and carries one everyone said yes to. */
function settleVote(state: TableState, now: number): TableState {
  const vote = state.vote;
  if (!vote) return state;
  const stale =
    (vote.kind === "replace" &&
      state.chairs[vote.about ?? -1]?.kind !== "person") ||
    (vote.kind === "pause" && state.phase !== "playing") ||
    (vote.kind === "resume" && state.phase !== "paused") ||
    (vote.kind === "rematch" && !matchOver(state));
  const needed = voters(state, vote);
  if (stale || needed.length === 0) return { ...state, vote: null };
  if (!needed.every((i) => vote.yes.includes(i))) return state;

  const closed = { ...state, vote: null };
  switch (vote.kind) {
    case "rematch":
      return rematch(closed, now);
    case "pause":
      return { ...closed, phase: "paused", pausedAt: now };
    case "resume": {
      const pause = now - (state.pausedAt ?? now);
      const later = (t: number | null) => (t === null ? null : t + pause);
      return {
        ...closed,
        phase: "playing",
        pausedAt: null,
        deadline: later(state.deadline),
        botAt: later(state.botAt),
        nextRoundAt: later(state.nextRoundAt),
      };
    }
    case "replace": {
      const about = vote.about ?? -1;
      const replaced = withChair(closed, about, {
        kind: "grandmother",
        connected: false,
        missed: 0,
      });
      return currentChair(replaced) === about && replaced.deadline !== null
        ? scheduleTurn(replaced, now, 0)
        : replaced;
    }
  }
}

/** Whether the table stands still until the host does something. */
const waitsForHost = (state: TableState) =>
  state.phase === "waiting" || matchOver(state);

/** Only the host can start: when they stay away, somebody who is here takes over. */
function settleHost(state: TableState, now: number): TableState {
  const here = (c: Chair | undefined) => c?.kind === "person" && c.connected;
  const next = state.chairs.findIndex(here);
  if (next < 0 || here(state.chairs[state.host ?? -1])) {
    return { ...state, hostAwayAt: null };
  }
  const hostAwayAt = state.hostAwayAt ?? now;
  return waitsForHost(state) && hostAwayAt + HOST_AWAY_MS <= now
    ? { ...state, host: next, hostAwayAt: null }
    : { ...state, hostAwayAt };
}

/** What follows from any change: votes, the host, when to close, a table without people. */
function settle(state: TableState, now: number): TableState {
  let s = settleHost(settleVote(state, now), now);
  if (!s.chairs.some((c) => c.kind === "person")) {
    return { ...s, phase: "closed" };
  }
  const anyone = s.chairs.some((c) => c.kind === "person" && c.connected);
  s = { ...s, closeAt: anyone ? null : (s.closeAt ?? now + IDLE_CLOSE_MS) };
  if (matchPhase(s) === "round-over" && s.phase === "playing") {
    const here = s.chairs.flatMap((c, i) =>
      c.kind === "person" && c.connected ? [i] : [],
    );
    if (here.length > 0 && here.every((i) => s.ready.includes(i))) {
      return startRound(s, now);
    }
  }
  return s;
}

function hello(
  state: TableState,
  key: string,
  typed: string,
  now: number,
): TableResult {
  const name = cleanName(typed);
  const index = chairOf(state, key);
  const chair = state.chairs[index];
  if (chair) {
    // Back at the table. A grandmother who played for them gives the chair back.
    let s = withChair(state, index, {
      kind: "person",
      connected: true,
      missed: 0,
    });
    if (name && state.phase === "waiting") {
      const others = s.chairs.map((c, i) => (i === index ? emptyChair() : c));
      s = withChair(s, index, { name: uniqueName(others, name) });
    }
    if (s.vote?.about === index) s = { ...s, vote: null };
    if (chair.kind === "grandmother" && currentChair(s) === index) {
      s = scheduleTurn(s, now, 0);
    }
    return ok({ ...s, activeAt: now });
  }
  if (!name) return fail("bad-name");
  if (state.phase !== "waiting") return fail("started");
  const free = state.chairs.findIndex((c) => c.kind === "empty");
  if (free < 0) return fail("full");
  const s = withChair(state, free, {
    kind: "person",
    name: uniqueName(state.chairs, name),
    key,
    connected: true,
    missed: 0,
  });
  return ok({ ...s, host: state.host ?? free, activeAt: now });
}

/** A grandmother on every empty chair, each with a name nobody at the table has. */
function withGrandmothers(chairs: readonly Chair[]): Chair[] {
  const free = GRANDMOTHERS.filter(
    (name) => !chairs.some((c) => c.name.toLowerCase() === name.toLowerCase()),
  );
  // Four names are enough for five chairs, as there is always a person at the table. Only when
  // that person is called Annie, one grandmother goes without a name of her own.
  const spare = uniqueName(chairs, "Oma");
  return chairs.map((c) =>
    c.kind === "empty"
      ? {
          ...emptyChair(),
          kind: "grandmother",
          name: free.shift() ?? spare,
        }
      : c,
  );
}

function start(
  state: TableState,
  key: string,
  fill: boolean,
  seed: number,
  now: number,
): TableResult {
  const me = personOf(state, key);
  if (me === null) return fail("not-seated");
  if (state.phase !== "waiting") return fail("started");
  if (state.host !== me) return fail("not-host");
  const chairs = fill
    ? withGrandmothers(state.chairs)
    : state.chairs.filter((c) => c.kind !== "empty");
  if (chairs.length < Math.min(...SEATS[gameIdOf(state)])) {
    return fail("too-few");
  }
  const s: TableState = {
    ...state,
    chairs,
    seats: chairs.length,
    host: chairs.findIndex((c) => c.key === key),
    phase: "playing",
    activeAt: now,
  };
  const game = rulesOf(state).create({
    seed,
    playerNames: chairs.map((c) => c.name),
    quick: state.quick ?? false,
  });
  return ok(scheduleRound(s, game, now));
}

function act(
  state: TableState,
  key: string,
  sent: AnyAction,
  now: number,
): TableResult {
  const me = personOf(state, key);
  if (me === null) return fail("not-seated");
  if (state.phase === "paused") return fail("paused");
  if (state.phase !== "playing" || !state.game) return fail("game-over");
  const rules = rulesOf(state);
  // The move may be one of another game: the message it came in doesn't know which is played.
  const action = rules.parseAction(sent);
  if (!action) return fail("illegal-move");
  const result = rules.apply(state.game, me, action, state.level);
  if (!result.ok) return fail(result.error);
  let s = withChair({ ...state, game: result.state, activeAt: now }, me, {
    missed: 0,
  });
  if (s.vote?.about === me) s = { ...s, vote: null };
  return ok(afterMove(s, now));
}

function vote(
  before: TableState,
  key: string,
  kind: VoteKind,
  yes: boolean,
  now: number,
): TableResult {
  const me = personOf(before, key);
  if (me === null) return fail("not-seated");
  // Whoever answers is here, whatever turns they missed.
  const state = withChair(before, me, { missed: 0 });
  const open = state.vote;
  if (open?.kind === kind) {
    if (!yes) return ok({ ...state, vote: null, activeAt: now });
    if (!voters(state, open).includes(me)) return fail("no-vote");
    const ayes = open.yes.includes(me) ? open.yes : [...open.yes, me];
    return ok({ ...state, vote: { ...open, yes: ayes }, activeAt: now });
  }
  // Pausing, going on and another match can be asked for; the table itself asks about replacing.
  const allowed =
    yes &&
    !open &&
    ((kind === "pause" && state.phase === "playing" && !matchOver(state)) ||
      (kind === "resume" && state.phase === "paused") ||
      (kind === "rematch" && matchOver(state)));
  if (!allowed) return fail("no-vote");
  return ok({
    ...state,
    vote: { kind, about: null, yes: [me] },
    activeAt: now,
  });
}

function ready(state: TableState, key: string, now: number): TableResult {
  const me = personOf(state, key);
  if (me === null) return fail("not-seated");
  if (matchPhase(state) !== "round-over") return ok(state);
  if (state.ready.includes(me)) return ok(state);
  return ok({ ...state, ready: [...state.ready, me], activeAt: now });
}

/**
 * The host takes the table back to the waiting room after a match: the people keep their
 * chairs (also who is away while a grandmother played for them), the grandmothers get up, and
 * others can sit down with the code.
 */
function reopen(state: TableState, key: string, now: number): TableResult {
  const me = personOf(state, key);
  if (me === null) return fail("not-seated");
  if (state.host !== me) return fail("not-host");
  if (!matchOver(state)) return fail("started");
  const chairs = state.chairs.map((c): Chair => {
    if (c.kind !== "grandmother") return { ...c, missed: 0 };
    return c.key === null
      ? emptyChair()
      : { ...c, kind: "person", connected: false, missed: 0 };
  });
  return ok({
    ...state,
    phase: "waiting",
    seats: chairs.length,
    chairs,
    game: null,
    deadline: null,
    botAt: null,
    nextRoundAt: null,
    ready: [],
    vote: null,
    pausedAt: null,
    activeAt: now,
  });
}

/** The number of chairs nearest to `seats` that this game has and `people` fit on. */
function nearestSeats(
  game: GameId,
  seats: number,
  people: number,
): number | null {
  const [first, ...rest] = SEATS[game].filter((n) => n >= people);
  if (first === undefined) return null;
  return rest.reduce(
    (best, n) => (Math.abs(n - seats) < Math.abs(best - seats) ? n : best),
    first,
  );
}

/**
 * The host changes the table in the waiting room. Fewer chairs takes away empty ones, from
 * the end; never one someone sits on. With another game the chairs follow: as many as asked,
 * or the nearest number that game has and everyone fits on.
 */
function changeSettings(
  state: TableState,
  key: string,
  { game, level, strength, quick, ...asked }: NewTable,
  now: number,
): TableResult {
  const me = personOf(state, key);
  if (me === null) return fail("not-seated");
  if (state.phase !== "waiting") return fail("started");
  if (state.host !== me) return fail("not-host");
  const people = state.chairs.filter((c) => c.kind !== "empty").length;
  const sameGame = game === gameIdOf(state);
  if (sameGame && asked.seats < people) return fail("seats-taken");
  const seats = nearestSeats(game, asked.seats, people);
  if (seats === null) return fail("seats-taken");
  const chairs = [...state.chairs];
  while (chairs.length < seats) chairs.push(emptyChair());
  for (let i = chairs.length - 1; i >= 0 && chairs.length > seats; i--) {
    if (chairs[i]?.kind === "empty") chairs.splice(i, 1);
  }
  return ok({
    ...state,
    gameId: game,
    seats,
    level,
    strength,
    quick,
    chairs,
    host: chairs.findIndex((c) => c.key === key),
    activeAt: now,
  });
}

function leave(state: TableState, key: string, now: number): TableResult {
  const me = chairOf(state, key);
  if (me < 0) return fail("not-seated");
  let s =
    state.phase === "waiting"
      ? withChair(state, me, emptyChair())
      : withChair(state, me, {
          kind: "grandmother",
          key: null,
          connected: false,
          missed: 0,
        });
  s = { ...s, ready: s.ready.filter((i) => i !== me) };
  if (currentChair(s) === me && s.deadline !== null) {
    s = scheduleTurn(s, now, 0);
  }
  if (s.host === me) {
    const people = s.chairs.flatMap((c, i) => (c.kind === "person" ? [i] : []));
    const connected = people.filter((i) => s.chairs[i]?.connected);
    s = { ...s, host: connected[0] ?? people[0] ?? null };
  }
  return ok(s);
}

function wake(state: TableState, now: number): TableResult {
  if (state.activeAt + MAX_IDLE_MS <= now)
    return ok({ ...state, phase: "closed" });
  if (state.closeAt !== null && state.closeAt <= now) {
    return ok({ ...state, phase: "closed" });
  }
  let s = state;
  // Several timers can be due at once after a long sleep; handle them in order.
  for (let step = 0; step < 50 && s.phase === "playing"; step++) {
    const due = (t: number | null) => t !== null && t <= now;
    if (due(s.nextRoundAt)) s = startRound(s, now);
    else if (due(s.botAt)) s = botMove(s, now);
    else if (due(s.deadline)) s = timeoutMove(s, now);
    else break;
  }
  return ok(s);
}

export function reduce(
  state: TableState,
  event: TableEvent,
  now: number,
): TableResult {
  if (state.phase === "closed") return fail("unknown-table");
  const result = (() => {
    switch (event.type) {
      case "hello":
        return hello(state, event.key, event.name, now);
      case "disconnect": {
        const me = personOf(state, event.key);
        return ok(
          me === null ? state : withChair(state, me, { connected: false }),
        );
      }
      case "start":
        return start(state, event.key, event.fill, event.seed, now);
      case "action":
        return act(state, event.key, event.action, now);
      case "vote":
        return vote(state, event.key, event.kind, event.yes, now);
      case "ready":
        return ready(state, event.key, now);
      case "reopen":
        return reopen(state, event.key, now);
      case "settings":
        return changeSettings(state, event.key, event.settings, now);
      case "leave":
        return leave(state, event.key, now);
      case "wake":
        return wake(state, now);
    }
  })();
  return result.ok ? ok(settle(result.state, now)) : result;
}

/** When the server should wake up next; null when the table is closed. */
export function nextWake(state: TableState): number | null {
  if (state.phase === "closed") return null;
  const times = [state.activeAt + MAX_IDLE_MS, state.closeAt];
  if (state.phase === "playing") {
    times.push(state.deadline, state.botAt, state.nextRoundAt);
  }
  if (state.hostAwayAt && waitsForHost(state)) {
    times.push(state.hostAwayAt + HOST_AWAY_MS);
  }
  return Math.min(...times.filter((t): t is number => t !== null));
}

/** The table as the person with this key may see it. */
export function viewOf(
  state: TableState,
  key: string | null,
  now: number,
): TableView {
  const index = key === null ? -1 : chairOf(state, key);
  const me = state.chairs[index]?.kind === "person" ? index : null;
  const { game, vote } = state;
  const view = game && me !== null ? rulesOf(state).view(game, me) : null;
  // The view is that of the game in `gameId`, but TypeScript can't see that they match.
  return {
    code: state.code,
    seats: state.seats,
    level: state.level,
    strength: state.strength ?? DEFAULT_STRENGTH,
    quick: state.quick ?? false,
    gameId: gameIdOf(state),
    phase: state.phase,
    host: state.host,
    me,
    chairs: state.chairs.map(({ kind, name, connected }) => ({
      kind,
      name,
      connected,
    })),
    deadline: state.deadline,
    remaining:
      state.phase === "paused" && state.deadline !== null
        ? state.deadline - (state.pausedAt ?? now)
        : null,
    vote: vote ? { ...vote, voters: voters(state, vote) } : null,
    ready: state.ready,
    nextRoundAt: state.nextRoundAt,
    game: view,
    now,
  } as TableView;
}
