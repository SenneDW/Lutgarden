import {
  type Action,
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  type Strength,
  startNextRound,
  timeOut,
  viewFor,
} from "@lutgarden/engine";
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

export interface TableState {
  version: 1;
  code: string;
  seats: number;
  level: Level;
  /** How well the grandmothers play; missing in tables stored before they had levels. */
  strength?: Strength;
  phase: TablePhase;
  host: number | null;
  chairs: Chair[];
  game: GameState | null;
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
}

export type TableEvent =
  | { type: "hello"; key: string; name: string }
  | { type: "disconnect"; key: string }
  | { type: "start"; key: string; fill: boolean; seed: number }
  | { type: "action"; key: string; action: Action }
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
/** How long the cards take to be dealt on screen: the first turn of a round waits for it. */
export const DEAL_MS = 5000;
/** A grandmother's thinking time. */
export const BOT_MS = 1600;
/** Time per card that moved in the turn before, so the cards are still before the next one. */
export const PER_CARD_MS = 350;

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
  { seats, level, strength }: NewTable,
  now: number,
): TableState {
  return {
    version: 1,
    code,
    seats,
    level,
    strength,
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

function inProgress(game: GameState | null): game is GameState {
  return game?.phase === "opening" || game?.phase === "playing";
}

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

/** The people whose yes a vote needs: everyone connected, apart from who it is about. */
export function voters(state: TableState, vote: Vote): number[] {
  return state.chairs.flatMap((c, i) =>
    c.kind === "person" && c.connected && i !== vote.about ? [i] : [],
  );
}

/** Starts the hourglass, or the grandmother's thinking, for whoever's turn it is. */
function scheduleTurn(
  state: TableState,
  now: number,
  settle: number,
): TableState {
  const game = state.game;
  if (!inProgress(game)) return { ...state, deadline: null, botAt: null };
  const chair = state.chairs[game.current];
  if (chair?.kind === "person") {
    return { ...state, deadline: now + settle + TURN_MS, botAt: null };
  }
  return { ...state, deadline: null, botAt: now + settle + BOT_MS };
}

/** After a move: the next turn, or the end of a round. */
function afterMove(state: TableState, now: number): TableState {
  const game = state.game;
  if (!game) return state;
  if (game.phase === "round-over") {
    return {
      ...state,
      deadline: null,
      botAt: null,
      ready: [],
      nextRoundAt: now + NEXT_ROUND_SECONDS * 1000,
    };
  }
  if (game.phase === "match-over") {
    // A question about someone who didn't respond no longer matters once the match is over.
    return {
      ...state,
      deadline: null,
      botAt: null,
      nextRoundAt: null,
      vote: null,
    };
  }
  const move = game.lastMove;
  if (move?.kind === "redeal") return scheduleTurn(state, now, DEAL_MS);
  const moved =
    (move?.cards.length ?? 0) + (move?.drew ?? 0) + (move?.forced?.count ?? 0);
  return scheduleTurn(state, now, moved * PER_CARD_MS);
}

function startRound(state: TableState, now: number): TableState {
  if (!state.game) return state;
  return scheduleTurn(
    {
      ...state,
      game: startNextRound(state.game),
      ready: [],
      nextRoundAt: null,
    },
    now,
    DEAL_MS,
  );
}

const matchOver = (state: TableState) =>
  state.phase === "playing" && state.game?.phase === "match-over";

/**
 * Another match with the same chairs, once everyone said yes. The old game's random state,
 * which no player sees, seeds the new shuffle.
 */
function rematch(state: TableState, now: number): TableState {
  const old = state.game;
  if (!old) return state;
  const game = createGame({
    seed: old.rng,
    playerNames: state.chairs.map((c) => c.name),
    scoreLimit: old.scoreLimit,
  });
  return scheduleTurn(
    {
      ...state,
      game,
      chairs: state.chairs.map((c) => ({ ...c, missed: 0 })),
      ready: [],
      nextRoundAt: null,
      activeAt: now,
    },
    now,
    DEAL_MS,
  );
}

function botMove(state: TableState, now: number): TableState {
  const game = state.game;
  if (!inProgress(game)) return { ...state, botAt: null };
  const player = game.current;
  const action = chooseAction(viewFor(game, player), {
    strength: state.strength ?? DEFAULT_STRENGTH,
  });
  const played = action ? applyAction(game, player, action) : null;
  const result = played?.ok ? played : timeOut(game, player);
  if (!result.ok) return { ...state, botAt: null };
  return afterMove({ ...state, game: result.state }, now);
}

/** The hourglass ran out: the person takes a card, and after two misses the others are asked. */
function timeoutMove(state: TableState, now: number): TableState {
  const game = state.game;
  if (!inProgress(game)) return { ...state, deadline: null };
  const player = game.current;
  const result = timeOut(game, player);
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
      return replaced.game?.current === about && replaced.deadline !== null
        ? scheduleTurn(replaced, now, 0)
        : replaced;
    }
  }
}

