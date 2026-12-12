import { resolve, sep } from "node:path";
import type { StatusResponse } from "@repo/shared";
import { config } from "./config";
import { originals, rulebook } from "./originals";
import { type SignalSocketData, signalWebSocket, upgradeSignalRequest } from "./signal";

const uiBuildPath = new URL("../../ui/build/", import.meta.url);
const mediaRootPath = resolve(new URL("../../../docs/game/media/", import.meta.url).pathname);

const server = Bun.serve<SignalSocketData>({
  development: config.environment === "development",
  idleTimeout: 120,
  port: config.port,
  websocket: signalWebSocket,
  routes: {
    "/api/debug/originals": originals,
    "/api/debug/rulebook.pdf": () => new Response(Bun.file(rulebook)),
    "/api/status": () =>
      Response.json({ ok: true, now: new Date().toISOString() } satisfies StatusResponse),
  },
  async fetch(request, srv) {
    const url = new URL(request.url);

    if (
      config.environment === "development" &&
      (url.pathname === "/signal" || url.pathname === "/signal/")
    ) {
      const failed = upgradeSignalRequest(request, srv);
      if (failed) return failed;
      return undefined as unknown as Response;
    }

    if (url.pathname.startsWith("/api/scans/")) {
      return scanFile(url.pathname.slice("/api/scans/".length));
    }

    if (url.pathname.startsWith("/api/")) {
      return Response.json({ ok: false, error: "Not found" }, { status: 404 });
    }

    return staticFile(url.pathname);
  },
});

async function scanFile(rawRelPath: string) {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawRelPath);
  } catch {
    return new Response("Bad scan path", { status: 400 });
  }
  const normalized = decoded.replace(/^media\//, "");
  const fullPath = resolve(mediaRootPath, normalized);
  if (fullPath !== mediaRootPath && !fullPath.startsWith(`${mediaRootPath}${sep}`)) {
    return new Response("Forbidden", { status: 403 });
  }
  const file = Bun.file(fullPath);
  if (!(await file.exists())) {
    return new Response("Scan not found", { status: 404 });
  }
  return new Response(file, {
    headers: {
      "cache-control": "public, max-age=86400",
    },
  });
}

async function staticFile(pathname: string) {
  const path = pathname === "/" ? "/index.html" : pathname;
  const file = Bun.file(new URL(`.${path}`, uiBuildPath));

  if (await file.exists()) {
    return new Response(file);
  }

  const index = Bun.file(new URL("./index.html", uiBuildPath));
  if (await index.exists()) {
    return new Response(index);
  }

  return new Response("UI build not found. Run `bun run build` or use `bun run dev`.", {
    status: 404,
  });
}

console.log(`server listening on http://${server.hostname}:${server.port}`);
