import type { Affiliation, DoorId, PassportColor, PlayerCard, RegionId, ThreatCard } from "@repo/game";
import { SCANS, scanForRef } from "./scans.generated.ts";
import type { ScanEntry } from "./scans.generated.ts";

export { SCANS, scanForRef };
export type { ScanEntry };

/**
 * True while the user holds `O` anywhere outside a text field, swapping generated cards
 * and printed documents in-place to their scanned originals.
 */
export const originals = $state({ held: false });

const LEGACY_EVENT_SCANS: Record<string, string> = {
  "bureaucratic-entanglements": "legacy/01-07",
  "encoded-messages": "legacy/01-08",
  "weekend-rendezvous": "legacy/01-09",
  "scramble-teams": "legacy/01-10",
  diversion: "legacy/02-10",
  "one-quiet-night": "legacy/03-09",
  "undocumented-actions": "legacy/04-22",
  "extended-time": "legacy/04-23",
  "border-security": "legacy/05-09",
  "trial-vaccine": "legacy/06-14",
  "spectrum-interference": "legacy/07-07",
  "decryption-book": "legacy/09-13",
};

const SATELLITE_SCANS: Record<RegionId, string> = {
  "pacific-rim": "player/1800",
  asia: "player/1801",
  africa: "player/1802",
  europe: "player/1803",
  "south-america": "player/1804",
  "north-america": "player/1805",
};

const SYMPTOM_SCANS: Record<string, string> = {
  "mild paralysis": "legacy/04-04",
  "difficulty breathing": "legacy/04-05",
  "lack of coordination": "legacy/04-06",
  "slurred speech": "legacy/04-07",
  tremors: "legacy/04-08",
  "slow response time": "legacy/04-09",
  "tingling limbs": "legacy/04-10",
  "blurred vision": "legacy/04-11",
  "memory loss": "legacy/04-12",
  weakness: "legacy/04-13",
  "persistent headache": "legacy/04-14",
  "radiating back pain": "legacy/04-15",
};

export function scanForPlayerCard(card: PlayerCard): ScanEntry | null {
  switch (card.kind) {
    case "city":
      return SCANS[`player/${card.city}`] ?? null;
    case "event": {
      const direct = SCANS[`event/${card.event}`];
      if (direct) return direct;
      const legacyRef = LEGACY_EVENT_SCANS[card.event];
      return legacyRef ? (SCANS[legacyRef] ?? null) : null;
    }
    case "escalation":
      return SCANS["player/escalation"] ?? null;
    case "satellite":
      return SCANS[SATELLITE_SCANS[card.region]] ?? null;
    case "relapse":
      return SCANS["legacy/09-11"] ?? null;
    case "symptom": {
      const ref = SYMPTOM_SCANS[card.name.trim().toLowerCase()] ?? "legacy/04-04";
      return SCANS[ref] ?? null;
    }
  }
}

export function scanForThreatCard(card: ThreatCard): ScanEntry | null {
  if (card.kind === "infection") {
    return SCANS["legacy/04-18"] ?? SCANS[`threat/${card.city}`] ?? null;
  }
  return SCANS[`threat/${card.city}`] ?? null;
}

export function scanForObjective(cardCode: string): ScanEntry | null {
  const trimmed = cardCode.trim();
  const stripped = trimmed.replace(/^ops-/, "");
  return (
    SCANS[`operations/${trimmed}`] ??
    SCANS[`operations/${stripped}`] ??
    SCANS[`legacy/${trimmed}`] ??
    SCANS[trimmed] ??
    null
  );
}

export function scanForPassport(color: PassportColor, affiliation: Affiliation): ScanEntry | null {
  return SCANS[`passport/${color}-${affiliation}`] ?? null;
}

export function scanForDoor(door: DoorId): ScanEntry | null {
  return SCANS[`door/${door}`] ?? null;
}
