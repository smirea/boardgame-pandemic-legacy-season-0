import type { ServerWebSocket, WebSocketHandler } from "bun";

const ID_PATTERN = /^[\w-]{1,64}$/;
const PASS_HASH_PATTERN = /^[0-9a-f]{64}$/;
const DEFAULT_ROOM = "main";
const MAX_ROOM_INFO_LENGTH = 2048;

const SignalClose = {
  replaced: 4000,
  unauthorized: 4001,
  gone: 4002,
  wrongPassword: 4003,
  hostTaken: 4009,
} as const;

type Role = "host" | "peer" | "watch";

export type SignalSocketData =
  | { role: "watch"; lastSeen: number }
  | {
      role: "host" | "peer";
      room: string;
      id: string;
      pass: string | null;
      takeover: boolean;
      info: unknown;
      lastSeen: number;
    };

const SOCKET_STALE_MS = 60_000;

type RoomListing = { room: string; host: string; locked: boolean; info: unknown };

const sockets = new Set<ServerWebSocket<SignalSocketData>>();

function pruneStaleSockets(): void {
  const cutoff = Date.now() - SOCKET_STALE_MS;
  for (const ws of sockets) {
    if (ws.readyState !== 1 || ws.data.lastSeen < cutoff) {
      sockets.delete(ws);
      try {
        ws.close(SignalClose.gone, "Heartbeat timeout");
      } catch {}
    }
  }
}

