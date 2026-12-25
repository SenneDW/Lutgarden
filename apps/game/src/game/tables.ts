import {
  type AnyAction,
  type ClientMessage,
  cleanCode,
  GAMES,
  type GameId,
  type NewTable,
  PING,
  PING_MS,
  PONG,
  type ServerMessage,
  type TableError,
  type TableView,
} from "@lutgarden/table";
import { create } from "zustand";
import { gamePath, useHub } from "./hub";
import { useKoehandel } from "./koehandel/store";
import { usePresidenten } from "./presidenten/store";
import { useGame } from "./store";
import { useWippen } from "./wippen/store";

/**
 * Playing together: the connection to a table on the table server (apps/tables). The table
 * decides everything; this only sends what you do and passes every snapshot it gets on to the
 * store of the table's game, which draws it like a local game.
 */

/**
 * Where the table server runs: apps/tables on your machine while developing, the deployed one
 * in a build. `VITE_TABLES_URL` overrides both, and with an empty one there is no "Samen spelen".
 */
const LOCAL_TABLES = "http://127.0.0.1:8787";
const LIVE_TABLES = "https://lutgarden-tafels.sennedewever.be";
export const TABLES_URL: string | null =
  (import.meta.env.VITE_TABLES_URL ??
    (import.meta.env.DEV ? LOCAL_TABLES : LIVE_TABLES)) ||
  null;

/** What can go wrong, as the table says it, plus what can go wrong on the way there. */
export type TableProblem = TableError | "network" | "busy" | "closed";

/** You at the tables: a random key that gets your chair back, and the name you chose. */
interface Player {
  key: string;
  name: string;
  /** The table you last sat at, so a reload of its link takes you straight back. */
  table: string | null;
}

const PLAYER = "lutgarden:player";

function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/** The saved player, if you played together before in this browser. */
function loadPlayer(): Player | null {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAYER) ?? "null");
    if (typeof saved?.key !== "string" || !/^[\w-]{16,64}$/.test(saved.key)) {
      return null;
    }
    return {
      key: saved.key,
      name: typeof saved.name === "string" ? saved.name : "",
      table: typeof saved.table === "string" ? saved.table : null,
    };
  } catch {
    return null;
  }
}

function savePlayer(player: Player) {
  try {
    localStorage.setItem(PLAYER, JSON.stringify(player));
  } catch {
    // Blocked storage: you can still play, but a reload won't give your chair back.
  }
}

/** The name you used last time, to fill in for you. */
export const savedName = () => loadPlayer()?.name ?? "";

/**
 * Keeps the name you chose for next time, as soon as you use it to open or join a table: also
 * when the table can't be reached, so you don't have to type it again.
 */
export function rememberName(name: string): void {
  const player = loadPlayer() ?? { key: newKey(), name, table: null };
  savePlayer({ ...player, name });
}

/** The invite code in the address (/t/KLAVR), if there is one. */
export function codeFromUrl(): string | null {
  const match = /^\/t\/([A-Za-z]+)\/?$/.exec(window.location.pathname);
  return match?.[1] ? cleanCode(match[1]) : null;
}

/** What a code looks like, as an example: it has no vowels, so it never spells a word. */
export const EXAMPLE_CODE = "KLVRS";

/** The link that brings someone to this table. */
export const tableLink = (code: string) =>
  `${window.location.origin}/t/${code}`;

interface TablesStore {
  /** idle: not at a table. connecting: on the way, or back after the connection dropped. */
  status: "idle" | "connecting" | "open";
  /** The connection dropped after you were seated: it is being restored. */
  lost: boolean;
  /** A new table is being opened. */
  opening: boolean;
  table: TableView | null;
  /** The last thing that went wrong, until it is dismissed. */
  problem: TableProblem | null;
  /** The table server's clock minus this device's, to show the hourglass right. */
  offset: number;
  /** Opens a new table and sits down at it. */
  open: (settings: NewTable, name: string) => Promise<void>;
  /** Sits down at the table with this code. */
  join: (code: string, name: string) => void;
  send: (message: ClientMessage) => void;
  /** Takes your chair back after a grandmother took it over. */
  rejoin: () => void;
  leave: () => void;
  dismiss: () => void;
}

