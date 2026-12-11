import { Group } from "three";
import type { CharacterBuilderEntry, CharacterGender, WardrobeState } from "../../types.ts";
import { createAnimator } from "./poses.ts";
import { buildRig } from "./rig.ts";

export const codexSolBuilder: CharacterBuilderEntry = {
  id: "codex-sol",
  shortName: "Codex 6.2 Sol",
  title: "Codex GPT-6.2 Sol (high)",
  status: "ready",
  meta: {
    authorLabel: "Codex GPT-6.2 Sol",
    category: "ai-delegate",
    providerDetail: "codex · gpt-6.2-sol · reasoningEffort: high",
    buildDurationSec: 692,
    approach: "Procedural Three.js character sculpts with period tailoring and woven bump detail.",
    riggingSummary: "21 bones per operative. Weighted sleeves and legs, linked wardrobe sockets, and two-bone arm IK.",
    assetSummary: "61 KB procedural TypeScript (8 files, 0 external GLBs); 16 KiB generated weave bump texture.",
    notes: [
      "Hat selection compresses the hair crown while preserving its visible outline.",
      "The two scarf ends move independently from the chest wrap.",
    ],
  },
  catalog: {
    genders: {
      male: { label: "Male Operative", description: "Worsted double-breasted overcoat and cordovan Oxfords" },
      female: { label: "Female Operative", description: "Belted teal day suit and low-heeled pumps" },
    },
    hairstyles: {
      male: [
        { id: "hair-1", label: "Ivy League Side Part" },
        { id: "hair-2", label: "Slicked Pompadour" },
      ],
      female: [
        { id: "hair-1", label: "Italian Pageboy" },
        { id: "hair-2", label: "French Twist" },
      ],
    },
    hats: [
      { id: "hat-1", label: "Snap-Brim Trilby" },
      { id: "hat-2", label: "Wool Beret" },
    ],
    jewelry: [
      { id: "jewelry-1", label: "Enamel Lapel Pin" },
      { id: "jewelry-2", label: "Gold Dress Watch" },
    ],
    scarf: { label: "Fringed Travel Scarf" },
    poses: [
      { id: "idle", label: "Stand Watch" },
      { id: "collar", label: "Adjust Collar" },
      { id: "salute", label: "Tip Hat" },
      { id: "time-check", label: "Check the Time" },
    ],
  },
  create({ initialState }) {
    const root = new Group();
    root.name = "Codex Sol operatives";
    const build = (gender: CharacterGender) => {
      const rig = buildRig(gender);
      return { rig, animator: createAnimator(rig) };
    };
    const rigs = { male: build("male"), female: build("female") };
    let active: (typeof rigs)[CharacterGender] | undefined;

    function applyState(state: WardrobeState) {
      const selected = rigs[state.gender];
      const switched = active !== selected;
      if (switched) {
        active?.rig.root.removeFromParent();
        root.add(selected.rig.root);
        active = selected;
      }
      selected.rig.dress(state);
      selected.animator.apply(state.pose, switched);
    }
    applyState(initialState);

    return {
      root,
      applyState,
      update(delta, elapsed) {
        active?.animator.update(delta, elapsed);
        return true;
      },
      dispose() {
        root.clear();
        for (const { rig } of Object.values(rigs)) rig.dispose();
      },
    };
  },
};
