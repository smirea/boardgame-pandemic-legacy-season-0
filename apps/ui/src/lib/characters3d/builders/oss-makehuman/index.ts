import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Bone,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  SkinnedMesh,
  Vector3,
  type Object3D,
} from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { CharacterBuilderEntry, WardrobeState } from "../../types.ts";
import {
  bindModularSkinnedPart,
  collectSkeleton,
  createBoneSocket,
  createSpyAccessorySet,
  loadCachedGlb,
} from "../oss-shared/accessories.ts";

import baseBodyUrl from "./assets/base_body_anim.glb?url";
import dressUrl from "./assets/clothing_dress.glb?url";
import jacketUrl from "./assets/clothing_jacket.glb?url";
import jeansUrl from "./assets/clothing_jeans.glb?url";
import shirtUrl from "./assets/clothing_shirt.glb?url";
import shoesUrl from "./assets/clothing_shoes.glb?url";
import trenchcoatUrl from "./assets/clothing_trenchcoat.glb?url";
import tshirtUrl from "./assets/clothing_tshirt.glb?url";
import hairBobUrl from "./assets/hair_bob02.glb?url";
import hairPonytailUrl from "./assets/hair_ponytail01.glb?url";
import hairShort02Url from "./assets/hair_short02.glb?url";
import hairShort04Url from "./assets/hair_short04.glb?url";

const HAIR_COLORS: Record<string, number> = {
  espresso: 0x2b1e16,
  auburn: 0x6b2f1d,
  blonde: 0xb6955a,
  silver: 0x9aa0a8,
};

const POSE_CLIP_MAP: Record<string, string> = {
  idle: "idle_breathe",
  look: "idle_look",
  fidget: "idle_fidget",
  walk: "walk",
  run: "run",
};

type PartHandle = {
  group: Group;
  meshes: SkinnedMesh[];
  dispose: () => void;
};

