import { DurableObject } from "cloudflare:workers";
import {
  cleanCode,
  makeCode,
  type NewTable,
  newTable,
  nextWake,
  PING,
  PONG,
  parseClientMessage,
  parseNewTable,
  reduce,
  type ServerMessage,
  SILENT_MS,
  type TableEvent,
  type TableState,
  viewOf,
} from "@lutgarden/table";

/**
 * The table server. The Worker opens tables (POST /tables) and passes each player's WebSocket
 * (GET /tables/<code>) to that table's Durable Object. The object only keeps the table, runs
 * every message through `reduce` from @lutgarden/table and sends each player their own view.
 */

interface Env {
  TABLES: DurableObjectNamespace<Table>;
  /** Pages that may open and join tables, separated by commas. */
  ALLOWED_ORIGINS: string;
  /** Where the tables are kept: "eu". Only local development sets "none" (workerd has none). */
  JURISDICTION: string;
}

/** Who is on a connection: their key after "hello", null before. */
interface Attachment {
  key: string | null;
}

const STATE = "table";
/** Messages a connection may send in a burst, and how many more it gets per second. */
const BURST = 20;
const PER_SECOND = 10;
/** While someone is connected, the table looks this often who fell silent (ms). */
const LOOK_MS = 30_000;

const randomUint32 = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

const keyOf = (ws: WebSocket) =>
  (ws.deserializeAttachment() as Attachment | null)?.key ?? null;

function send(ws: WebSocket, message: ServerMessage) {
  try {
    ws.send(JSON.stringify(message));
  } catch {
    // Already closed: the player will get the latest snapshot when they reconnect.
  }
}

function close(ws: WebSocket, code: number, reason: string) {
  try {
    ws.close(code, reason);
  } catch {
    // Already closed.
  }
}

/** One table: its game, its players' connections and one alarm for every timer. */
export class Table extends DurableObject<Env> {
  private table: TableState | null = null;
  private buckets = new Map<WebSocket, { tokens: number; at: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Answered without waking the table up, however many players there are.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    void ctx.blockConcurrencyWhile(async () => {
      this.table = (await ctx.storage.get<TableState>(STATE)) ?? null;
    });
  }

