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
  /** Horizontal center fraction relative to portrait width (0.5 = dead center). */
  cx: number;
  /** Vertical anchor fraction relative to portrait height. */
  cy: number;
  /** Target rendered width as a fraction of portrait width. */
  widthFrac: number;
  /** Anchor alignment inside the trimmed prop image ("center" | "bottom" | "top"). */
  alignY?: "center" | "bottom" | "top";
  /** Optional horizontal mirror so directional props (pipe, holder) tuck naturally into the mouth corner. */
  flipX?: boolean;
};

export type BuilderOption<Id extends string = string> = {
  id: Id;
  label: string;
  eraNote: string;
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
  {
    id: "base-1",
    label: "Side-Part",
    eraNote: "Clean-shaven Langley desk graduate — classic 1962 side-parted dark hair.",
    unlockStage: "allied",
    src: "/art/builder/base-1.webp",
  },
  {
    id: "base-2",
    label: "Auburn Bob",
    eraNote: "Sculpted 1962 auburn pageboy bob suited for Allied diplomatic receptions.",
    unlockStage: "allied",
    src: "/art/builder/base-2.webp",
  },
  {
    id: "base-3",
    label: "Riviera Wave",
    eraNote: "Short Continental dark wavy pixie-bob for Mediterranean & European cover.",
    unlockStage: "allied",
    src: "/art/builder/base-3.webp",
  },
  {
    id: "base-4",
    label: "Silver Sweep",
    eraNote: "Distinguished Scandinavian swept-back silver hair with cool academic composure.",
    unlockStage: "allied",
    src: "/art/builder/base-4.webp",
  },
  {
    id: "base-5",
    label: "Close-Cropped",
    eraNote: "April Box 0007 field operative — crisp close-cropped 1962 silhouette.",
    unlockStage: "neutral",
    src: "/art/builder/base-5.webp",
  },
  {
    id: "base-6",
    label: "Sleek Chignon",
    eraNote: "August Box 0002 deep-cover operative — poised 1962 dark updo chignon.",
    unlockStage: "soviet",
    src: "/art/builder/base-6.webp",
  },
];

export const WARDROBE_OPTIONS: readonly BuilderOption<WardrobeId>[] = [
  { id: "none", label: "Plain Collar", eraNote: "Base studio undershirt with no added outerwear.", unlockStage: "allied" },
  {
    id: "wear-tweed",
    label: "Tweed & Tie",
    eraNote: "Warm Langley herringbone tweed jacket & burgundy tie for Allied briefings.",
    unlockStage: "allied",
    src: "/art/builder/wear-tweed.webp",
    anchor: { cx: 0.5, cy: 0.705, widthFrac: 1.06, alignY: "top" },
  },
  {
    id: "wear-diplomat",
    label: "Navy Blazer",
    eraNote: "Crisp midnight-navy diplomatic blazer with ivory collar & pocket square.",
    unlockStage: "allied",
    src: "/art/builder/wear-diplomat.webp",
    anchor: { cx: 0.5, cy: 0.685, widthFrac: 1.06, alignY: "top" },
  },
  {
    id: "wear-trench",
    label: "Spy Trench",
    eraNote: "April Continental khaki double-breasted trenchcoat with knotted silk scarf.",
    unlockStage: "neutral",
    src: "/art/builder/wear-trench.webp",
    anchor: { cx: 0.5, cy: 0.665, widthFrac: 1.08, alignY: "top" },
  },
  {
    id: "wear-pearls",
    label: "Jacket & Pearls",
    eraNote: "April tailored emerald wool jacket over ivory silk blouse and cream pearls.",
    unlockStage: "neutral",
    src: "/art/builder/wear-pearls.webp",
    anchor: { cx: 0.5, cy: 0.68, widthFrac: 1.04, alignY: "top" },
  },
  {
    id: "wear-greatcoat",
    label: "Fur Greatcoat",
    eraNote: "August Soviet winter heavy charcoal wool greatcoat with astrakhan fur shawl.",
    unlockStage: "soviet",
    src: "/art/builder/wear-greatcoat.webp",
    anchor: { cx: 0.5, cy: 0.665, widthFrac: 1.08, alignY: "top" },
  },
];

export const HAT_OPTIONS: readonly BuilderOption<HatId>[] = [
  { id: "none", label: "Bareheaded", eraNote: "No headwear — shows natural 1962 coiffure.", unlockStage: "allied" },
  {
    id: "hat-fedora",
    label: "Trilby Fedora",
    eraNote: "Classic 1962 charcoal felt trilby fedora with crimson ribbon band.",
    unlockStage: "allied",
    src: "/art/builder/hat-fedora.webp",
    anchor: { cx: 0.5, cy: 0.305, widthFrac: 0.72, alignY: "bottom" },
  },
  {
    id: "hat-homburg",
    label: "Homburg",
    eraNote: "Formal slate-navy diplomatic Homburg with curled brim for embassy crossings.",
    unlockStage: "allied",
    src: "/art/builder/hat-homburg.webp",
    anchor: { cx: 0.5, cy: 0.3, widthFrac: 0.68, alignY: "bottom" },
  },
  {
    id: "hat-beret",
    label: "Riviera Beret",
    eraNote: "April burgundy wool Continental beret tilted across the brow.",
    unlockStage: "neutral",
    src: "/art/builder/hat-beret.webp",
    anchor: { cx: 0.48, cy: 0.285, widthFrac: 0.58, alignY: "bottom" },
  },
  {
    id: "hat-pillbox",
    label: "Pillbox Hat",
    eraNote: "April ivory-and-camel tailored diplomatic pillbox with subtle veil trim.",
    unlockStage: "neutral",
    src: "/art/builder/hat-pillbox.webp",
    anchor: { cx: 0.5, cy: 0.305, widthFrac: 0.49, alignY: "bottom" },
  },
  {
    id: "hat-ushanka",
    label: "Fur Ushanka",
    eraNote: "August Siberian astrakhan fur ushanka cap with crimson-gold pin and ear flaps.",
    unlockStage: "soviet",
    src: "/art/builder/hat-ushanka.webp",
    anchor: { cx: 0.5, cy: 0.44, widthFrac: 0.71, alignY: "bottom" },
  },
];

