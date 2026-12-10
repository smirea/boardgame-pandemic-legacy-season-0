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

export type LayerAnchor = {
  cx: number;
  cy: number;
  widthFrac: number;
  alignY?: "center" | "bottom" | "top";
  flipX?: boolean;
};

export type BuilderOption<Id extends string = string> = {
  id: Id;
  label: string;
  unlockStage: Affiliation;
  src?: string;
  anchor?: LayerAnchor;
};

export const BUILDER_CATEGORIES: readonly { id: BuilderCategory; label: string; icon: TracedIconId }[] = [
  { id: "base", label: "Operative", icon: "hair" },
  { id: "wardrobe", label: "Wardrobe", icon: "wardrobe" },
  { id: "hat", label: "Headwear", icon: "hat" },
  { id: "eyewear", label: "Eyewear", icon: "eyewear" },
  { id: "facialHair", label: "Facial Hair", icon: "facial-hair" },
  { id: "accessory", label: "Props", icon: "accessory" },
] as const;

export const BASE_OPERATIVES: readonly BuilderOption<BaseOperativeId>[] = [
  { id: "base-1", label: "01", unlockStage: "allied", src: "/art/builder/base-1.webp" },
  { id: "base-2", label: "02", unlockStage: "allied", src: "/art/builder/base-2.webp" },
  { id: "base-3", label: "03", unlockStage: "allied", src: "/art/builder/base-3.webp" },
  { id: "base-4", label: "04", unlockStage: "allied", src: "/art/builder/base-4.webp" },
  { id: "base-5", label: "05", unlockStage: "neutral", src: "/art/builder/base-5.webp" },
  { id: "base-6", label: "06", unlockStage: "soviet", src: "/art/builder/base-6.webp" },
];

export const WARDROBE_OPTIONS: readonly BuilderOption<WardrobeId>[] = [
  { id: "none", label: "Plain", unlockStage: "allied" },
  {
    id: "wear-tweed",
    label: "Tweed",
    unlockStage: "allied",
    src: "/art/builder/wear-tweed.webp",
    anchor: { cx: 0.5, cy: 0.655, widthFrac: 1.09, alignY: "top" },
  },
  {
    id: "wear-diplomat",
    label: "Blazer",
    unlockStage: "allied",
    src: "/art/builder/wear-diplomat.webp",
    anchor: { cx: 0.5, cy: 0.645, widthFrac: 1.09, alignY: "top" },
  },
  {
    id: "wear-trench",
    label: "Trench",
    unlockStage: "neutral",
    src: "/art/builder/wear-trench.webp",
    anchor: { cx: 0.5, cy: 0.635, widthFrac: 1.1, alignY: "top" },
  },
  {
    id: "wear-pearls",
    label: "Pearls",
    unlockStage: "neutral",
    src: "/art/builder/wear-pearls.webp",
    anchor: { cx: 0.5, cy: 0.65, widthFrac: 1.08, alignY: "top" },
  },
  {
    id: "wear-greatcoat",
    label: "Greatcoat",
    unlockStage: "soviet",
    src: "/art/builder/wear-greatcoat.webp",
    anchor: { cx: 0.5, cy: 0.635, widthFrac: 1.1, alignY: "top" },
  },
];

export const HAT_OPTIONS: readonly BuilderOption<HatId>[] = [
  { id: "none", label: "None", unlockStage: "allied" },
  {
    id: "hat-fedora",
    label: "Trilby",
    unlockStage: "allied",
    src: "/art/builder/hat-fedora.webp",
    anchor: { cx: 0.5, cy: 0.305, widthFrac: 0.72, alignY: "bottom" },
  },
  {
    id: "hat-homburg",
    label: "Homburg",
    unlockStage: "allied",
    src: "/art/builder/hat-homburg.webp",
    anchor: { cx: 0.5, cy: 0.3, widthFrac: 0.68, alignY: "bottom" },
  },
  {
    id: "hat-beret",
    label: "Beret",
    unlockStage: "neutral",
    src: "/art/builder/hat-beret.webp",
    anchor: { cx: 0.48, cy: 0.285, widthFrac: 0.58, alignY: "bottom" },
  },
  {
    id: "hat-pillbox",
    label: "Pillbox",
    unlockStage: "neutral",
    src: "/art/builder/hat-pillbox.webp",
    anchor: { cx: 0.5, cy: 0.32, widthFrac: 0.51, alignY: "bottom" },
  },
  {
    id: "hat-ushanka",
    label: "Ushanka",
    unlockStage: "soviet",
    src: "/art/builder/hat-ushanka.webp",
    anchor: { cx: 0.5, cy: 0.44, widthFrac: 0.71, alignY: "bottom" },
  },
];

