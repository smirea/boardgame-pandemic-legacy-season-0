import type { Affiliation } from "@repo/game";
import type { TracedIconId } from "#lib/symbols/tracedIcons.generated.ts";

export type BuilderCategory = "base" | "wardrobe" | "hat" | "eyewear" | "facialHair" | "accessory";

export type BaseOperativeId = "base-1" | "base-2" | "base-3" | "base-4" | "base-5" | "base-6";
export type WardrobeId = "none" | "wear-tweed" | "wear-diplomat" | "wear-trench" | "wear-pearls" | "wear-greatcoat";
export type HatId = "none" | "hat-fedora" | "hat-homburg" | "hat-beret" | "hat-pillbox" | "hat-ushanka";
export type EyewearId = "none" | "eye-hornrims" | "eye-wire" | "eye-shades" | "eye-cateye";
export type FacialHairId = "none" | "face-pencil" | "face-handlebar" | "face-goatee" | "face-walrus";
export type AccessoryId = "none" | "acc-pipe" | "acc-camera" | "acc-holder" | "acc-pin";

export type AgentAppearance = {
  baseId: BaseOperativeId;
  wardrobe: WardrobeId;
  hat: HatId;
  eyewear: EyewearId;
  facialHair: FacialHairId;
  accessory: AccessoryId;
};

/**
 * Calibrated anatomical landmarks in normalized canonical 3:4 portrait space (480x640).
 * Every overlay computes its draw transform directly from the active base operative's profile.
 */
export type BasePortraitProfile = {
  headCenterX: number;
  crownY: number;
  hatLineY: number;
  browY: number;
  headLeftX: number;
  headRightX: number;
  hairBottomY: number;
  eyeY: number;
  leftPupilX: number;
  rightPupilX: number;
  noseBaseY: number;
  philtrumY: number;
  mouthY: number;
  mouthLeftX: number;
  mouthRightX: number;
  chinY: number;
  neckLeftX: number;
  neckRightX: number;
  collarLineY: number;
  shoulderY: number;
  /** Exact normalized polygon of the base undershirt erased before painting outerwear so neck/skin/hair remain untouched. */
  shirtMask: readonly (readonly [number, number])[];
};

export type WardrobeProfile = {
  kind: "wardrobe";
  aspect: number;
  anchorX: number;
  anchorY: number;
  widthFrac: number;
  collarOffsetY?: number;
  lapelPinX: number;
  lapelPinY: number;
};

export type HatProfile = {
  kind: "hat";
  aspect: number;
  anchorX: number;
  anchorY: number;
  innerHeadSpanFrac: number;
  crownToHeadScale: number;
  hatLineOffsetY?: number;
  offsetX?: number;
};

export type EyewearProfile = {
  kind: "eyewear";
  aspect: number;
  anchorX: number;
  anchorY: number;
  leftLensX: number;
  rightLensX: number;
  scaleBoost: number;
  eyeOffsetY?: number;
};

export type FacialHairProfile =
  | {
      kind: "mustache";
      aspect: number;
      anchorX: number;
      anchorY: number;
      widthToMouthRatio: number;
      philtrumOffsetY?: number;
    }
  | {
      kind: "goatee";
      aspect: number;
      anchorX: number;
      mustacheY: number;
      mouthGapY: number;
      chinBottomY: number;
      chinExtraY: number;
    };

export type AccessoryProfile =
  | {
      kind: "mouth-prop";
      aspect: number;
      mouthpieceX: number;
      mouthpieceY: number;
      flipX: boolean;
      rotationDeg: number;
      widthFrac: number;
      mouthInsetX: number;
      mouthOffsetY?: number;
    }
  | {
      kind: "neck-camera";
      aspect: number;
      anchorX: number;
      anchorY: number;
      widthFrac: number;
      chestDropY: number;
    }
  | {
      kind: "lapel-pin";
      aspect: number;
      anchorX: number;
      anchorY: number;
      widthFrac: number;
    };