/** The table you are at: who you are there and the connection, while it is wanted. */
let session: { code: string; key: string; name: string } | null = null;
let socket: WebSocket | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;
let attempts = 0;
let pinging: ReturnType<typeof setInterval> | undefined;
/** The last sign of life has had no answer yet. */
let unanswered = false;

/** Each game's store: it shows your own game, or the table's while it plays that game. */
const STORES = {
  lutgarde: useGame,
  presidenten: usePresidenten,
  koehandel: useKoehandel,
  wippen: useWippen,
} as const;

/** Passes on the moves of one game, but never to a table that plays another one by now. */
const senderFor = (game: GameId) => (action: AnyAction) => {
  const { table, send } = useTables.getState();
  if (table?.gameId === game && table.game) send({ type: "action", action });
};

/**
 * Sets the café for the table's game and puts your view of it on the screen. The other games,
 * and this one too while it hasn't started, go back to your own game, untouched.
 */
function showGame(table: TableView) {
  const hub = useHub.getState();
  if (hub.game !== table.gameId) hub.setGame(table.gameId);
  useGame.getState().sitAtTable(table.level, table.game !== null);
  for (const game of GAMES) {
    if (game !== table.gameId || !table.game) {
      STORES[game].getState().leaveTable();
    }
  }
  const send = senderFor(table.gameId);
  if (table.gameId === "lutgarde" && table.game) {
    useGame.getState().showTable(table.game, send);
  } else if (table.gameId === "presidenten" && table.game) {
    usePresidenten.getState().showTable(table.game, send);
  } else if (table.gameId === "koehandel" && table.game) {
    useKoehandel.getState().showTable(table.game, send);
  } else if (table.gameId === "wippen" && table.game) {
    useWippen.getState().showTable(table.game, send);
  }
}

/** Back to your own games and to the menu of the game you played at the table. */
function leaveGame() {
  for (const game of GAMES) STORES[game].getState().leaveTable();
  useGame.getState().getUp();
}

/** The table as sent, with what a server from before the other games leaves out. */
function complete(table: TableView): TableView {
  return {
    ...table,
    gameId: table.gameId ?? "lutgarde",
    quick: table.quick ?? false,
  } as TableView;
}

function end(problem: TableProblem | null) {
  session = null;
  clearTimeout(retry);
  const ws = socket;
  socket = null;
  ws?.close(1000);
  useTables.setState({
    status: "idle",
    lost: false,
    table: null,
    problem,
  });
  leaveGame();
  const player = loadPlayer();
  if (player?.table) savePlayer({ ...player, table: null });
}

/** Whatever the table refuses before you sit at it ends the visit; later it is a message. */
const ENDS_VISIT: ReadonlySet<TableError> = new Set([
  "unknown-table",
  "full",
  "started",
  "bad-name",
]);

function receive(message: ServerMessage) {
  if (message.type === "left") return end(null);
  if (message.type === "error") {
    const seated = useTables.getState().table !== null;
    if (message.code === "unknown-table") {
      return end(seated ? "closed" : "unknown-table");
    }
    if (!seated && ENDS_VISIT.has(message.code)) return end(message.code);
    useTables.setState({ problem: message.code });
    return;
  }
  const table = complete(message.table);
  useTables.setState({
    status: "open",
    lost: false,
    table,
    offset: table.now - Date.now(),
  });
  showGame(table);
}

/**
 * Asks every few seconds whether the table still hears this connection. A connection can die in
 * silence (another network, a sleeping laptop); without an answer it is made again.
 */
function keepAlive(ws: WebSocket) {
  clearInterval(pinging);
  unanswered = false;
  pinging = setInterval(() => {
    if (socket !== ws) return clearInterval(pinging);
    if (unanswered) {
      ws.close();
      dropped();
      return;
    }
    unanswered = true;
    ws.send(PING);
  }, PING_MS);
}