export const EYEWEAR_OPTIONS: readonly BuilderOption<EyewearId>[] = [
  { id: "none", label: "None", unlockStage: "allied" },
  {
    id: "eye-hornrims",
    label: "Horn-Rim",
    unlockStage: "allied",
    src: "/art/builder/eye-hornrims.webp",
    anchor: { cx: 0.5, cy: 0.378, widthFrac: 0.36, alignY: "center" },
  },
  {
    id: "eye-wire",
    label: "Wire Specs",
    unlockStage: "allied",
    src: "/art/builder/eye-wire.webp",
    anchor: { cx: 0.5, cy: 0.378, widthFrac: 0.35, alignY: "center" },
  },
  {
    id: "eye-shades",
    label: "Shades",
    unlockStage: "neutral",
    src: "/art/builder/eye-shades.webp",
    anchor: { cx: 0.5, cy: 0.378, widthFrac: 0.37, alignY: "center" },
  },
  {
    id: "eye-cateye",
    label: "Cat-Eye",
    unlockStage: "neutral",
    src: "/art/builder/eye-cateye.webp",
    anchor: { cx: 0.5, cy: 0.375, widthFrac: 0.38, alignY: "center" },
  },
];

export const FACIAL_HAIR_OPTIONS: readonly BuilderOption<FacialHairId>[] = [
  { id: "none", label: "None", unlockStage: "allied" },
  {
    id: "face-pencil",
    label: "Pencil",
    unlockStage: "allied",
    src: "/art/builder/face-pencil.webp",
    anchor: { cx: 0.5, cy: 0.494, widthFrac: 0.17, alignY: "center" },
  },
  {
    id: "face-handlebar",
    label: "Diplomat",
    unlockStage: "allied",
    src: "/art/builder/face-handlebar.webp",
    anchor: { cx: 0.5, cy: 0.496, widthFrac: 0.23, alignY: "center" },
  },
  {
    id: "face-goatee",
    label: "Van Dyke",
    unlockStage: "neutral",
    src: "/art/builder/face-goatee.webp",
    anchor: { cx: 0.5, cy: 0.562, widthFrac: 0.21, alignY: "center" },
  },
  {
    id: "face-walrus",
    label: "Walrus",
    unlockStage: "soviet",
    src: "/art/builder/face-walrus.webp",
    anchor: { cx: 0.5, cy: 0.502, widthFrac: 0.24, alignY: "center" },
  },
];

export const ACCESSORY_OPTIONS: readonly BuilderOption<AccessoryId>[] = [
  { id: "none", label: "None", unlockStage: "allied" },
  {
    id: "acc-pipe",
    label: "Pipe",
    unlockStage: "allied",
    src: "/art/builder/acc-pipe.webp",
    anchor: { cx: 0.62, cy: 0.555, widthFrac: 0.21, alignY: "center", flipX: true },
  },
  {
    id: "acc-camera",
    label: "Leica",
    unlockStage: "allied",
    src: "/art/builder/acc-camera.webp",
    anchor: { cx: 0.5, cy: 0.85, widthFrac: 0.34, alignY: "center" },
  },
  {
    id: "acc-holder",
    label: "Holder",
    unlockStage: "neutral",
    src: "/art/builder/acc-holder.webp",
    anchor: { cx: 0.658, cy: 0.532, widthFrac: 0.23, alignY: "top", flipX: true },
  },
  {
    id: "acc-pin",
    label: "Crest Pin",
    unlockStage: "soviet",
    src: "/art/builder/acc-pin.webp",
    anchor: { cx: 0.33, cy: 0.87, widthFrac: 0.105, alignY: "center" },
  },
];

export const STAGE_RANK: Record<Affiliation, number> = { allied: 0, neutral: 1, soviet: 2 };

export function isUnlockedForStage(itemStage: Affiliation, currentStage: Affiliation): boolean {
  return STAGE_RANK[itemStage] <= STAGE_RANK[currentStage];
}

export function getOptionById<T extends BuilderOption>(list: readonly T[], id: string): T | undefined {
  return list.find((o) => o.id === id);
}

/** Returns every distinct non-empty asset URL required to composite one AgentAppearance. */
export function appearanceLayerSpecs(appearance: AgentAppearance): readonly { src: string; anchor?: LayerAnchor }[] {
  const layers: { src: string; anchor?: LayerAnchor }[] = [];
  const base = getOptionById(BASE_OPERATIVES, appearance.baseId);
  if (base?.src) layers.push({ src: base.src });

  const wardrobe = getOptionById(WARDROBE_OPTIONS, appearance.wardrobe);
  if (wardrobe?.src) layers.push({ src: wardrobe.src, anchor: wardrobe.anchor });

  const facial = getOptionById(FACIAL_HAIR_OPTIONS, appearance.facialHair);
  if (facial?.src) layers.push({ src: facial.src, anchor: facial.anchor });

  const eyewear = getOptionById(EYEWEAR_OPTIONS, appearance.eyewear);
  if (eyewear?.src) layers.push({ src: eyewear.src, anchor: eyewear.anchor });

  const hat = getOptionById(HAT_OPTIONS, appearance.hat);
  if (hat?.src) layers.push({ src: hat.src, anchor: hat.anchor });

  const acc = getOptionById(ACCESSORY_OPTIONS, appearance.accessory);
  if (acc?.src) layers.push({ src: acc.src, anchor: acc.anchor });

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