export type OverlayProfile = WardrobeProfile | HatProfile | EyewearProfile | FacialHairProfile | AccessoryProfile;

/** Resolved canonical 3:4 portrait draw transform for a single overlay layer. */
export type ResolvedLayerPlacement = {
  src: string;
  category: Exclude<BuilderCategory, "base">;
  targetX: number;
  targetY: number;
  pivotX: number;
  pivotY: number;
  widthFrac: number;
  heightFrac: number;
  flipX?: boolean;
  rotationRad?: number;
  clipTopY?: number;
};

export type BuilderOption<Id extends string = string, P = BasePortraitProfile | OverlayProfile> = {
  id: Id;
  label: string;
  unlockStage: Affiliation;
  src?: string;
  profile?: P;
};

export const CANONICAL_PORTRAIT_ASPECT = 3 / 4;

export const BUILDER_CATEGORIES: readonly { id: BuilderCategory; label: string; icon: TracedIconId }[] = [
  { id: "base", label: "Operative", icon: "hair" },
  { id: "wardrobe", label: "Wardrobe", icon: "wardrobe" },
  { id: "hat", label: "Headwear", icon: "hat" },
  { id: "eyewear", label: "Eyewear", icon: "eyewear" },
  { id: "facialHair", label: "Facial Hair", icon: "facial-hair" },
  { id: "accessory", label: "Props", icon: "accessory" },
] as const;

