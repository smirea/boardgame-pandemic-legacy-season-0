import { Group } from "three";
import type { CharacterBuilderEntry, CharacterGender, WardrobeState } from "../../types.ts";
import {
  applyCoatColor,
  applyHairColor,
  applyIris,
  applySkinTone,
  createMaterials,
  disposeMaterials,
  type CoatColor,
  type HairColor,
  type IrisColor,
  type SkinTone,
} from "./materials.ts";
import { createAnimator } from "./poses.ts";
import { buildFigure } from "./rig.ts";

function oneOf<T extends string>(value: string, options: readonly T[], fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

function applyLook(mats: ReturnType<typeof createMaterials>, state: WardrobeState) {
  const skin = oneOf(String(state.extras.complexion ?? "fair"), ["fair", "olive", "deep", "cool"] as const, "fair");
  const coat = oneOf(String(state.extras.coat ?? "charcoal"), ["charcoal", "navy", "camel", "black"] as const, "charcoal");
  const hair = oneOf(
    String(state.extras.hairColor ?? "chestnut"),
    ["jet", "chestnut", "auburn", "silver", "blonde"] as const,
    "chestnut",
  );
  const eyes = oneOf(String(state.extras.eyes ?? "hazel"), ["hazel", "grey", "brown"] as const, "hazel");
  applySkinTone(mats, skin satisfies SkinTone);
  applyCoatColor(mats, coat satisfies CoatColor);
  applyHairColor(mats, hair satisfies HairColor);
  applyIris(mats, eyes satisfies IrisColor);
}

export const grokFastBuilder: CharacterBuilderEntry = {
  id: "grok-fast",
  shortName: "Grok 4.7 Fast",
  title: "Grok 4.7 (xhigh · fast)",
  status: "ready",
  meta: {
    authorLabel: "Grok 4.7",
    category: "ai-delegate",
    providerDetail: "cursor · grok-4.7 · reasoning_effort: xhigh · fastMode: true",
    buildDurationSec: 2271,
    approach:
      "Procedural 1962 field operatives: sculpted heads, lofted tailoring, and canvas-woven cloth, rigged with a shared Three.js skeleton.",
    riggingSummary:
      "20 bones and 6 sockets per operative. Coat, sleeves, legs, and scarf are skinned; head, hands, shoes, hair, hats, and jewelry are parented to bones. Five poses crossfade, and a raised arm uses two-bone IK.",
    assetSummary:
      "Procedural TypeScript (9 files, no GLBs). About 25k triangles per operative, about 17k drawn with one hairstyle. Canvas weave and grain on cloth, skin, and leather.",
    notes: [
      "Wall-clock total 37m 51s across 2 runs: 21m 24s initial run (provider drop after 6 files) + 16m 27s retry.",
      "Male skull is 1.78 m and the female skull is 1.68 m, feet on y = 0, facing +Z. A hat adds a few centimetres.",
      "Fedora and ushanka are sized from each head's radii so the crown clears the sculpt.",
      "Hair tightens onto the scalp while a hat is worn. The scarf's hanging end is its own bone.",
    ],
  },
  catalog: {
    genders: {
      male: { label: "Male operative", description: "Charcoal overcoat, knitted tie, and oxfords" },
      female: { label: "Female operative", description: "Belted day suit, pencil skirt, and low heels" },
    },
    hairstyles: {
      male: [
        { id: "hair-1", label: "Side part", description: "Ivy League cut with a left part" },
        { id: "hair-2", label: "Crew cut", description: "Short cropped crown" },
      ],
      female: [
        { id: "hair-1", label: "Bouffant", description: "1962 lifted crown" },
        { id: "hair-2", label: "Flip", description: "Shoulder-length outward flip" },
      ],
    },
    hats: [
      { id: "hat-1", label: "Fedora", description: "Pinched crown and snapped brim" },
      { id: "hat-2", label: "Ushanka", description: "Fur cap with ear flaps" },
    ],
    jewelry: [
      { id: "jewelry-1", label: "Wristwatch", description: "Steel field watch on the left wrist" },
      { id: "jewelry-2", label: "Lapel pin", description: "Small gilt pin on the left lapel" },
    ],
    scarf: { label: "Wool scarf", description: "Wrapped at the throat with a fringed end" },
    poses: [
      { id: "idle", label: "Hold position" },
      { id: "brim", label: "Tip the brim" },
      { id: "watch", label: "Check the watch" },
      { id: "collar", label: "Straighten the collar" },
      { id: "patrol", label: "On patrol" },
    ],
    extraControls: [
      {
        kind: "choice",
        id: "complexion",
        label: "Complexion",
        options: [
          { id: "fair", label: "Fair" },
          { id: "olive", label: "Olive" },
          { id: "deep", label: "Deep" },
          { id: "cool", label: "Cool" },
        ],
        defaultValue: "fair",
      },
      {
        kind: "choice",
        id: "coat",
        label: "Coat",
        options: [
          { id: "charcoal", label: "Charcoal" },
          { id: "navy", label: "Navy" },
          { id: "camel", label: "Camel" },
          { id: "black", label: "Black" },
        ],
        defaultValue: "charcoal",
      },
      {
        kind: "choice",
        id: "hairColor",
        label: "Hair color",
        options: [
          { id: "jet", label: "Jet" },
          { id: "chestnut", label: "Chestnut" },
          { id: "auburn", label: "Auburn" },
          { id: "silver", label: "Silver" },
          { id: "blonde", label: "Blonde" },
        ],
        defaultValue: "chestnut",
      },
      {
        kind: "choice",
        id: "eyes",
        label: "Eyes",
        options: [
          { id: "hazel", label: "Hazel" },
          { id: "grey", label: "Grey" },
          { id: "brown", label: "Brown" },
        ],
        defaultValue: "hazel",
      },
      {
        kind: "choice",
        id: "eyewear",
        label: "Eyewear",
        options: [
          { id: "none", label: "None" },
          { id: "spectacles", label: "Spectacles" },
          { id: "shades", label: "Shades" },
        ],
        defaultValue: "none",
      },
      { kind: "toggle", id: "mustache", label: "Mustache", defaultValue: false },
    ],
  },
  create({ palette, initialState }) {
    const mats = createMaterials(palette);
    const studio = new Group();
    studio.name = "Grok 4.7 operatives";
    const figures = {
      male: buildFigure("male", mats),
      female: buildFigure("female", mats),
    } satisfies Record<CharacterGender, ReturnType<typeof buildFigure>>;
    const animators = {
      male: createAnimator(figures.male),
      female: createAnimator(figures.female),
    };
    let active: (typeof figures)[CharacterGender] | null = null;

    const applyState = (state: WardrobeState) => {
      const next = figures[state.gender];
      const switched = active !== next;
      if (switched) {
        active?.root.removeFromParent();
        studio.add(next.root);
        active = next;
      }
      applyLook(mats, state);
      next.dress(state);
      animators[state.gender].apply(state.pose, switched);
    };
    applyState(initialState);

    return {
      root: studio,
      applyState,
      update(deltaSec, elapsedSec) {
        if (!active) return false;
        animators[active.gender].update(deltaSec, elapsedSec);
        return true;
      },
      getRigNodes: () => (active ? [...active.bones, ...active.sockets] : []),
      dispose() {
        studio.clear();
        figures.male.dispose();
        figures.female.dispose();
        disposeMaterials(mats);
      },
    };
  },
};
