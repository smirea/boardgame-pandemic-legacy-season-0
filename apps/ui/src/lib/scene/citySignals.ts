import { pack, type CityId } from "@repo/game";
import type { BoardCityPieces } from "./board.ts";
import type { Channels } from "#lib/motion/sequence.ts";
import { agentChannel, medusaChannel } from "./dread.ts";
import type { BeaconIntent, BeaconTone } from "#lib/symbols/beacon.ts";

type Signal = {
  intent: BeaconIntent;
  tone?: BeaconTone;
  color?: string;
  secondary?: string;
  width: number;
  gap: number;
  glow: number;
  dashed?: boolean;
};

const quiet = { intent: "warning", gap: 1, glow: 0, width: 2 } as const;
const red = "var(--signal-espionage)";
const green = "var(--signal-medusa)";
export const citySignals = {
  legal: { intent: "highlight", width: 2.5, gap: 1.5, glow: 3 },
  legalAgents: { intent: "highlight", secondary: red, width: 3, gap: 1.5, glow: 3 },
  legalCubes: { intent: "highlight", secondary: green, width: 3, gap: 1.5, glow: 3 },
  legalBoth: { intent: "highlight", color: red, secondary: green, dashed: true, width: 3, gap: 1.5, glow: 3 },
  hover: { intent: "focus", color: "var(--surface-sticker)", width: 3, gap: 2, glow: 4 },
  card: { intent: "highlight", tone: "info", width: 3, gap: 2, glow: 5 },
  target: { intent: "highlight", dashed: true, width: 3, gap: 2, glow: 2 },
  "chance-low": { ...quiet, tone: "muted", width: 1.5 },
  "chance-mid": { ...quiet, tone: "warn", width: 2.5 },
  "chance-high": { ...quiet, color: "var(--signal-espionage-deep)", width: 3.5 },
  agents: { ...quiet, color: red },
  cubes: { ...quiet, color: green },
  primed: { ...quiet, color: red, secondary: green },
  incident: { ...quiet, color: red, width: 4.5 },
  outbreak: { ...quiet, color: green, width: 4.5 },
  both: { ...quiet, color: red, secondary: green, width: 4.5 },
} as const satisfies Record<string, Signal>;

export type CitySignal = keyof typeof citySignals;

export type BoardRiskSpotlight = {
  city: CityId;
  pct: number;
  kind: "incident" | "outbreak" | "target" | "chance-high" | "chance-mid" | "chance-low" | "card";
};

export function cityMarks(
  pieces: readonly BoardCityPieces[], legal: ReadonlySet<CityId> | undefined,
  spots: readonly BoardRiskSpotlight[], dread: Channels, ring: Channels,
) {
  const marks = new Map<CityId, { signal: CitySignal; opacity: number; progress: number }>();
  function mark(city: CityId, signal: CitySignal, opacity = 1, progress = 1) {
    marks.set(city, { signal, opacity, progress });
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
    const previous = marks.get(city)?.signal;
    if ((kind === "incident" && previous === "outbreak") || (kind === "outbreak" && previous === "incident")) mark(city, "both");
    else mark(city, kind, kind === "target" ? pct : 1);
  }
  const current = pack.cities[ring.index!];
  if (current && ring.drawn! > 0) mark(current.id, "hover", 1, ring.drawn);
  return marks;
}