export const BASE_PORTRAIT_PROFILES: Record<BaseOperativeId, BasePortraitProfile> = {
  "base-1": {
    headCenterX: 0.5,
    crownY: 0.145,
    hatLineY: 0.268,
    browY: 0.368,
    headLeftX: 0.312,
    headRightX: 0.688,
    hairBottomY: 0.47,
    eyeY: 0.398,
    leftPupilX: 0.41,
    rightPupilX: 0.588,
    noseBaseY: 0.493,
    philtrumY: 0.517,
    mouthY: 0.542,
    mouthLeftX: 0.422,
    mouthRightX: 0.582,
    chinY: 0.63,
    neckLeftX: 0.355,
    neckRightX: 0.645,
    collarLineY: 0.702,
    shoulderY: 0.685,
    shirtMask: [
      [0, 0.635],
      [0.34, 0.635],
      [0.355, 0.695],
      [0.405, 0.742],
      [0.5, 0.768],
      [0.595, 0.742],
      [0.645, 0.695],
      [0.66, 0.635],
      [1, 0.635],
      [1, 1],
      [0, 1],
    ],
  },
  "base-2": {
    headCenterX: 0.5,
    crownY: 0.138,
    hatLineY: 0.265,
    browY: 0.364,
    headLeftX: 0.318,
    headRightX: 0.682,
    hairBottomY: 0.615,
    eyeY: 0.402,
    leftPupilX: 0.408,
    rightPupilX: 0.59,
    noseBaseY: 0.493,
    philtrumY: 0.52,
    mouthY: 0.545,
    mouthLeftX: 0.428,
    mouthRightX: 0.574,
    chinY: 0.628,
    neckLeftX: 0.382,
    neckRightX: 0.618,
    collarLineY: 0.715,
    shoulderY: 0.705,
    shirtMask: [
      [0, 0.645],
      [0.372, 0.645],
      [0.372, 0.755],
      [0.42, 0.782],
      [0.5, 0.795],
      [0.58, 0.782],
      [0.628, 0.755],
      [0.628, 0.645],
      [1, 0.645],
      [1, 1],
      [0, 1],
    ],
  },
  "base-3": {
    headCenterX: 0.5,
    crownY: 0.145,
    hatLineY: 0.265,
    browY: 0.368,
    headLeftX: 0.318,
    headRightX: 0.682,
    hairBottomY: 0.572,
    eyeY: 0.404,
    leftPupilX: 0.408,
    rightPupilX: 0.592,
    noseBaseY: 0.493,
    philtrumY: 0.518,
    mouthY: 0.544,
    mouthLeftX: 0.425,
    mouthRightX: 0.576,
    chinY: 0.628,
    neckLeftX: 0.382,
    neckRightX: 0.618,
    collarLineY: 0.712,
    shoulderY: 0.702,
    shirtMask: [
      [0, 0.64],
      [0.372, 0.64],
      [0.372, 0.76],
      [0.41, 0.84],
      [0.5, 0.875],
      [0.59, 0.84],
      [0.628, 0.76],
      [0.628, 0.64],
      [1, 0.64],
      [1, 1],
      [0, 1],
    ],
  },
  "base-4": {
    headCenterX: 0.5,
    crownY: 0.144,
    hatLineY: 0.265,
    browY: 0.368,
    headLeftX: 0.312,
    headRightX: 0.688,
    hairBottomY: 0.48,
    eyeY: 0.398,
    leftPupilX: 0.41,
    rightPupilX: 0.588,
    noseBaseY: 0.493,
    philtrumY: 0.517,
    mouthY: 0.542,
    mouthLeftX: 0.422,
    mouthRightX: 0.582,
    chinY: 0.63,
    neckLeftX: 0.355,
    neckRightX: 0.645,
    collarLineY: 0.702,
    shoulderY: 0.685,
    shirtMask: [
      [0, 0.635],
      [0.34, 0.635],
      [0.355, 0.695],
      [0.405, 0.742],
      [0.5, 0.769],
      [0.595, 0.742],
      [0.645, 0.695],
      [0.66, 0.635],
      [1, 0.635],
      [1, 1],
      [0, 1],
    ],
  },
  "base-5": {
    headCenterX: 0.5,
    crownY: 0.148,
    hatLineY: 0.262,
    browY: 0.365,
    headLeftX: 0.316,
    headRightX: 0.684,
    hairBottomY: 0.43,
    eyeY: 0.4,
    leftPupilX: 0.41,
    rightPupilX: 0.59,
    noseBaseY: 0.496,
    philtrumY: 0.52,
    mouthY: 0.548,
    mouthLeftX: 0.42,
    mouthRightX: 0.582,
    chinY: 0.638,
    neckLeftX: 0.355,
    neckRightX: 0.645,
    collarLineY: 0.712,
    shoulderY: 0.685,
    shirtMask: [
      [0, 0.64],
      [0.34, 0.64],
      [0.355, 0.695],
      [0.405, 0.745],
      [0.5, 0.772],
      [0.595, 0.745],
      [0.645, 0.695],
      [0.66, 0.64],
      [1, 0.64],
      [1, 1],
      [0, 1],
    ],
  },
  "base-6": {
    headCenterX: 0.5,
    crownY: 0.136,
    hatLineY: 0.265,
    browY: 0.366,
    headLeftX: 0.318,
    headRightX: 0.682,
    hairBottomY: 0.49,
    eyeY: 0.405,
    leftPupilX: 0.41,
    rightPupilX: 0.59,
    noseBaseY: 0.495,
    philtrumY: 0.52,
    mouthY: 0.546,
    mouthLeftX: 0.428,
    mouthRightX: 0.574,
    chinY: 0.628,
    neckLeftX: 0.38,
    neckRightX: 0.62,
    collarLineY: 0.712,
    shoulderY: 0.702,
    shirtMask: [
      [0, 0.64],
      [0.37, 0.64],
      [0.37, 0.748],
      [0.42, 0.765],
      [0.5, 0.773],
      [0.58, 0.765],
      [0.63, 0.748],
      [0.63, 0.64],
      [1, 0.64],
      [1, 1],
      [0, 1],
    ],
  },
};

