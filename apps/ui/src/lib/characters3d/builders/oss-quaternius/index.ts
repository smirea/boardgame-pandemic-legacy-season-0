import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Bone,
  BufferAttribute,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  SkinnedMesh,
  Vector3,
  type Object3D,
} from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { CharacterBuilderEntry, CharacterGender, WardrobeState } from "../../types.ts";
import {
  bindModularSkinnedPart,
  collectSkeleton,
  createBoneSocket,
  createSpyAccessorySet,
  loadCachedGlb,
  type SpyAccessorySet,
} from "../oss-shared/accessories.ts";

import animsUrl from "./assets/animations.glb?url";
import outfitFemaleUrl from "./assets/Female_Peasant.glb?url";
import beardUrl from "./assets/Hair_Beard.glb?url";
import hairBunsUrl from "./assets/Hair_Buns.glb?url";
import hairBuzzedUrl from "./assets/Hair_Buzzed.glb?url";
import hairLongUrl from "./assets/Hair_Long.glb?url";
import hairPartedUrl from "./assets/Hair_SimpleParted.glb?url";
import outfitMaleUrl from "./assets/Male_Peasant.glb?url";
import femaleUrl from "./assets/Superhero_Female.glb?url";
import maleUrl from "./assets/Superhero_Male.glb?url";

const HAIR_COLORS: Record<string, number> = {
  espresso: 0x2c2018,
  auburn: 0x70321f,
  blonde: 0xc29e59,
  silver: 0x9ca4ad,
};

const SUIT_TINTS: Record<string, number> = {
  charcoal: 0x3b3f47,
  navy: 0x2c3c54,
  olive: 0x3e4736,
  burgundy: 0x542c32,
};

const POSE_CLIP_MAP: Record<string, string> = {
  idle: "Idle_Loop",
  briefing: "Idle_Talking_Loop",
  walk: "Walk_Formal_Loop",
  pistol: "Pistol_Idle_Loop",
  tpose: "A_TPose",
};

type GenderRig = {
  container: Group;
  charRoot: Object3D;
  mixer: AnimationMixer;
  bones: Map<string, Bone>;
  bodyMats: MeshStandardMaterial[];
  bodySkinMesh: SkinnedMesh | null;
  fullBodyIndex: BufferAttribute | null;
  headOnlyIndex: BufferAttribute | null;
  outfitPart: { group: Group; meshes: SkinnedMesh[]; dispose: () => void };
  hairParts: {
    hair1: { group: Group; meshes: SkinnedMesh[]; dispose: () => void };
    hair2: { group: Group; meshes: SkinnedMesh[]; dispose: () => void };
    beard: { group: Group; meshes: SkinnedMesh[]; dispose: () => void };
  };
  accessories: SpyAccessorySet;
  hatMount: Group;
  sockets: Object3D[];
  currentAction: AnimationAction | null;
  activePoseId: string;
  dispose: () => void;
};

