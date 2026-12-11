import type { CharacterBuilderEntry } from "../../types.ts";
import { EXTRA_CONTROLS } from "./looks.ts";
import { POSES } from "./poses.ts";
import { createOpusRig } from "./rig.ts";

export const opusHighBuilder: CharacterBuilderEntry = {
  id: "opus-high",
  shortName: "Opus 5.5 High",
  title: "Claude Opus 5.5 (high)",
  status: "ready",
  meta: {
    authorLabel: "Claude Opus 5.5",
    category: "ai-delegate",
    providerDetail: "claudeAgent · claude-opus-5-5 · effort: high",
    buildDurationSec: 3344,
    approach:
      "Blender 5.3 + numpy SDF sculpting: every head, garment, hairstyle and hat is a signed-distance field (smooth-union ellipsoids, tapered capsules, superelliptic lofts, surface-hugging shells) meshed with surface nets, Newton-projected, decimated and exported as skinned GLBs; poses run procedurally in TypeScript.",
    riggingSummary:
      "26-bone THREE.Skeleton per operative (root→hips→spine→chest→neck→head, clavicle/upperarm/forearm/hand/fingers/thumb, thigh/shin/foot/toes). Skin weights come from the same SDF parts that built each garment (soft-min over bone-tagged primitives, coat skirt split between hips and thighs). Rigid wear rides named sockets: socket_hair, socket_hat (per-hair seat empties), socket_eyes, socket_scarf, socket_jewelry_1 (wrist), socket_jewelry_2 (lapel), socket_hand_R. Poses blend FK deltas with analytic two-bone arm IK (pole vector, forearm twist, wrist aim and roll) anchored to the head or chest sockets, cross-faded over 0.45 s.",
    assetSummary:
      "male.glb + female.glb (skinned body, head with vertex-painted lips/stubble/liner, polar-UV eyes, brows, hands, coat, lapels, buttons, shirt/blouse, tie, trousers/stockings, shoes/pumps, scarf, 4 hair meshes each incl. hat-trimmed variants, socket/seat empties) and wardrobe.glb (trilby, karakul pirozhok, gold wristwatch, pearl rosette brooch); procedural browline/aviator eyewear in TS.",
    notes: [
      "Hair under a hat is a separate pre-trimmed mesh: the hairstyle SDF minus the hat hull at its seat, so nothing pokes through the crown or brim.",
      "Hat seats are auto-lifted in the pipeline until the shell clears the sculpted scalp by 0.6 mm for every gender × hair combination.",
      "Coat drape folds modulate the loft radius (not a displacement) so hems stay crisp; split normals keep lapel and button edges sharp.",
      "Rebuild with: Blender --background --python scripts/characters3d/opus-high.py -- wardrobe male female [--preview <dir>]",
    ],
  },
  catalog: {
    genders: {
      male: { label: "Field operative (M)", description: "1.78 m · Chesterfield overcoat, regimental tie, oxfords" },
      female: { label: "Field operative (F)", description: "1.68 m · belted double-breasted coat, stockings, kitten-heel pumps" },
    },
    hairstyles: {
      male: [
        { id: "hair-1", label: "Ivy League side part", description: "Brylcreem-combed side part with a soft quiff" },
        { id: "hair-2", label: "Butch crew cut", description: "Short-back-and-sides with a flat top" },
      ],
      female: [
        { id: "hair-1", label: "Bouffant flip", description: "Teased crown, side-swept fringe, flipped ends" },
        { id: "hair-2", label: "French twist", description: "Sleek sides swept into a vertical roll" },
      ],
    },
    hats: [
      { id: "hat-1", label: "Felt trilby", description: "Pinched teardrop crown, snap brim, grosgrain band" },
      { id: "hat-2", label: "Karakul pirozhok", description: "Moscow astrakhan wedge cap with a centre crease" },
    ],
    jewelry: [
      { id: "jewelry-1", label: "Gold wristwatch", description: "Left wrist, ivory dial on a calf strap" },
      { id: "jewelry-2", label: "Pearl rosette brooch", description: "Gold petals, enamel cabochon, seed pearls on the lapel" },
    ],
    scarf: { label: "Wool muffler / silk neckerchief", description: "Fringed muffler (M) or knotted silk square (F)" },
    poses: POSES.map(({ id, label, description }) => ({ id, label, description })),
    extraControls: EXTRA_CONTROLS,
  },
  create: ({ initialState }) => createOpusRig(initialState),
};