export const BASE_OPERATIVES: readonly BuilderOption<BaseOperativeId, BasePortraitProfile>[] = [
  { id: "base-1", label: "01", unlockStage: "allied", src: "/art/builder/base-1.webp", profile: BASE_PORTRAIT_PROFILES["base-1"] },
  { id: "base-2", label: "02", unlockStage: "allied", src: "/art/builder/base-2.webp", profile: BASE_PORTRAIT_PROFILES["base-2"] },
  { id: "base-3", label: "03", unlockStage: "allied", src: "/art/builder/base-3.webp", profile: BASE_PORTRAIT_PROFILES["base-3"] },
  { id: "base-4", label: "04", unlockStage: "allied", src: "/art/builder/base-4.webp", profile: BASE_PORTRAIT_PROFILES["base-4"] },
  { id: "base-5", label: "05", unlockStage: "neutral", src: "/art/builder/base-5.webp", profile: BASE_PORTRAIT_PROFILES["base-5"] },
  { id: "base-6", label: "06", unlockStage: "soviet", src: "/art/builder/base-6.webp", profile: BASE_PORTRAIT_PROFILES["base-6"] },
];

export const WARDROBE_OPTIONS: readonly BuilderOption<WardrobeId, WardrobeProfile>[] = [
  { id: "none", label: "Plain", unlockStage: "allied" },
  {
    id: "wear-tweed",
    label: "Tweed",
    unlockStage: "allied",
    src: "/art/builder/wear-tweed.webp",
    profile: {
      kind: "wardrobe",
      aspect: 420 / 261,
      anchorX: 0.5,
      anchorY: 0.21,
      widthFrac: 1.15,
      collarOffsetY: -0.002,
      lapelPinX: 0.365,
      lapelPinY: 0.44,
    },
  },
  {
    id: "wear-diplomat",
    label: "Blazer",
    unlockStage: "allied",
    src: "/art/builder/wear-diplomat.webp",
    profile: {
      kind: "wardrobe",
      aspect: 420 / 308,
      anchorX: 0.5,
      anchorY: 0.195,
      widthFrac: 1.15,
      collarOffsetY: 0.0,
      lapelPinX: 0.355,
      lapelPinY: 0.41,
    },
  },
  {
    id: "wear-trench",
    label: "Trench",
    unlockStage: "neutral",
    src: "/art/builder/wear-trench.webp",
    profile: {
      kind: "wardrobe",
      aspect: 420 / 317,
      anchorX: 0.5,
      anchorY: 0.165,
      widthFrac: 1.16,
      collarOffsetY: -0.006,
      lapelPinX: 0.335,
      lapelPinY: 0.48,
    },
  },
  {
    id: "wear-pearls",
    label: "Pearls",
    unlockStage: "neutral",
    src: "/art/builder/wear-pearls.webp",
    profile: {
      kind: "wardrobe",
      aspect: 420 / 310,
      anchorX: 0.5,
      anchorY: 0.24,
      widthFrac: 1.13,
      collarOffsetY: 0.012,
      lapelPinX: 0.295,
      lapelPinY: 0.4,
    },
  },
  {
    id: "wear-greatcoat",
    label: "Greatcoat",
    unlockStage: "soviet",
    src: "/art/builder/wear-greatcoat.webp",
    profile: {
      kind: "wardrobe",
      aspect: 420 / 317,
      anchorX: 0.5,
      anchorY: 0.175,
      widthFrac: 1.18,
      collarOffsetY: -0.004,
      lapelPinX: 0.365,
      lapelPinY: 0.465,
    },
  },
];

