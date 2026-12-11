import type { Object3D } from "three";
import type { Palette } from "#lib/scene/palette.ts";

export type CharacterGender = "male" | "female";
export type HairOptionId = "none" | "hair-1" | "hair-2";
export type HatOptionId = "none" | "hat-1" | "hat-2";
export type JewelryOptionId = "jewelry-1" | "jewelry-2";
export type BuilderCategory = "ai-delegate" | "open-source";

export type BuilderOption<Id extends string = string> = {
  id: Id;
  label: string;
  description?: string;
};

export type BuilderExtraControl =
  | {
      kind: "choice";
      id: string;
      label: string;
      options: readonly BuilderOption[];
      defaultValue: string;
    }
  | {
      kind: "toggle";
      id: string;
      label: string;
      defaultValue: boolean;
    };

export type WardrobeState = {
  gender: CharacterGender;
  hair: HairOptionId;
  hat: HatOptionId;
  jewelry: readonly JewelryOptionId[];
  scarf: boolean;
  pose: string;
  extras: Record<string, string | boolean>;
};

export type BuilderCatalog = {
  genders: Record<CharacterGender, { label: string; description?: string }>;
  hairstyles: Record<
    CharacterGender,
    readonly [BuilderOption<"hair-1">, BuilderOption<"hair-2">]
  >;
  hats: readonly [BuilderOption<"hat-1">, BuilderOption<"hat-2">];
  jewelry: readonly [BuilderOption<"jewelry-1">, BuilderOption<"jewelry-2">];
  scarf: { label: string; description?: string };
  poses: readonly BuilderOption[];
  extraControls?: readonly BuilderExtraControl[];
};

export type BuilderBuildMeta = {
  authorLabel: string;
  category: BuilderCategory;
  providerDetail: string;
  /** Wall-clock build duration in seconds (null when pending or pre-built OSS). */
  buildDurationSec: number | null;
  approach: string;
  riggingSummary: string;
  assetSummary: string;
  license?: string;
  sourceUrl?: string;
  notes: readonly string[];
};

export type CharacterRigInstance = {
  /** Root Object3D mounted on the studio plinth at (0, 0, 0), +Y up, +Z forward, ~1.70-1.85m tall. */
  root: Object3D;
  /** Update the rig when gender, wardrobe, pose, or builder extras change. */
  applyState: (state: WardrobeState) => void | Promise<void>;
  /** Per-frame animation tick. Return true if transforms changed so the renderer redraws. */
  update?: (deltaSec: number, elapsedSec: number, state: WardrobeState) => boolean;
  /** Optional explicit rig joint / socket nodes for the skeleton overlay inspector. */
  getRigNodes?: () => readonly Object3D[];
  /** Release geometries, materials, textures, and animation mixers. */
  dispose: () => void;
};

export type CharacterBuilderEntry = {
  id: string;
  shortName: string;
  title: string;
  status: "stub" | "ready";
  meta: BuilderBuildMeta;
  catalog: BuilderCatalog;
  create: (context: {
    palette: Palette;
    initialState: WardrobeState;
  }) => Promise<CharacterRigInstance> | CharacterRigInstance;
};

export type LiveRigStats = {
  triangles: number;
  totalTriangles: number;
  vertices: number;
  meshCount: number;
  totalMeshCount: number;
  skinnedMeshCount: number;
  boneCount: number;
  rigJointCount: number;
  socketNames: readonly string[];
  materialCount: number;
  textureCount: number;
  widthM: number;
  heightM: number;
  depthM: number;
  minYM: number;
  loadTimeMs: number;
  applyTimeMs: number;
};

export function defaultWardrobeFor(entry: CharacterBuilderEntry): WardrobeState {
  const extras: Record<string, string | boolean> = {};
  for (const ctrl of entry.catalog.extraControls ?? []) {
    extras[ctrl.id] = ctrl.defaultValue;
  }
  return {
    gender: "male",
    hair: "hair-1",
    hat: "hat-1",
    jewelry: ["jewelry-1"],
    scarf: true,
    pose: entry.catalog.poses[0]?.id ?? "idle",
    extras,
  };
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "—";
  const rounded = Math.max(0, Math.round(seconds));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, "0")}s` : `${secs}s`;
}