export const EYEWEAR_OPTIONS: readonly BuilderOption<EyewearId>[] = [
  { id: "none", label: "None", eraNote: "Clear unobstructed gaze.", unlockStage: "allied" },
  {
    id: "eye-hornrims",
    label: "Horn-Rimmed",
    eraNote: "1962 tortoiseshell academic spectacles softening sharp cheekbones.",
    unlockStage: "allied",
    src: "/art/builder/eye-hornrims.webp",
    anchor: { cx: 0.5, cy: 0.378, widthFrac: 0.36, alignY: "center" },
  },
  {
    id: "eye-wire",
    label: "Wire Specs",
    eraNote: "Antique brass round wire-rim glasses suited for archival cover.",
    unlockStage: "allied",
    src: "/art/builder/eye-wire.webp",
    anchor: { cx: 0.5, cy: 0.378, widthFrac: 0.35, alignY: "center" },
  },
  {
    id: "eye-shades",
    label: "Dark Shades",
    eraNote: "April smoked-obsidian Continental sunglasses hiding eye contact at checkpoints.",
    unlockStage: "neutral",
    src: "/art/builder/eye-shades.webp",
    anchor: { cx: 0.5, cy: 0.378, widthFrac: 0.37, alignY: "center" },
  },
  {
    id: "eye-cateye",
    label: "Cat-Eye",
    eraNote: "April upswept tortoiseshell-and-gold 1962 cat-eye frames.",
    unlockStage: "neutral",
    src: "/art/builder/eye-cateye.webp",
    anchor: { cx: 0.5, cy: 0.375, widthFrac: 0.38, alignY: "center" },
  },
];

export const FACIAL_HAIR_OPTIONS: readonly BuilderOption<FacialHairId>[] = [
  { id: "none", label: "Clean-Shaven", eraNote: "No added facial hair.", unlockStage: "allied" },
  {
    id: "face-pencil",
    label: "Pencil Stache",
    eraNote: "Trimmed Continental pencil mustache applied cleanly with spirit gum.",
    unlockStage: "allied",
    src: "/art/builder/face-pencil.webp",
    anchor: { cx: 0.5, cy: 0.494, widthFrac: 0.17, alignY: "center" },
  },
  {
    id: "face-handlebar",
    label: "Diplomat Stache",
    eraNote: "Full chestnut-brown curved diplomat mustache.",
    unlockStage: "allied",
    src: "/art/builder/face-handlebar.webp",
    anchor: { cx: 0.5, cy: 0.496, widthFrac: 0.23, alignY: "center" },
  },
  {
    id: "face-goatee",
    label: "Van Dyke",
    eraNote: "April sculpted academic Van Dyke beard & slim mustache.",
    unlockStage: "neutral",
    src: "/art/builder/face-goatee.webp",
    anchor: { cx: 0.5, cy: 0.562, widthFrac: 0.21, alignY: "center" },
  },
  {
    id: "face-walrus",
    label: "Walrus Stache",
    eraNote: "August thick salt-and-pepper Eastern European walrus mustache.",
    unlockStage: "soviet",
    src: "/art/builder/face-walrus.webp",
    anchor: { cx: 0.5, cy: 0.502, widthFrac: 0.24, alignY: "center" },
  },
];

export const ACCESSORY_OPTIONS: readonly BuilderOption<AccessoryId>[] = [
  { id: "none", label: "None", eraNote: "Zero extra lapel or handheld props.", unlockStage: "allied" },
  {
    id: "acc-pipe",
    label: "Briar Pipe",
    eraNote: "Polished mahogany bent briar pipe clenched at the corner of the mouth.",
    unlockStage: "allied",
    src: "/art/builder/acc-pipe.webp",
    anchor: { cx: 0.62, cy: 0.555, widthFrac: 0.21, alignY: "center", flipX: true },
  },
  {
    id: "acc-camera",
    label: "Spy Leica",
    eraNote: "1962 rangefinder press camera slung cleanly at the collarbone.",
    unlockStage: "allied",
    src: "/art/builder/acc-camera.webp",
    anchor: { cx: 0.5, cy: 0.85, widthFrac: 0.34, alignY: "center" },
  },
  {
    id: "acc-holder",
    label: "Holder",
    eraNote: "April slender black-and-gold Riviera cigarette holder.",
    unlockStage: "neutral",
    src: "/art/builder/acc-holder.webp",
    anchor: { cx: 0.65, cy: 0.535, widthFrac: 0.23, alignY: "center", flipX: true },
  },
  {
    id: "acc-pin",
    label: "Lapel Crest",
    eraNote: "August brass-and-crimson diplomatic service lapel pin.",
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

/** Human-readable short summary of an operative's active layered disguise. */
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