export const HAT_OPTIONS: readonly BuilderOption<HatId, HatProfile>[] = [
  { id: "none", label: "None", unlockStage: "allied" },
  {
    id: "hat-fedora",
    label: "Trilby",
    unlockStage: "allied",
    src: "/art/builder/hat-fedora.webp",
    profile: {
      kind: "hat",
      aspect: 420 / 284,
      anchorX: 0.5,
      anchorY: 0.72,
      innerHeadSpanFrac: 0.64,
      crownToHeadScale: 1.22,
      hatLineOffsetY: 0.018,
    },
  },
  {
    id: "hat-homburg",
    label: "Homburg",
    unlockStage: "allied",
    src: "/art/builder/hat-homburg.webp",
    profile: {
      kind: "hat",
      aspect: 420 / 271,
      anchorX: 0.5,
      anchorY: 0.71,
      innerHeadSpanFrac: 0.6,
      crownToHeadScale: 1.19,
      hatLineOffsetY: 0.018,
    },
  },
  {
    id: "hat-beret",
    label: "Beret",
    unlockStage: "neutral",
    src: "/art/builder/hat-beret.webp",
    profile: {
      kind: "hat",
      aspect: 420 / 261,
      anchorX: 0.5,
      anchorY: 0.85,
      innerHeadSpanFrac: 0.62,
      crownToHeadScale: 1.18,
      hatLineOffsetY: 0.048,
      offsetX: 0.024,
    },
  },
  {
    id: "hat-pillbox",
    label: "Pillbox",
    unlockStage: "neutral",
    src: "/art/builder/hat-pillbox.webp",
    profile: {
      kind: "hat",
      aspect: 420 / 319,
      anchorX: 0.5,
      anchorY: 0.54,
      innerHeadSpanFrac: 0.7,
      crownToHeadScale: 0.98,
      hatLineOffsetY: -0.028,
    },
  },
  {
    id: "hat-ushanka",
    label: "Ushanka",
    unlockStage: "soviet",
    src: "/art/builder/hat-ushanka.webp",
    profile: {
      kind: "hat",
      aspect: 420 / 381,
      anchorX: 0.5,
      anchorY: 0.5,
      innerHeadSpanFrac: 0.64,
      crownToHeadScale: 1.3,
      hatLineOffsetY: -0.005,
    },
  },
];

export const EYEWEAR_OPTIONS: readonly BuilderOption<EyewearId, EyewearProfile>[] = [
  { id: "none", label: "None", unlockStage: "allied" },
  {
    id: "eye-hornrims",
    label: "Horn-Rim",
    unlockStage: "allied",
    src: "/art/builder/eye-hornrims.webp",
    profile: {
      kind: "eyewear",
      aspect: 384 / 130,
      anchorX: 0.5,
      anchorY: 0.49,
      leftLensX: 0.246,
      rightLensX: 0.751,
      scaleBoost: 1.07,
      eyeOffsetY: 0.004,
    },
  },
  {
    id: "eye-wire",
    label: "Wire Specs",
    unlockStage: "allied",
    src: "/art/builder/eye-wire.webp",
    profile: {
      kind: "eyewear",
      aspect: 384 / 138,
      anchorX: 0.5,
      anchorY: 0.5,
      leftLensX: 0.288,
      rightLensX: 0.71,
      scaleBoost: 0.94,
      eyeOffsetY: 0.004,
    },
  },
  {
    id: "eye-shades",
    label: "Shades",
    unlockStage: "neutral",
    src: "/art/builder/eye-shades.webp",
    profile: {
      kind: "eyewear",
      aspect: 420 / 146,
      anchorX: 0.5,
      anchorY: 0.48,
      leftLensX: 0.255,
      rightLensX: 0.745,
      scaleBoost: 1.1,
      eyeOffsetY: 0.002,
    },
  },
  {
    id: "eye-cateye",
    label: "Cat-Eye",
    unlockStage: "neutral",
    src: "/art/builder/eye-cateye.webp",
    profile: {
      kind: "eyewear",
      aspect: 384 / 133,
      anchorX: 0.5,
      anchorY: 0.51,
      leftLensX: 0.262,
      rightLensX: 0.735,
      scaleBoost: 1.1,
      eyeOffsetY: 0.002,
    },
  },
];