/** What follows from any change: votes, when to close, a table without people. */
function settle(state: TableState, now: number): TableState {
  let s = settleVote(state, now);
  if (!s.chairs.some((c) => c.kind === "person")) {
    return { ...s, phase: "closed" };
  }
  const anyone = s.chairs.some((c) => c.kind === "person" && c.connected);
  s = { ...s, closeAt: anyone ? null : (s.closeAt ?? now + IDLE_CLOSE_MS) };
  const game = s.game;
  if (game?.phase === "round-over" && s.phase === "playing") {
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
    if (chair.kind === "grandmother" && s.game?.current === index) {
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
  const free = GRANDMOTHERS.filter(
    (name) => !state.chairs.some((c) => c.name === name),
  );
  const chairs = fill
    ? state.chairs.map((c) =>
        c.kind === "empty"
          ? {
              ...emptyChair(),
              kind: "grandmother" as const,
              name: free.shift() ?? "Oma",
            }
          : c,
      )
    : state.chairs.filter((c) => c.kind !== "empty");
  if (chairs.length < 2) return fail("too-few");
  const game = createGame({ seed, playerNames: chairs.map((c) => c.name) });
  const s: TableState = {
    ...state,
    chairs,
    seats: chairs.length,
    host: chairs.findIndex((c) => c.key === key),
    phase: "playing",
    game,
    activeAt: now,
  };
  return ok(scheduleTurn(s, now, DEAL_MS));
}

function act(
  state: TableState,
  key: string,
  action: Action,
  now: number,
): TableResult {
  const me = personOf(state, key);
  if (me === null) return fail("not-seated");
  if (state.phase === "paused") return fail("paused");
  if (state.phase !== "playing" || !state.game) return fail("game-over");
  const options = state.level === "hard" ? { unchecked: true } : {};
  const result = applyAction(state.game, me, action, options);
  if (!result.ok) return fail(result.error);
  let s = withChair({ ...state, game: result.state, activeAt: now }, me, {
    missed: 0,
  });
  if (s.vote?.about === me) s = { ...s, vote: null };
  return ok(afterMove(s, now));
}

function vote(
  state: TableState,
  key: string,
  kind: VoteKind,
  yes: boolean,
  now: number,
): TableResult {
  const me = personOf(state, key);
  if (me === null) return fail("not-seated");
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
  if (state.game?.phase !== "round-over") return ok(state);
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

/**
 * The host changes the table in the waiting room. Fewer chairs takes away empty ones, from
 * the end; never one someone sits on.
 */
function changeSettings(
  state: TableState,
  key: string,
  { seats, level, strength }: NewTable,
  now: number,
): TableResult {
  const me = personOf(state, key);
  if (me === null) return fail("not-seated");
  if (state.phase !== "waiting") return fail("started");
  if (state.host !== me) return fail("not-host");
  const chairs = [...state.chairs];
  while (chairs.length < seats) chairs.push(emptyChair());
  for (let i = chairs.length - 1; i >= 0 && chairs.length > seats; i--) {
    if (chairs[i]?.kind === "empty") chairs.splice(i, 1);
  }
  if (chairs.length > seats) return fail("seats-taken");
  return ok({
    ...state,
    seats,
    level,
    strength,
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
  if (s.game?.current === me && s.deadline !== null) {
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
  const vote = state.vote;
  return {
    code: state.code,
    seats: state.seats,
    level: state.level,
    strength: state.strength ?? DEFAULT_STRENGTH,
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
    game: state.game && me !== null ? viewFor(state.game, me) : null,
    now,
  };
}
