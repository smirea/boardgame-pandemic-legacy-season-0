import { pack, type CityId } from "@repo/game";
import type { BoardCityPieces } from "./board.ts";
import type { Channels } from "#lib/motion/sequence.ts";
import { riskIntensity, type CitySignal } from "#lib/symbols/beacon.ts";

export type BoardRiskSpotlight = {
  city: CityId;
  pct: number;
  kind: "incident" | "outbreak" | "target" | "chance-high" | "chance-mid" | "chance-low" | "card";
};

export function cityMarks(
  pieces: readonly BoardCityPieces[], legal: ReadonlySet<CityId> | undefined,
  spots: readonly BoardRiskSpotlight[], ring: Channels,
) {
  const marks = new Map<CityId, { signal: CitySignal; opacity: number; progress: number; intensity?: number }>();
  function mark(city: CityId, signal: CitySignal, opacity = 1, progress = 1, intensity?: number) {
    marks.set(city, { signal, opacity, progress, intensity });
  }
  const inspectingRisks = spots.some(({ kind }) => kind !== "card" && kind !== "target");
  for (const piece of pieces) {
    const agents = (piece.agents ?? 0) >= 3;
    const cubes = (piece.cubes ?? 0) >= 3;
    if (legal?.has(piece.city)) {
      mark(piece.city, agents && cubes ? "legalBoth" : agents ? "legalAgents" : cubes ? "legalCubes" : "legal");
    } else if (inspectingRisks && (agents || cubes)) {
      mark(piece.city, agents && cubes ? "primed" : agents ? "agents" : "cubes");
    }
  }
  for (const city of legal ?? []) if (!marks.has(city)) mark(city, "legal");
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