export const FACIAL_HAIR_OPTIONS: readonly BuilderOption<FacialHairId, FacialHairProfile>[] = [
  { id: "none", label: "None", unlockStage: "allied" },
  {
    id: "face-pencil",
    label: "Pencil",
    unlockStage: "allied",
    src: "/art/builder/face-pencil.webp",
    profile: {
      kind: "mustache",
      aspect: 420 / 66,
      anchorX: 0.5,
      anchorY: 0.5,
      widthToMouthRatio: 1.08,
      philtrumOffsetY: 0.003,
    },
  },
  {
    id: "face-handlebar",
    label: "Diplomat",
    unlockStage: "allied",
    src: "/art/builder/face-handlebar.webp",
    profile: {
      kind: "mustache",
      aspect: 420 / 118,
      anchorX: 0.5,
      anchorY: 0.42,
      widthToMouthRatio: 1.45,
      philtrumOffsetY: 0.001,
    },
  },
  {
    id: "face-goatee",
    label: "Van Dyke",
    unlockStage: "neutral",
    src: "/art/builder/face-goatee.webp",
    profile: {
      kind: "goatee",
      aspect: 389 / 397,
      anchorX: 0.5,
      mustacheY: 0.15,
      mouthGapY: 0.36,
      chinBottomY: 0.96,
      chinExtraY: 0.012,
    },
  },
  {
    id: "face-walrus",
    label: "Walrus",
    unlockStage: "soviet",
    src: "/art/builder/face-walrus.webp",
    profile: {
      kind: "mustache",
      aspect: 420 / 210,
      anchorX: 0.5,
      anchorY: 0.34,
      widthToMouthRatio: 1.48,
      philtrumOffsetY: 0.0,
    },
  },
];

export const ACCESSORY_OPTIONS: readonly BuilderOption<AccessoryId, AccessoryProfile>[] = [
  { id: "none", label: "None", unlockStage: "allied" },
  {
    id: "acc-pipe",
    label: "Pipe",
    unlockStage: "allied",
    src: "/art/builder/acc-pipe.webp",
    profile: {
      kind: "mouth-prop",
      aspect: 420 / 288,
      mouthpieceX: 0.955,
      mouthpieceY: 0.055,
      flipX: true,
      rotationDeg: 4,
      widthFrac: 0.27,
      mouthInsetX: 0.012,
      mouthOffsetY: 0.003,
    },
  },
  {
    id: "acc-camera",
    label: "Leica",
    unlockStage: "allied",
    src: "/art/builder/acc-camera.webp",
    profile: {
      kind: "neck-camera",
      aspect: 259 / 420,
      anchorX: 0.5,
      anchorY: 0.67,
      widthFrac: 0.29,
      chestDropY: 0.038,
    },
  },
  {
    id: "acc-holder",
    label: "Holder",
    unlockStage: "neutral",
    src: "/art/builder/acc-holder.webp",
    profile: {
      kind: "mouth-prop",
      aspect: 420 / 250,
      mouthpieceX: 0.965,
      mouthpieceY: 0.055,
      flipX: true,
      rotationDeg: -50,
      widthFrac: 0.29,
      mouthInsetX: 0.01,
      mouthOffsetY: 0.002,
    },
  },
  {
    id: "acc-pin",
    label: "Crest Pin",
    unlockStage: "soviet",
    src: "/art/builder/acc-pin.webp",
    profile: {
      kind: "lapel-pin",
      aspect: 418 / 420,
      anchorX: 0.5,
      anchorY: 0.5,
      widthFrac: 0.074,
    },
  },
];

export const STAGE_RANK: Record<Affiliation, number> = { allied: 0, neutral: 1, soviet: 2 };

export function isUnlockedForStage(itemStage: Affiliation, currentStage: Affiliation): boolean {
  return STAGE_RANK[itemStage] <= STAGE_RANK[currentStage];
}

export function getOptionById<T extends { id: string }>(list: readonly T[], id: string): T | undefined {
  return list.find((o) => o.id === id);
}

function heightFromWidth(widthFrac: number, imgAspect: number): number {
  return (widthFrac * CANONICAL_PORTRAIT_ASPECT) / imgAspect;
}

