import { pack, type CityId } from "@repo/game";
import type { BoardCityPieces } from "./board.ts";
import type { Channels } from "#lib/motion/sequence.ts";
import { agentChannel, medusaChannel } from "./dread.ts";
import { riskIntensity, type CitySignal } from "#lib/symbols/beacon.ts";

export type BoardRiskSpotlight = {
  city: CityId;
  pct: number;
  kind: "incident" | "outbreak" | "target" | "chance-high" | "chance-mid" | "chance-low" | "card";
};

export function cityMarks(
  pieces: readonly BoardCityPieces[], legal: ReadonlySet<CityId> | undefined,
  spots: readonly BoardRiskSpotlight[], dread: Channels, ring: Channels,
) {
  const marks = new Map<CityId, { signal: CitySignal; opacity: number; progress: number; intensity?: number }>();
  function mark(city: CityId, signal: CitySignal, opacity = 1, progress = 1, intensity?: number) {
    marks.set(city, { signal, opacity, progress, intensity });
  }
  const limits = new Map(pieces.map(p => [p.city, p]));
  for (const { id } of pack.cities) {
    const piece = limits.get(id);
    const agents = (piece?.agents ?? 0) >= 3 ? 1 : dread[agentChannel(id)] ?? 0;
    const cubes = (piece?.cubes ?? 0) >= 3 ? 1 : dread[medusaChannel(id)] ?? 0;
    if (agents || cubes) mark(id, agents && cubes ? "primed" : agents ? "agents" : "cubes", Math.max(agents, cubes));
  }
  for (const city of legal ?? []) {
    const limit = marks.get(city)?.signal;
    mark(city, limit === "primed" ? "legalBoth" : limit === "agents" ? "legalAgents" : limit === "cubes" ? "legalCubes" : "legal");
  }
  for (const { city, kind, pct } of spots) {
    if (kind === "target" || kind === "card") {
      mark(city, kind, kind === "target" ? pct : 1);
      continue;
    }
    const previous = marks.get(city);
    const combined = kind === "incident" && previous?.signal === "outbreak" || kind === "outbreak" && previous?.signal === "incident";
    const intensity = riskIntensity(pct, kind === "incident" || kind === "outbreak");
    if (combined) mark(city, "both", 1, 1, Math.max(intensity, previous.intensity ?? 0));
    else mark(city, kind, 1, 1, intensity);
  }
  const current = pack.cities[ring.index!];
  if (current && ring.drawn! > 0) mark(current.id, "resolved", 1, ring.drawn);
  return marks;
}