export const ossMakehumanBuilder: CharacterBuilderEntry = {
  id: "oss-makehuman",
  shortName: "OSS · MakeHuman",
  title: "Open Source: MakeHuman / MPFB2 (CC0)",
  status: "ready",
  meta: {
    authorLabel: "MakeHuman / MPFB2 + kblood CC0 Export",
    category: "open-source",
    providerDetail: "CC0-1.0 GLBs (MakeHuman/MPFB2) · custom Three.js loader",
    buildDurationSec: null,
    approach: "Realistic morph-target CC0 humanoid GLB + skinned modular garments & hair + Blender spy accessories",
    riggingSummary:
      "53-bone MakeHuman game_engine Skeleton with 92 shared morph targets (live Male/Female morphing) + 12 baked CC0 animations + 5 bone sockets",
    assetSummary: "10 CC0 GLBs (16 MB raw: body+anims, 5 garments, 4 hairs) + 300 KB sculpted 1962 spy accessories",
    license: "CC0 1.0 Public Domain (generated GLB assets)",
    sourceUrl: "https://github.com/kblood/CharacterCreator",
    notes: [
      "Single realistic anatomical rig seamlessly morphs between Male and Female via live morph targets across body, eyes, hair, and every garment.",
      "Trenchcoat, shirt, trousers, dress, shoes, and all 4 hairstyles are real CC0 MakeHuman SkinnedMeshes rebound to the live 53-bone skeleton.",
      "Hats, pearl necklace, gold wristwatch, cashmere scarf, and horn-rimmed glasses are sculpted 1962 companion props attached to head/neck/wrist bones.",
      "Demonstrates the realism ceiling and morph-target flexibility of MakeHuman/MPFB2, balanced against higher file weight (16 MB uncompressed).",
    ],
  },
  catalog: {
    genders: {
      male: { label: "Male (Morph)", description: "MakeHuman gender_male morph with tailored 1962 field trench" },
      female: { label: "Female (Morph)", description: "MakeHuman gender_female morph with 1962 dress & trench" },
    },
    hairstyles: {
      male: [
        { id: "hair-1", label: "Side-Part Short" },
        { id: "hair-2", label: "Swept Crop" },
      ],
      female: [
        { id: "hair-1", label: "1962 Pageboy Bob" },
        { id: "hair-2", label: "High Ponytail" },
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
      { id: "idle", label: "Idle Breathe" },
      { id: "look", label: "Surveillance Scan" },
      { id: "fidget", label: "Field Ready" },
      { id: "walk", label: "Walk Cycle" },
      { id: "run", label: "Evade Sprint" },
    ],
    extraControls: [
      {
        kind: "toggle",
        id: "glasses",
        label: "3D Horn-Rim Glasses",
        defaultValue: false,
      },
      {
        kind: "choice",
        id: "outfit",
        label: "1962 Outerwear",
        defaultValue: "jacket",
        options: [
          { id: "jacket", label: "Field Jacket" },
          { id: "trenchcoat", label: "Spy Trenchcoat" },
          { id: "casual", label: "Undercover Base" },
        ],
      },
      {
        kind: "choice",
        id: "build",
        label: "Body Morph",
        defaultValue: "standard",
        options: [
          { id: "standard", label: "Standard" },
          { id: "athletic", label: "Athletic" },
          { id: "veteran", label: "Veteran (Aged)" },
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
      bodyGltf,
      jacketGltf,
      trenchGltf,
      dressGltf,
      shirtGltf,
      tshirtGltf,
      jeansGltf,
      shoesGltf,
      hairM1Gltf,
      hairM2Gltf,
      hairF1Gltf,
      hairF2Gltf,
      accessories,
    ] = await Promise.all([
      loadCachedGlb(baseBodyUrl),
      loadCachedGlb(jacketUrl),
      loadCachedGlb(trenchcoatUrl),
      loadCachedGlb(dressUrl),
      loadCachedGlb(shirtUrl),
      loadCachedGlb(tshirtUrl),
      loadCachedGlb(jeansUrl),
      loadCachedGlb(shoesUrl),
      loadCachedGlb(hairShort02Url),
      loadCachedGlb(hairShort04Url),
      loadCachedGlb(hairBobUrl),
      loadCachedGlb(hairPonytailUrl),
      createSpyAccessorySet(),
    ]);

    const root = new Group();
    root.name = "OSS_MakeHuman_Root";

    const charRoot = cloneSkeleton(bodyGltf.scene);
    charRoot.name = "MakeHuman_Body";
    root.add(charRoot);

    const ownedBodyMats: MeshStandardMaterial[] = [];
    const morphMeshes: SkinnedMesh[] = [];
    charRoot.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      node.frustumCulled = false;
      if (node instanceof SkinnedMesh && node.morphTargetDictionary && node.morphTargetInfluences) {
        morphMeshes.push(node);
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const copied = mats.map((m) => {
        const next = m.clone();
        if (next instanceof MeshStandardMaterial) {
          ownedBodyMats.push(next);
        }
        return next;
      });
      node.material = Array.isArray(node.material) ? copied : copied[0]!;
    });

    const { bonesByName } = collectSkeleton(charRoot);

    // Bind all modular CC0 garments & hairstyles to the exact live 53-bone skeleton.
    const parts: Record<string, PartHandle> = {
      jacket: bindModularSkinnedPart(jacketGltf.scene, bonesByName, {
        namePrefix: "MH_Jacket",
        color: 0x2a2f38,
        roughness: 0.78,
      }),
      trenchcoat: bindModularSkinnedPart(trenchGltf.scene, bonesByName, {
        namePrefix: "MH_Trenchcoat",
        color: 0x3b352d,
        roughness: 0.84,
      }),
      dress: bindModularSkinnedPart(dressGltf.scene, bonesByName, {
        namePrefix: "MH_Dress",
        color: 0x263847,
        roughness: 0.78,
      }),
      shirt: bindModularSkinnedPart(shirtGltf.scene, bonesByName, {
        namePrefix: "MH_Shirt",
        color: 0xc9c2b2,
        roughness: 0.82,
      }),
      tshirt: bindModularSkinnedPart(tshirtGltf.scene, bonesByName, {
        namePrefix: "MH_Underknit",
        color: 0x20242c,
        roughness: 0.88,
      }),
      jeans: bindModularSkinnedPart(jeansGltf.scene, bonesByName, {
        namePrefix: "MH_Trousers",
        color: 0x272b33,
        roughness: 0.86,
      }),
      shoes: bindModularSkinnedPart(shoesGltf.scene, bonesByName, {
        namePrefix: "MH_Shoes",
        color: 0x1d1612,
        roughness: 0.42,
      }),
      hairM1: bindModularSkinnedPart(hairM1Gltf.scene, bonesByName, {
        namePrefix: "MH_Hair_M1",
        color: HAIR_COLORS.espresso,
        roughness: 0.68,
      }),
      hairM2: bindModularSkinnedPart(hairM2Gltf.scene, bonesByName, {
        namePrefix: "MH_Hair_M2",
        color: HAIR_COLORS.espresso,
        roughness: 0.68,
      }),
      hairF1: bindModularSkinnedPart(hairF1Gltf.scene, bonesByName, {
        namePrefix: "MH_Hair_F1",
        color: HAIR_COLORS.espresso,
        roughness: 0.66,
      }),
      hairF2: bindModularSkinnedPart(hairF2Gltf.scene, bonesByName, {
        namePrefix: "MH_Hair_F2",
        color: HAIR_COLORS.espresso,
        roughness: 0.66,
      }),
    };

    for (const part of Object.values(parts)) {
      charRoot.add(part.group);
      for (const m of part.meshes) {
        if (m.morphTargetDictionary && m.morphTargetInfluences) {
          morphMeshes.push(m);
        }
      }
    }

    // Create bone-locked attachment sockets in bind pose before starting AnimationMixer.
    const headBone = bonesByName.get("head") ?? (bonesByName.values().next().value as Bone);
    const neckBone = bonesByName.get("neck_01") ?? headBone;
    const chestBone = bonesByName.get("spine_03") ?? neckBone;
    const handLBone = bonesByName.get("hand_l") ?? bonesByName.get("lowerarm_l") ?? chestBone;

    const hatSocket = createBoneSocket(root, headBone, "socket_hat", [0, 1.572, 0.063], [0.06, 0, 0]);
    const glassesSocket = createBoneSocket(root, headBone, "socket_glasses", [0, 1.532, 0.149]);
    const scarfSocket = createBoneSocket(root, neckBone, "socket_scarf", [0, 1.402, 0.046]);
    const pearlsSocket = createBoneSocket(root, neckBone, "socket_jewelry_1", [0, 1.392, 0.047]);

    // Align watch cleanly around the left forearm/wrist bone axis.
    const lowerArmL = bonesByName.get("lowerarm_l");
    const wristPos = new Vector3(0.44, 1.03, 0.165);
    const wristRot: [number, number, number] = [0, 0, 0];
    if (lowerArmL && handLBone) {
      root.updateMatrixWorld(true);
      const a = new Vector3().setFromMatrixPosition(lowerArmL.matrixWorld);
      const b = new Vector3().setFromMatrixPosition(handLBone.matrixWorld);
      wristPos.copy(b).lerp(a, 0.14);
      const dir = b.clone().sub(a).normalize();
      wristRot[1] = Math.atan2(-dir.z, dir.x);
      wristRot[2] = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    }
    const watchSocket = createBoneSocket(
      root,
      lowerArmL ?? handLBone,
      "socket_jewelry_2",
      [wristPos.x, wristPos.y, wristPos.z],
      wristRot,
    );

    const hatBaseLocal = hatSocket.position.clone();
    const glassesBaseLocal = glassesSocket.position.clone();
    const scarfBaseLocal = scarfSocket.position.clone();
    const pearlsBaseLocal = pearlsSocket.position.clone();

    // Inner holders for clean gender-specific scale/offset tweaks in world-aligned bone space.
    const hatMount = new Group();
    hatMount.add(accessories.fedora, accessories.ushanka);
    hatSocket.add(hatMount);

    const glassesMount = new Group();
    glassesMount.add(accessories.glasses);
    glassesSocket.add(glassesMount);

    const scarfMount = new Group();
    scarfMount.add(accessories.scarf);
    scarfSocket.add(scarfMount);

    const pearlsMount = new Group();
    pearlsMount.add(accessories.pearls);
    pearlsSocket.add(pearlsMount);

    const watchMount = new Group();
    watchMount.add(accessories.watch);
    watchMount.scale.setScalar(0.86);
    watchSocket.add(watchMount);

    // Wire real AnimationMixer from the 12 baked CC0 clips inside base_body_anim.glb.
    const mixer = new AnimationMixer(charRoot);
    const clipsByName = new Map<string, AnimationClip>();
    for (const clip of bodyGltf.animations) {
      clipsByName.set(clip.name, clip);
    }
    let currentAction: AnimationAction | null = null;
    let activePoseId = "";

    const playPose = (poseId: string) => {
      if (poseId === activePoseId) return;
      activePoseId = poseId;
      const clipName = POSE_CLIP_MAP[poseId] ?? "idle_breathe";
      const clip = clipsByName.get(clipName) ?? bodyGltf.animations[0];
      if (!clip) return;
      const nextAction = mixer.clipAction(clip);
      nextAction.reset().play();
      if (currentAction && currentAction !== nextAction) {
        currentAction.crossFadeTo(nextAction, 0.28, false);
      }
      currentAction = nextAction;
      mixer.update(0);
    };

    const setMorphWeight = (targetName: string, weight: number) => {
      for (const mesh of morphMeshes) {
        const idx = mesh.morphTargetDictionary?.[targetName];
        if (idx !== undefined && mesh.morphTargetInfluences) {
          mesh.morphTargetInfluences[idx] = weight;
        }
      }
    };

    const applyState = (state: WardrobeState) => {
      const female = state.gender === "female";
      const outfit = String(state.extras.outfit ?? "trenchcoat");
      const build = String(state.extras.build ?? "standard");
      const hairShade = String(state.extras.hairColor ?? "espresso");
      const wearGlasses = Boolean(state.extras.glasses);

      // Apply live MakeHuman morph targets across body + all skinned garments & hair.
      setMorphWeight("gender_male", female ? 0 : 1);
      setMorphWeight("gender_female", female ? 1 : 0);
      setMorphWeight("muscle_max", build === "athletic" ? 0.72 : 0);
      setMorphWeight("age_old", build === "veteran" ? 0.65 : 0);

      // Garments: layer fitted dark underknit cleanly under open jacket so zero belly gap or shirt clipping appears.
      const useJacket = outfit === "jacket";
      const useTrench = outfit === "trenchcoat";
      parts.jacket.group.visible = useJacket;
      parts.trenchcoat.group.visible = useTrench;
      parts.tshirt.group.visible = useJacket;
      parts.dress.group.visible = female && !useTrench && !useJacket;
      parts.shirt.group.visible = !female && !useTrench && !useJacket;
      parts.jeans.group.visible = !female || useJacket;
      parts.shoes.group.visible = true;

      // Gender-specific modular CC0 hairstyles.
      parts.hairM1.group.visible = !female && state.hair === "hair-1";
      parts.hairM2.group.visible = !female && state.hair === "hair-2";
      parts.hairF1.group.visible = female && state.hair === "hair-1";
      parts.hairF2.group.visible = female && state.hair === "hair-2";

      const tint = new Color(HAIR_COLORS[hairShade] ?? HAIR_COLORS.espresso);
      for (const key of ["hairM1", "hairM2", "hairF1", "hairF2"] as const) {
        for (const m of parts[key].meshes) {
          const mat = m.material;
          if (mat instanceof MeshStandardMaterial) {
            mat.color.copy(tint);
          }
        }
      }

      // Morph-compensated accessory offsets (Male morph raises head ~+6.8cm, Female lowers ~-6.8cm).
      const dy = female ? -0.066 : 0.066;
      const dz = female ? -0.008 : 0.009;
      const hairLift = state.hair !== "none" ? 0.012 : 0;

      hatSocket.position.copy(hatBaseLocal);
      hatMount.position.set(0, dy + hairLift, dz);
      hatMount.scale.setScalar(female ? 0.94 : 1.0);

      glassesSocket.position.copy(glassesBaseLocal);
      glassesMount.position.set(0, dy, dz);
      glassesMount.scale.setScalar(female ? 0.94 : 0.99);

      const neckDy = female ? -0.052 : 0.054;
      scarfSocket.position.copy(scarfBaseLocal);
      scarfMount.position.set(0, neckDy, female ? -0.004 : 0.006);
      scarfMount.scale.set(female ? 0.90 : 1.02, female ? 0.92 : 1.0, female ? 0.92 : 1.04);

      pearlsSocket.position.copy(pearlsBaseLocal);
      pearlsMount.position.set(0, neckDy - 0.008, female ? -0.002 : 0.008);
      pearlsMount.scale.setScalar(female ? 0.92 : 1.04);

      accessories.fedora.visible = state.hat === "hat-1";
      accessories.ushanka.visible = state.hat === "hat-2";
      accessories.pearls.visible = state.jewelry.includes("jewelry-1");
      accessories.watch.visible = state.jewelry.includes("jewelry-2");
      accessories.scarf.visible = state.scarf;
      accessories.glasses.visible = wearGlasses;

      // Slight overall normalization so male stands ~1.78m and female ~1.67m cleanly on plinth.
      charRoot.scale.setScalar(1.03);

      playPose(state.pose);
    };

    const rigNodes: Object3D[] = [
      ...bonesByName.values(),
      hatSocket,
      glassesSocket,
      scarfSocket,
      pearlsSocket,
      watchSocket,
    ];

    applyState(initialState);

    return {
      root,
      applyState,
      update(deltaSec) {
        mixer.update(deltaSec);
        return true;
      },
      getRigNodes: () => rigNodes,
      dispose() {
        mixer.stopAllAction();
        mixer.uncacheRoot(charRoot);
        for (const p of Object.values(parts)) p.dispose();
        for (const m of ownedBodyMats) m.dispose();
        accessories.dispose();
      },
    };
  },
};