function widthFromHeight(heightFrac: number, imgAspect: number): number {
  return (heightFrac * imgAspect) / CANONICAL_PORTRAIT_ASPECT;
}

/** Resolves all overlay layers for an appearance against the active base character's calibrated anatomical profile. */
export function resolveAppearanceLayers(
  appearance: AgentAppearance,
  aspectLookup?: (src: string) => number | undefined,
): readonly ResolvedLayerPlacement[] {
  const base = BASE_PORTRAIT_PROFILES[appearance.baseId] ?? BASE_PORTRAIT_PROFILES["base-1"];
  const layers: ResolvedLayerPlacement[] = [];

  const getAspect = (src: string, fallback: number) => aspectLookup?.(src) ?? fallback;

  let resolvedWardrobe: { placement: ResolvedLayerPlacement; profile: WardrobeProfile } | null = null;
  const wardrobe = getOptionById(WARDROBE_OPTIONS, appearance.wardrobe);
  if (wardrobe?.src && wardrobe.profile) {
    const p = wardrobe.profile;
    const aspect = getAspect(wardrobe.src, p.aspect);
    const placement: ResolvedLayerPlacement = {
      src: wardrobe.src,
      category: "wardrobe",
      targetX: base.headCenterX,
      targetY: base.collarLineY + (p.collarOffsetY ?? 0),
      pivotX: p.anchorX,
      pivotY: p.anchorY,
      widthFrac: p.widthFrac,
      heightFrac: heightFromWidth(p.widthFrac, aspect),
    };
    layers.push(placement);
    resolvedWardrobe = { placement, profile: p };
  }

  const facial = getOptionById(FACIAL_HAIR_OPTIONS, appearance.facialHair);
  if (facial?.src && facial.profile) {
    const p = facial.profile;
    const aspect = getAspect(facial.src, p.aspect);
    const mouthCenterX = (base.mouthLeftX + base.mouthRightX) / 2;
    const mouthWidth = base.mouthRightX - base.mouthLeftX;
    if (p.kind === "mustache") {
      const widthFrac = mouthWidth * p.widthToMouthRatio;
      layers.push({
        src: facial.src,
        category: "facialHair",
        targetX: mouthCenterX,
        targetY: base.philtrumY + (p.philtrumOffsetY ?? 0),
        pivotX: p.anchorX,
        pivotY: p.anchorY,
        widthFrac,
        heightFrac: heightFromWidth(widthFrac, aspect),
      });
    } else {
      const targetSpanY = base.chinY + p.chinExtraY - base.philtrumY;
      const heightFrac = targetSpanY / (p.chinBottomY - p.mustacheY);
      const widthFrac = widthFromHeight(heightFrac, aspect);
      layers.push({
        src: facial.src,
        category: "facialHair",
        targetX: mouthCenterX,
        targetY: base.philtrumY,
        pivotX: p.anchorX,
        pivotY: p.mustacheY,
        widthFrac,
        heightFrac,
      });
    }
  }

  const eyewear = getOptionById(EYEWEAR_OPTIONS, appearance.eyewear);
  if (eyewear?.src && eyewear.profile) {
    const p = eyewear.profile;
    const aspect = getAspect(eyewear.src, p.aspect);
    const eyeCenterX = (base.leftPupilX + base.rightPupilX) / 2;
    const interpupillarySpan = base.rightPupilX - base.leftPupilX;
    const lensSpan = p.rightLensX - p.leftLensX;
    const widthFrac = (interpupillarySpan / lensSpan) * p.scaleBoost;
    layers.push({
      src: eyewear.src,
      category: "eyewear",
      targetX: eyeCenterX,
      targetY: base.eyeY + (p.eyeOffsetY ?? 0),
      pivotX: p.anchorX,
      pivotY: p.anchorY,
      widthFrac,
      heightFrac: heightFromWidth(widthFrac, aspect),
    });
  }

  const hat = getOptionById(HAT_OPTIONS, appearance.hat);
  if (hat?.src && hat.profile) {
    const p = hat.profile;
    const aspect = getAspect(hat.src, p.aspect);
    const headWidth = base.headRightX - base.headLeftX;
    const widthFrac = (headWidth * p.crownToHeadScale) / p.innerHeadSpanFrac;
    layers.push({
      src: hat.src,
      category: "hat",
      targetX: base.headCenterX + (p.offsetX ?? 0),
      targetY: base.hatLineY + (p.hatLineOffsetY ?? 0),
      pivotX: p.anchorX,
      pivotY: p.anchorY,
      widthFrac,
      heightFrac: heightFromWidth(widthFrac, aspect),
    });
  }

  const acc = getOptionById(ACCESSORY_OPTIONS, appearance.accessory);
  if (acc?.src && acc.profile) {
    const p = acc.profile;
    const aspect = getAspect(acc.src, p.aspect);
    if (p.kind === "mouth-prop") {
      layers.push({
        src: acc.src,
        category: "accessory",
        targetX: base.mouthRightX - p.mouthInsetX,
        targetY: base.mouthY + (p.mouthOffsetY ?? 0),
        pivotX: p.mouthpieceX,
        pivotY: p.mouthpieceY,
        widthFrac: p.widthFrac,
        heightFrac: heightFromWidth(p.widthFrac, aspect),
        flipX: p.flipX,
        rotationRad: (p.rotationDeg * Math.PI) / 180,
      });
    } else if (p.kind === "neck-camera") {
      layers.push({
        src: acc.src,
        category: "accessory",
        targetX: base.headCenterX,
        targetY: base.collarLineY + p.chestDropY,
        pivotX: p.anchorX,
        pivotY: p.anchorY,
        widthFrac: p.widthFrac,
        heightFrac: heightFromWidth(p.widthFrac, aspect),
        clipTopY: base.collarLineY - 0.045,
      });
    } else {
      let targetX = base.headCenterX - 0.235;
      let targetY = base.collarLineY + 0.145;
      if (resolvedWardrobe) {
        const { placement: wp, profile: wprof } = resolvedWardrobe;
        targetX = wp.targetX + (wprof.lapelPinX - wp.pivotX) * wp.widthFrac;
        targetY = wp.targetY + (wprof.lapelPinY - wp.pivotY) * wp.heightFrac;
      }
      layers.push({
        src: acc.src,
        category: "accessory",
        targetX,
        targetY,
        pivotX: p.anchorX,
        pivotY: p.anchorY,
        widthFrac: p.widthFrac,
        heightFrac: heightFromWidth(p.widthFrac, aspect),
      });
    }
  }

  return layers;
}