  /** Opens a table with this code; false when the code is already in use. */
  async create(code: string, settings: NewTable): Promise<boolean> {
    if (this.table) return false;
    this.table = newTable(code, settings, Date.now());
    await this.ctx.storage.put(STATE, this.table);
    await this.schedule();
    return true;
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ key: null } satisfies Attachment);
    if (!this.table) {
      send(server, { type: "error", code: "unknown-table" });
      close(server, 4404, "unknown-table");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    await this.dropSilent();
    if (!this.allow(ws)) return send(ws, { type: "error", code: "too-fast" });
    const text = typeof raw === "string" ? raw : new TextDecoder().decode(raw);
    const message = parseClientMessage(text);
    if (!message) return send(ws, { type: "error", code: "bad-message" });
    const key = keyOf(ws);

    if (message.type === "hello") {
      // One connection is one player: a second key on it is refused.
      if (key !== null && key !== message.key) {
        return send(ws, { type: "error", code: "bad-message" });
      }
      const { key: newKey, name } = message;
      await this.apply(ws, { type: "hello", key: newKey, name }, () =>
        ws.serializeAttachment({ key: newKey } satisfies Attachment),
      );
      return;
    }
    if (key === null) return send(ws, { type: "error", code: "not-seated" });

    switch (message.type) {
      case "start":
        await this.apply(ws, {
          type: "start",
          key,
          fill: message.fill,
          seed: randomUint32(),
        });
        return;
      case "action":
        await this.apply(ws, { type: "action", key, action: message.action });
        return;
      case "vote":
        await this.apply(ws, {
          type: "vote",
          key,
          kind: message.kind,
          yes: message.yes,
        });
        return;
      case "ready":
        await this.apply(ws, { type: "ready", key });
        return;
      case "reopen":
        await this.apply(ws, { type: "reopen", key });
        return;
      case "settings":
        await this.apply(ws, {
          type: "settings",
          key,
          settings: message.settings,
        });
        return;
      case "leave": {
        const left = await this.apply(ws, { type: "leave", key }, () => {
          ws.serializeAttachment({ key: null } satisfies Attachment);
          send(ws, { type: "left" });
        });
        if (left) close(ws, 1000, "left");
        return;
      }
    }
  }

  override async webSocketClose(ws: WebSocket) {
    await this.lost(ws);
  }

  override async webSocketError(ws: WebSocket) {
    await this.lost(ws);
  }

  override async alarm() {
    await this.dropSilent();
    // Often the alarm was only to look who is still here.
    const wake = this.table && nextWake(this.table);
    if (wake !== null && wake <= Date.now()) {
      await this.apply(null, { type: "wake" });
    } else {
      await this.schedule();
    }
  }

  /**
   * Closes connections that died without a word. Only ones that gave a sign of life before: an
   * older page in someone's browser never does.
   */
  private async dropSilent() {
    for (const ws of this.ctx.getWebSockets()) {
      const last = this.ctx.getWebSocketAutoResponseTimestamp(ws);
      if (keyOf(ws) === null || !last) continue;
      if (Date.now() - last.getTime() < SILENT_MS) continue;
      await this.lost(ws);
      ws.serializeAttachment({ key: null } satisfies Attachment);
      close(ws, 4408, "silent");
    }
  }

  /** A connection closed: the player is away, unless they are still here in another tab. */
  private async lost(ws: WebSocket) {
    this.buckets.delete(ws);
    const key = keyOf(ws);
    if (key === null) return;
    const elsewhere = this.ctx
      .getWebSockets()
      .some((other) => other !== ws && keyOf(other) === key);
    if (!elsewhere) await this.apply(null, { type: "disconnect", key });
  }

  /**
   * Runs an event through the table, saves it and sends everyone their view. Tells `ws` when
   * the table refuses it. `done` runs once it went through, before anything is sent.
   */
  private async apply(
    ws: WebSocket | null,
    event: TableEvent,
    done?: () => void,
  ): Promise<boolean> {
    if (!this.table) {
      if (ws) send(ws, { type: "error", code: "unknown-table" });
      return false;
    }
    const now = Date.now();
    const result = reduce(this.table, event, now);
    if (!result.ok) {
      if (ws) send(ws, { type: "error", code: result.error });
      return false;
    }
    this.table = result.state;
    done?.();
    if (this.table.phase === "closed") {
      await this.closeTable();
      return true;
    }
    await this.ctx.storage.put(STATE, this.table);
    await this.schedule();
    for (const socket of this.ctx.getWebSockets()) {
      const key = keyOf(socket);
      if (key !== null) {
        send(socket, { type: "table", table: viewOf(this.table, key, now) });
      }
    }
    return true;
  }

  /** The table is over: everything about it is deleted. */
  private async closeTable() {
    for (const socket of this.ctx.getWebSockets()) {
      if (keyOf(socket) !== null) {
        send(socket, { type: "error", code: "unknown-table" });
      }
      close(socket, 4404, "closed");
    }
    this.table = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  private async schedule() {
    const wake = this.table ? nextWake(this.table) : null;
    if (wake === null) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const connected = this.ctx.getWebSockets().some((ws) => keyOf(ws) !== null);
    const look = connected ? Date.now() + LOOK_MS : Number.POSITIVE_INFINITY;
    await this.ctx.storage.setAlarm(Math.min(wake, look));
  }

  /** A small token bucket per connection, so nobody can flood the table. */
  private allow(ws: WebSocket): boolean {
    const now = Date.now();
    const bucket = this.buckets.get(ws) ?? { tokens: BURST, at: now };
    const tokens = Math.min(
      BURST,
      bucket.tokens + ((now - bucket.at) / 1000) * PER_SECOND,
    );
    const allowed = tokens >= 1;
    this.buckets.set(ws, { tokens: allowed ? tokens - 1 : tokens, at: now });
    return allowed;
  }
}

/** The table with this code, in the EU jurisdiction: its data stays in the EU. */
function tableFor(env: Env, code: string) {
  const namespace =
    env.JURISDICTION === "none" ? env.TABLES : env.TABLES.jurisdiction("eu");
  return namespace.get(namespace.idFromName(code));
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowed =
      origin !== null &&
      env.ALLOWED_ORIGINS.split(",")
        .map((o) => o.trim())
        .includes(origin);
    const cors: Record<string, string> =
      allowed && origin
        ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
        : {};

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: allowed ? 204 : 403,
        headers: {
          ...cors,
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
        },
      });
    }
    if (!allowed) return new Response("Forbidden", { status: 403 });

    if (url.pathname === "/tables" && request.method === "POST") {
      const settings = parseNewTable(await request.json().catch(() => null));
      if (!settings) {
        return Response.json(
          { error: "bad-message" },
          { status: 400, headers: cors },
        );
      }
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = makeCode(() => randomUint32() / 2 ** 32);
        if (await tableFor(env, code).create(code, settings)) {
          return Response.json({ code }, { status: 201, headers: cors });
        }
      }
      return Response.json({ error: "busy" }, { status: 503, headers: cors });
    }

    const match = /^\/tables\/([A-Za-z]+)$/.exec(url.pathname);
    const code = match?.[1] ? cleanCode(match[1]) : null;
    if (code && request.headers.get("Upgrade") === "websocket") {
      return tableFor(env, code).fetch(request);
    }
    return new Response("Not found", { status: 404, headers: cors });
  },
} satisfies ExportedHandler<Env>;