export const ossQuaterniusBuilder: CharacterBuilderEntry = {
  id: "oss-quaternius",
  shortName: "OSS · Quaternius",
  title: "Open Source: Quaternius Universal Base (CC0)",
  status: "ready",
  meta: {
    authorLabel: "Quaternius (Universal Base + UAL1)",
    category: "open-source",
    providerDetail: "CC0-1.0 GLBs (Quaternius Universal Rig) · custom Three.js loader",
    buildDurationSec: null,
    approach:
      "Stylized low-poly CC0 male & female rigs + modular CC0 hair GLBs + UAL1 spy animations + Blender 1962 accessories",
    riggingSummary:
      "65-bone Quaternius Universal Humanoid Skeleton + 5 Universal Animation Library clips (Idle, Briefing, Formal Walk, Pistol Aim, T-Pose) + 5 bone sockets",
    assetSummary: "2 base rigs (5.1 MB) + 5 modular hairs (582 KB) + 5 trimmed UAL1 anims (327 KB) + 300 KB accessories",
    license: "CC0 1.0 Public Domain",
    sourceUrl: "https://quaternius.com/packs/universalbasecharacters.html",
    notes: [
      "Clean, cohesive stylized game-ready topology (~14k tris visible) with separate Male and Female anatomies sharing one 65-bone Universal Humanoid rig.",
      "Modular CC0 hairstyles (Parted, Buzzed, Long, Buns, plus optional Beard) rebind straight onto the active character's skeleton.",
      "Drives real Quaternius Universal Animation Library clips including Formal Walk and Covert Pistol Stance so every hat, glass, watch, necklace, and scarf tracks live motion.",
      "Demonstrates how fast and production-ready a CC0 stylized base rig + custom 1962 wardrobe pipeline is for a tabletop game.",
    ],
  },
  catalog: {
    genders: {
      male: { label: "Male Base", description: "Quaternius Universal Stylized Male (65 bones)" },
      female: { label: "Female Base", description: "Quaternius Universal Stylized Female (65 bones)" },
    },
    hairstyles: {
      male: [
        { id: "hair-1", label: "Parted Wave" },
        { id: "hair-2", label: "Military Buzz" },
      ],
      female: [
        { id: "hair-1", label: "Long Swept" },
        { id: "hair-2", label: "Twin Updo Buns" },
      ],
    },
    hats: [
      { id: "hat-1", label: "Trilby Fedora" },
      { id: "hat-2", label: "Fur Ushanka" },
    ],
    jewelry: [
      { id: "jewelry-1", label: "Pearl Necklace" },
      { id: "jewelry-2", label: "Gold Spy Watch" },
    ],
    scarf: { label: "Cashmere Scarf" },
    poses: [
      { id: "idle", label: "Idle Stand" },
      { id: "briefing", label: "Briefing Talk" },
      { id: "walk", label: "Formal Walk" },
      { id: "pistol", label: "Pistol Stance" },
      { id: "tpose", label: "T-Pose Check" },
    ],
    extraControls: [
      {
        kind: "toggle",
        id: "glasses",
        label: "3D Horn-Rim Glasses",
        defaultValue: false,
      },
      {
        kind: "toggle",
        id: "clothed",
        label: "CC0 Field Outfit",
        defaultValue: true,
      },
      {
        kind: "toggle",
        id: "beard",
        label: "CC0 Modular Beard",
        defaultValue: false,
      },
      {
        kind: "choice",
        id: "suitTone",
        label: "Field Suit Tint",
        defaultValue: "charcoal",
        options: [
          { id: "charcoal", label: "Charcoal" },
          { id: "navy", label: "Allied Navy" },
          { id: "olive", label: "Olive Drab" },
          { id: "burgundy", label: "Velvet Red" },
        ],
      },
      {
        kind: "choice",
        id: "hairColor",
        label: "Hair Shade",
        defaultValue: "espresso",
        options: [
          { id: "espresso", label: "Espresso" },
          { id: "auburn", label: "Auburn" },
          { id: "blonde", label: "Blonde" },
          { id: "silver", label: "Silver" },
        ],
      },
    ],
  },
  async create({ initialState }) {
    const [
      maleGltf,
      femaleGltf,
      outfitMaleGltf,
      outfitFemaleGltf,
      animsGltf,
      partedGltf,
      buzzedGltf,
      longGltf,
      bunsGltf,
      beardGltf,
    ] = await Promise.all([
      loadCachedGlb(maleUrl),
      loadCachedGlb(femaleUrl),
      loadCachedGlb(outfitMaleUrl),
      loadCachedGlb(outfitFemaleUrl),
      loadCachedGlb(animsUrl),
      loadCachedGlb(hairPartedUrl),
      loadCachedGlb(hairBuzzedUrl),
      loadCachedGlb(hairLongUrl),
      loadCachedGlb(hairBunsUrl),
      loadCachedGlb(beardUrl),
    ]);

    const clipsByName = new Map<string, AnimationClip>();
    for (const clip of animsGltf.animations) {
      clipsByName.set(clip.name, clip);
    }

    const root = new Group();
    root.name = "OSS_Quaternius_Root";

    const buildGenderRig = async (gender: CharacterGender): Promise<GenderRig> => {
      const female = gender === "female";
      const source = female ? femaleGltf : maleGltf;
      const container = new Group();
      container.name = female ? "Quaternius_Female" : "Quaternius_Male";

      const charRoot = cloneSkeleton(source.scene);
      container.add(charRoot);

      const bodyMats: MeshStandardMaterial[] = [];
      const ownedMats: MeshStandardMaterial[] = [];
      let bodySkinMesh: SkinnedMesh | null = null;
      let fullBodyIndex: BufferAttribute | null = null;
      let headOnlyIndex: BufferAttribute | null = null;
      const clonedGeometries: { dispose: () => void }[] = [];

      charRoot.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.castShadow = true;
        node.receiveShadow = true;
        node.frustumCulled = false;
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        const copied = mats.map((m) => {
          const next = m.clone();
          if (next instanceof MeshStandardMaterial) {
            ownedMats.push(next);
            if (next.name.includes("Superhero")) bodyMats.push(next);
          }
          return next;
        });
        node.material = Array.isArray(node.material) ? copied : copied[0]!;

        // Build a head+neck index buffer so modular outfits never collide with the muscular base torso/legs.
        if (
          node instanceof SkinnedMesh &&
          !bodySkinMesh &&
          (node.name.includes("SuperHero") || node.name.includes("Superhero") || node.name.includes("Retopology"))
        ) {
          const geo = node.geometry.clone();
          clonedGeometries.push(geo);
          node.geometry = geo;
          const idx = geo.getIndex();
          const pos = geo.getAttribute("position");
          if (idx && pos) {
            fullBodyIndex = idx as BufferAttribute;
            const neckCutoffY = female ? 1.445 : 1.485;
            const maxHalfW = female ? 0.14 : 0.165;
            const kept: number[] = [];
            for (let i = 0; i < idx.count; i += 3) {
              const a = idx.getX(i);
              const b = idx.getX(i + 1);
              const c = idx.getX(i + 2);
              const avgY = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
              const maxAbsX = Math.max(Math.abs(pos.getX(a)), Math.abs(pos.getX(b)), Math.abs(pos.getX(c)));
              if (avgY >= neckCutoffY && maxAbsX <= maxHalfW) {
                kept.push(a, b, c);
              }
            }
            headOnlyIndex = new BufferAttribute(new Uint32Array(kept), 1);
            bodySkinMesh = node;
          }
        }
      });

      const { bonesByName } = collectSkeleton(charRoot);

      const outfitPart = bindModularSkinnedPart((female ? outfitFemaleGltf : outfitMaleGltf).scene, bonesByName, {
        namePrefix: `${gender}_Outfit`,
        roughness: 0.78,
      });
      for (const m of outfitPart.meshes) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (mat instanceof MeshStandardMaterial && !mat.name.includes("Regular_")) {
            mat.color.setHex(SUIT_TINTS.charcoal);
            bodyMats.push(mat);
          }
        }
      }

      const hair1 = bindModularSkinnedPart((female ? longGltf : partedGltf).scene, bonesByName, {
        namePrefix: `${gender}_Hair1`,
        color: HAIR_COLORS.espresso,
        roughness: 0.65,
      });
      const hair2 = bindModularSkinnedPart((female ? bunsGltf : buzzedGltf).scene, bonesByName, {
        namePrefix: `${gender}_Hair2`,
        color: HAIR_COLORS.espresso,
        roughness: 0.65,
      });
      const beard = bindModularSkinnedPart(beardGltf.scene, bonesByName, {
        namePrefix: `${gender}_Beard`,
        color: HAIR_COLORS.espresso,
        roughness: 0.72,
      });
      charRoot.add(outfitPart.group, hair1.group, hair2.group, beard.group);

      // Attach sculpted 1962 spy accessories at exact measured rest-pose coordinates.
      const accessories = await createSpyAccessorySet();
      const headBone = bonesByName.get("Head") ?? bonesByName.get("head") ?? (bonesByName.values().next().value as Bone);
      const neckBone = bonesByName.get("neck_01") ?? headBone;
      const lowerArmL = bonesByName.get("lowerarm_l") ?? neckBone;
      const handL = bonesByName.get("hand_l");

      const hatSocket = createBoneSocket(
        container,
        headBone,
        "socket_hat",
        [0, female ? 1.690 : 1.732, female ? -0.008 : -0.004],
        [0.07, 0, 0],
      );
      const glassesSocket = createBoneSocket(
        container,
        headBone,
        "socket_glasses",
        [0, female ? 1.656 : 1.698, female ? 0.088 : 0.094],
      );
      const scarfSocket = createBoneSocket(
        container,
        neckBone,
        "socket_scarf",
        [0, female ? 1.495 : 1.535, female ? -0.016 : -0.022],
      );
      const pearlsSocket = createBoneSocket(
        container,
        neckBone,
        "socket_jewelry_1",
        [0, female ? 1.490 : 1.525, female ? -0.014 : -0.020],
      );

      const wristPos = new Vector3(female ? 0.60 : 0.66, female ? 1.418 : 1.455, female ? -0.052 : -0.065);
      if (handL) {
        container.updateMatrixWorld(true);
        const a = new Vector3().setFromMatrixPosition(lowerArmL.matrixWorld);
        const b = new Vector3().setFromMatrixPosition(handL.matrixWorld);
        wristPos.copy(b).lerp(a, 0.14);
      }
      const watchSocket = createBoneSocket(
        container,
        lowerArmL,
        "socket_jewelry_2",
        [wristPos.x, wristPos.y, wristPos.z],
      );

      const hatMount = new Group();
      hatMount.add(accessories.fedora, accessories.ushanka);
      hatMount.scale.set(female ? 0.99 : 1.03, female ? 0.99 : 1.02, female ? 0.96 : 0.99);
      hatSocket.add(hatMount);

      accessories.glasses.scale.setScalar(female ? 1.06 : 1.08);
      glassesSocket.add(accessories.glasses);

      accessories.scarf.scale.set(female ? 0.92 : 1.04, female ? 0.94 : 1.0, female ? 0.96 : 1.04);
      scarfSocket.add(accessories.scarf);

      accessories.pearls.scale.setScalar(female ? 0.95 : 1.06);
      pearlsSocket.add(accessories.pearls);

      accessories.watch.scale.setScalar(female ? 0.88 : 1.02);
      watchSocket.add(accessories.watch);

      const mixer = new AnimationMixer(charRoot);
      const sockets: Object3D[] = [hatSocket, glassesSocket, scarfSocket, pearlsSocket, watchSocket];

      return {
        container,
        charRoot,
        mixer,
        bones: bonesByName,
        bodyMats,
        bodySkinMesh,
        fullBodyIndex,
        headOnlyIndex,
        outfitPart,
        hairParts: { hair1, hair2, beard },
        accessories,
        hatMount,
        sockets,
        currentAction: null,
        activePoseId: "",
        dispose() {
          mixer.stopAllAction();
          mixer.uncacheRoot(charRoot);
          outfitPart.dispose();
          hair1.dispose();
          hair2.dispose();
          beard.dispose();
          accessories.dispose();
          for (const g of clonedGeometries) g.dispose();
          for (const m of ownedMats) m.dispose();
        },
      };
    };

    const [maleRig, femaleRig] = await Promise.all([
      buildGenderRig("male"),
      buildGenderRig("female"),
    ]);

    root.add(maleRig.container, femaleRig.container);
    let activeGender: CharacterGender = initialState.gender;

    const playPoseOn = (rig: GenderRig, poseId: string) => {
      if (rig.activePoseId === poseId) return;
      rig.activePoseId = poseId;
      const clipName = POSE_CLIP_MAP[poseId] ?? "Idle_Loop";
      const clip = clipsByName.get(clipName) ?? animsGltf.animations[0];
      if (!clip) return;
      const next = rig.mixer.clipAction(clip);
      next.reset().play();
      if (rig.currentAction && rig.currentAction !== next) {
        rig.currentAction.crossFadeTo(next, 0.25, false);
      }
      rig.currentAction = next;
      rig.mixer.update(0);
    };

    const applyState = (state: WardrobeState) => {
      activeGender = state.gender;
      maleRig.container.visible = state.gender === "male";
      femaleRig.container.visible = state.gender === "female";

      const rig = state.gender === "female" ? femaleRig : maleRig;
      const hairShade = String(state.extras.hairColor ?? "espresso");
      const suitTone = String(state.extras.suitTone ?? "charcoal");
      const wearGlasses = Boolean(state.extras.glasses);
      const wearClothed = state.extras.clothed !== false;
      const wearBeard = Boolean(state.extras.beard);

      rig.outfitPart.group.visible = wearClothed;
      if (rig.bodySkinMesh && rig.fullBodyIndex && rig.headOnlyIndex) {
        rig.bodySkinMesh.geometry.setIndex(wearClothed ? rig.headOnlyIndex : rig.fullBodyIndex);
      }
      rig.hairParts.hair1.group.visible = state.hair === "hair-1";
      rig.hairParts.hair2.group.visible = state.hair === "hair-2";
      rig.hairParts.beard.group.visible = wearBeard;

      const hairColor = new Color(HAIR_COLORS[hairShade] ?? HAIR_COLORS.espresso);
      for (const part of [rig.hairParts.hair1, rig.hairParts.hair2, rig.hairParts.beard]) {
        for (const m of part.meshes) {
          if (m.material instanceof MeshStandardMaterial) {
            m.material.color.copy(hairColor);
          }
        }
      }

      const suitColor = new Color(SUIT_TINTS[suitTone] ?? SUIT_TINTS.charcoal);
      for (const mat of rig.bodyMats) {
        if (!mat.name.includes("Superhero")) {
          mat.color.copy(suitColor);
        }
      }

      rig.hatMount.position.y = state.hair !== "none" ? 0.012 : 0;
      rig.accessories.fedora.visible = state.hat === "hat-1";
      rig.accessories.ushanka.visible = state.hat === "hat-2";
      rig.accessories.pearls.visible = state.jewelry.includes("jewelry-1");
      rig.accessories.watch.visible = state.jewelry.includes("jewelry-2");
      rig.accessories.scarf.visible = state.scarf;
      rig.accessories.glasses.visible = wearGlasses;

      playPoseOn(rig, state.pose);
    };

    applyState(initialState);

    return {
      root,
      applyState,
      update(deltaSec) {
        const rig = activeGender === "female" ? femaleRig : maleRig;
        rig.mixer.update(deltaSec);
        return true;
      },
      getRigNodes() {
        const rig = activeGender === "female" ? femaleRig : maleRig;
        return [...rig.bones.values(), ...rig.sockets];
      },
      dispose() {
        maleRig.dispose();
        femaleRig.dispose();
      },
    };
  },
};