/** Returns every distinct non-empty asset URL required to composite one AgentAppearance. */
export function appearanceLayerSpecs(appearance: AgentAppearance): readonly { src: string }[] {
  const layers: { src: string }[] = [];
  const base = getOptionById(BASE_OPERATIVES, appearance.baseId);
  if (base?.src) layers.push({ src: base.src });
  for (const overlay of resolveAppearanceLayers(appearance)) {
    layers.push({ src: overlay.src });
  }
  return layers;
}

/** Short summary of an operative's active layered disguise. */
export function summarizeAppearance(appearance: AgentAppearance): string {
  const parts: string[] = [];
  const hat = getOptionById(HAT_OPTIONS, appearance.hat);
  const eye = getOptionById(EYEWEAR_OPTIONS, appearance.eyewear);
  const face = getOptionById(FACIAL_HAIR_OPTIONS, appearance.facialHair);
  const wear = getOptionById(WARDROBE_OPTIONS, appearance.wardrobe);
  if (hat && hat.id !== "none") parts.push(hat.label);
  if (eye && eye.id !== "none") parts.push(eye.label);
  if (face && face.id !== "none") parts.push(face.label);
  if (parts.length === 0 && wear && wear.id !== "none") parts.push(wear.label);
  return parts.length > 0 ? parts.slice(0, 2).join(" + ") : "Unadorned";
}
