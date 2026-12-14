import type { Channels } from "#lib/motion/sequence.ts";

export type DreadState = {
  /** Threat Level rate (2 = calm espionage, 3 = rising pressure, 4 = acute crisis). */
  threatRate: 2 | 3 | 4;
  /** Biological era contamination intensity (0 = pure spycraft, 1–3 = escalating MEDUSA dread). */
  medusaIntensity: 0 | 1 | 2 | 3;
  /** Late-night December "One Chance Only" crisis footing. */
  december: boolean;
};

export const CALM_DREAD: DreadState = {
  threatRate: 2,
  medusaIntensity: 0,
  december: false,
};

export function dreadChannels(dread: DreadState): Channels {
  return {
    lampIntensity: dread.december ? 12.2 : dread.threatRate === 4 ? 14.2 : dread.threatRate === 3 ? 15.6 : 17,
    lampAngle: dread.december ? 0.46 : dread.threatRate === 4 ? 0.52 : 0.6,
    windowIntensity: dread.december ? 11.5 : dread.medusaIntensity > 0 ? 18 - dread.medusaIntensity * 1.4 : 21,
    hemiIntensity: dread.december ? 0.16 : dread.threatRate === 4 ? 0.22 : 0.3,
    medusaCast: dread.medusaIntensity / 3,
  };
}
