import type { CityId, RegionId } from "@repo/game";
import type { Channels } from "#lib/motion/sequence.ts";

/**
 * Living dread atmosphere channels driven by live campaign & board state (DESIGN.md §3, CAMPAIGN-BEATS.md §2).
 * Every lighting and tension-ring channel animates smoothly through Stage/Sequence on the real 3D Desk.
 */
export type DreadState = {
  /** Threat Level rate (2 = calm espionage, 3 = rising pressure, 4 = acute crisis). */
  threatRate: 2 | 3 | 4;
  /** Cities holding 3 Enemy Agents (imminent Incident). */
  primedAgents: readonly CityId[];
  /** Cities holding 3 MEDUSA Disease Cubes (imminent Outbreak). */
  primedMedusa: readonly CityId[];
  /** Biological era contamination intensity (0 = pure spycraft, 1–3 = escalating MEDUSA dread). */
  medusaIntensity: 0 | 1 | 2 | 3;
  /** Region currently swept by a Reconnaissance Satellite overhead, or null. */
  satelliteRegion: RegionId | null;
  /** Late-night December "One Chance Only" crisis footing. */
  december: boolean;
};

export const CALM_DREAD: DreadState = {
  threatRate: 2,
  primedAgents: [],
  primedMedusa: [],
  medusaIntensity: 0,
  satelliteRegion: null,
  december: false,
};

export const TRACKED_AGENT_CITIES: readonly CityId[] = ["moscow", "prague"];
export const TRACKED_MEDUSA_CITIES: readonly CityId[] = ["cairo", "lagos"];
export const TRACKED_SAT_REGIONS: readonly RegionId[] = ["europe", "asia"];

export const agentChannel = (city: CityId) => `agent_${city}`;
export const medusaChannel = (city: CityId) => `medusa_${city}`;
export const satChannel = (region: RegionId) => `sat_${region}`;

/** Converts a DreadState into continuous lighting and per-ring draw channels played by `Stage`. */
export function dreadChannels(dread: DreadState): Channels {
  const channels: Channels = {
    lampIntensity: dread.december ? 12.2 : dread.threatRate === 4 ? 14.2 : dread.threatRate === 3 ? 15.6 : 17,
    lampAngle: dread.december ? 0.46 : dread.threatRate === 4 ? 0.52 : 0.6,
    windowIntensity: dread.december ? 11.5 : dread.medusaIntensity > 0 ? 18 - dread.medusaIntensity * 1.4 : 21,
    hemiIntensity: dread.december ? 0.16 : dread.threatRate === 4 ? 0.22 : 0.3,
    medusaCast: dread.medusaIntensity / 3,
  };
  for (const city of TRACKED_AGENT_CITIES) {
    channels[agentChannel(city)] = dread.primedAgents.includes(city) ? 1 : 0;
  }
  for (const city of TRACKED_MEDUSA_CITIES) {
    channels[medusaChannel(city)] = dread.primedMedusa.includes(city) ? 1 : 0;
  }
  for (const region of TRACKED_SAT_REGIONS) {
    channels[satChannel(region)] = dread.satelliteRegion === region ? 1 : 0;
  }
  return channels;
}