/** The connection is gone: try again, a little later every time. */
function dropped() {
  socket = null;
  clearInterval(pinging);
  if (!session) return;
  // Never got to the table at all: the server is not there.
  if (!useTables.getState().table && attempts >= 2) return end("network");
  useTables.setState({ status: "connecting", lost: true });
  clearTimeout(retry);
  retry = setTimeout(connect, Math.min(10_000, 1000 * 2 ** attempts++));
}

function connect() {
  if (!session || !TABLES_URL) return;
  const { code, key, name } = session;
  const ws = new WebSocket(
    `${TABLES_URL.replace(/^http/, "ws")}/tables/${code}`,
  );
  socket = ws;
  ws.onopen = () => {
    attempts = 0;
    ws.send(JSON.stringify({ type: "hello", key, name }));
    keepAlive(ws);
  };
  ws.onmessage = (event) => {
    if (socket !== ws) return;
    unanswered = false;
    if (event.data === PONG) return;
    try {
      receive(JSON.parse(String(event.data)) as ServerMessage);
    } catch {
      // Not a message from the table: ignore it.
    }
  };
  ws.onclose = () => {
    if (socket === ws) dropped();
  };
}

// A browser may keep a page you left ready for its Back button, connection and all: the others
// would never see you go. So the page gets up when you leave it, and sits down again after.
if (typeof window !== "undefined" && "addEventListener" in window) {
  window.addEventListener("pagehide", () => {
    clearTimeout(retry);
    clearInterval(pinging);
    const ws = socket;
    socket = null;
    ws?.close(1000);
  });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted || !session || socket) return;
    useTables.setState({ status: "connecting", lost: true });
    connect();
  });
}

function sitDown(code: string, name: string) {
  const player = loadPlayer() ?? { key: newKey(), name, table: null };
  savePlayer({ ...player, name, table: code });
  session = { code, key: player.key, name };
  attempts = 0;
  useTables.setState({
    status: "connecting",
    lost: false,
    problem: null,
  });
  connect();
}

export const useTables = create<TablesStore>((set, get) => ({
  status: "idle",
  lost: false,
  opening: false,
  table: null,
  problem: null,
  offset: 0,
  open: async (settings, name) => {
    if (!TABLES_URL || get().opening) return;
    set({ opening: true, problem: null });
    try {
      const response = await fetch(`${TABLES_URL}/tables`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = (await response.json()) as { code?: string };
      if (!response.ok || !body.code) {
        set({ problem: response.status === 503 ? "busy" : "network" });
        return;
      }
      sitDown(body.code, name);
    } catch {
      set({ problem: "network" });
    } finally {
      set({ opening: false });
    }
  },
  join: (code, name) => sitDown(code, name),
  send: (message) => {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  },
  rejoin: () => {
    if (session) {
      get().send({ type: "hello", key: session.key, name: session.name });
    }
  },
  leave: () => {
    get().send({ type: "leave" });
    // The table answers "left" and closes; end the visit here either way.
    const ws = socket;
    socket = null;
    end(null);
    if (ws) setTimeout(() => ws.close(1000), 1500);
  },
  dismiss: () => set({ problem: null }),
}));

/**
 * Keeps the address on the table's link while you sit there, so a reload brings you back.
 * After that it is the address of the menu of the game you played there.
 */
useTables.subscribe((now, before) => {
  const code = now.table?.code ?? null;
  if (code === (before.table?.code ?? null)) return;
  const path = code ? `/t/${code}` : gamePath(useHub.getState().game);
  if (window.location.pathname !== path) {
    window.history.replaceState(null, "", path);
  }
});

/** A reload of the table you sat at: straight back to your chair. */
export function rejoinFromUrl() {
  const code = codeFromUrl();
  const player = loadPlayer();
  if (code && TABLES_URL && player?.table === code && player.name) {
    sitDown(code, player.name);
  }
}