function send(ws: ServerWebSocket<SignalSocketData>, msg: unknown): void {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function listRooms(except?: ServerWebSocket<SignalSocketData>): RoomListing[] {
  const out: RoomListing[] = [];
  for (const ws of sockets) {
    if (ws === except || ws.readyState !== 1) continue;
    if (ws.data.role === "host" && ws.data.info !== null) {
      out.push({
        room: ws.data.room,
        host: ws.data.id,
        locked: ws.data.pass !== null,
        info: ws.data.info,
      });
    }
  }
  return out.sort((a, b) => (a.room < b.room ? -1 : 1));
}

function announce(except?: ServerWebSocket<SignalSocketData>): void {
  const rooms = listRooms(except);
  for (const ws of sockets) {
    if (ws !== except && ws.readyState === 1 && ws.data.role === "watch") {
      send(ws, { t: "rooms", rooms });
    }
  }
}

function findHost(
  room: string,
  except?: ServerWebSocket<SignalSocketData>,
): ServerWebSocket<SignalSocketData> | undefined {
  pruneStaleSockets();
  for (const ws of sockets) {
    if (ws === except || ws.readyState !== 1) continue;
    if (ws.data.role === "host" && ws.data.room === room) return ws;
  }
  return undefined;
}

export function upgradeSignalRequest(
  request: Request,
  server: { upgrade: (req: Request, opts: { data: SignalSocketData }) => boolean },
): Response | undefined {
  const { searchParams } = new URL(request.url);
  const role = searchParams.get("role") as Role | null;
  if (role !== "host" && role !== "peer" && role !== "watch") {
    return new Response("Expected role=host|peer|watch", { status: 400 });
  }
  if (role === "watch") {
    return server.upgrade(request, { data: { role: "watch", lastSeen: Date.now() } })
      ? undefined
      : new Response("Upgrade failed", { status: 426 });
  }
  const id = searchParams.get("id") ?? "";
  const room = searchParams.get("room") ?? DEFAULT_ROOM;
  if (!ID_PATTERN.test(id) || !ID_PATTERN.test(room)) {
    return new Response("Expected valid id and room", { status: 400 });
  }
  const pass = searchParams.get("pass");
  if (pass !== null && !PASS_HASH_PATTERN.test(pass)) {
    return new Response("Expected valid pass digest", { status: 400 });
  }
  const upgraded = server.upgrade(request, {
    data: {
      role,
      room,
      id,
      pass: pass || null,
      takeover: searchParams.has("takeover"),
      info: null,
      lastSeen: Date.now(),
    },
  });
  return upgraded ? undefined : new Response("Upgrade failed", { status: 426 });
}

export const signalWebSocket: WebSocketHandler<SignalSocketData> = {
  open(ws) {
    pruneStaleSockets();
    const data = ws.data;
    if (data.role === "watch") {
      sockets.add(ws);
      send(ws, { t: "rooms", rooms: listRooms() });
      return;
    }

    if (data.role === "host") {
      const existing = findHost(data.room);
      if (existing && existing.data.role === "host" && existing.data.id !== data.id) {
        if (!data.takeover) {
          ws.close(SignalClose.hostTaken, `${existing.data.id} is already hosting`);
          return;
        }
        if (existing.data.pass !== null && data.pass !== existing.data.pass) {
          ws.close(SignalClose.wrongPassword, "wrong password");
          return;
        }
        sockets.delete(existing);
        existing.close(SignalClose.replaced, "replaced");
      }
    } else {
      const existingHost = findHost(data.room);
      if (existingHost && existingHost.data.role === "host") {
        if (existingHost.data.pass !== null && data.pass !== existingHost.data.pass) {
          ws.close(SignalClose.wrongPassword, "wrong password");
          return;
        }
      }
    }

    for (const same of Array.from(sockets)) {
      if (same.data.role !== "watch" && same.data.room === data.room && same.data.id === data.id) {
        if (data.role === "peer" && same.data.role === "host") {
          ws.close(SignalClose.replaced, "this id hosts the room");
          return;
        }
        sockets.delete(same);
        same.close(SignalClose.replaced, "replaced");
      }
    }

    sockets.add(ws);
    send(ws, { t: "ice", servers: [] });
    if (data.role === "host") {
      send(ws, { t: "ready" });
      for (const peer of Array.from(sockets)) {
        if (peer.data.role === "peer" && peer.data.room === data.room) {
          if (data.pass !== null && peer.data.pass !== data.pass) {
            sockets.delete(peer);
            peer.close(SignalClose.wrongPassword, "wrong password");
          } else {
            send(peer, { t: "host", id: data.id });
          }
        }
      }
    } else {
      const host = findHost(data.room);
      send(ws, { t: "host", id: host && host.data.role === "host" ? host.data.id : null });
    }
    announce();
  },

  message(ws, raw) {
    ws.data.lastSeen = Date.now();
    if (typeof raw !== "string") return;
    if (raw === "ping") {
      ws.send("pong");
      return;
    }
    if (ws.data.role === "watch") return;
    let parsed: { t?: unknown; to?: unknown; data?: unknown; info?: unknown } | null = null;
    try {
      parsed = JSON.parse(raw) as { t?: unknown; to?: unknown; data?: unknown; info?: unknown };
    } catch {
      return;
    }
    if (!parsed) return;

    if (parsed.t === "signal" && typeof parsed.to === "string" && ID_PATTERN.test(parsed.to)) {
      for (const target of sockets) {
        if (
          target.data.role !== "watch" &&
          target.data.room === ws.data.room &&
          target.data.id === parsed.to &&
          target.data.role !== ws.data.role
        ) {
          send(target, { t: "signal", from: ws.data.id, data: parsed.data });
          break;
        }
      }
    } else if (
      parsed.t === "publish" &&
      ws.data.role === "host" &&
      raw.length <= MAX_ROOM_INFO_LENGTH + 64
    ) {
      ws.data.info = parsed.info ?? null;
      announce();
    }
  },

  close(ws) {
    sockets.delete(ws);
    if (ws.data.role === "host") {
      const stillHosted = findHost(ws.data.room, ws);
      if (!stillHosted) {
        for (const peer of sockets) {
          if (peer.data.role === "peer" && peer.data.room === ws.data.room) {
            send(peer, { t: "host", id: null });
          }
        }
      }
      if (ws.data.info !== null) announce(ws);
    }
  },
};
