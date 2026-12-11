import {
  Bone,
  Color,
  Euler,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SkinnedMesh,
  type Material,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type {
  BuilderCatalog,
  CharacterBuilderEntry,
  CharacterGender,
  WardrobeState,
} from "../../types.ts";
import femaleGlbUrl from "./assets/operative-female.glb?url";
import maleGlbUrl from "./assets/operative-male.glb?url";
import wardrobeGlbUrl from "./assets/wardrobe-shared.glb?url";
import { createRigPoseController, type HatTipExtra, type PoseId, type RigPoseController } from "./poses.ts";
import { createProceduralTextures, type ProceduralTextureSet } from "./textures.ts";

const COAT_SWATCHES = {
  charcoal: { coat: 0x292f38, trim: 0x1c2028, hat: 0x333842 },
  camel: { coat: 0x8f714c, trim: 0x6b5234, hat: 0x665038 },
  navy: { coat: 0x1f2d42, trim: 0x141f30, hat: 0x26354d },
  burgundy: { coat: 0x4f1e26, trim: 0x38131a, hat: 0x451b23 },
} as const;

const HAIR_SWATCHES = {
  espresso: 0x2b1d14,
  chestnut: 0x5c341d,
  blonde: 0xb39059,
  silver: 0x8b8e94,
} as const;

const SKIN_SWATCHES = {
  fair: { male: 0xdfb193, female: 0xe6b99d, maleLip: 0xa6695c, femaleLip: 0xad383e },
  warm: { male: 0xd19c7b, female: 0xd9a585, maleLip: 0x995e52, femaleLip: 0xa33238 },
  olive: { male: 0xb88462, female: 0xc28f6c, maleLip: 0x8a5146, femaleLip: 0x962c34 },
  deep: { male: 0x6e4633, female: 0x784e39, maleLip: 0x593129, femaleLip: 0x85252d },
} as const;

type CoatSwatchId = keyof typeof COAT_SWATCHES;
type HairSwatchId = keyof typeof HAIR_SWATCHES;
type SkinSwatchId = keyof typeof SKIN_SWATCHES;

const CATALOG: BuilderCatalog = {
  genders: {
    male: {
      label: "Male Operative",
      description: "1.78m tailored 1962 double-breasted trench coat, silk tie, pressed trousers & leather oxfords",
    },
    female: {
      label: "Female Operative",
      description: "1.68m belted 1962 Dior A-line coat, silk blouse, pencil skirt & mid-century kitten-heel pumps",
    },
  },
  hairstyles: {
    male: [
      { id: "hair-1", label: "Side-Part Pompadour", description: "1962 executive swept side-part with hat-fitted tuck" },
      { id: "hair-2", label: "Langley Crew Cut", description: "Close-cropped flat-top intelligence officer cut" },
    ],
    female: [
      { id: "hair-1", label: "Hitchcock Chignon", description: "Sculpted low twisted chignon bun with brass hairpin" },
      { id: "hair-2", label: "1962 Flipped Bob", description: "Chin-length upturned bouffant bob with swept bangs" },
    ],
  },
  hats: [
    { id: "hat-1", label: "Trilby Fedora", description: "Pinched teardrop felt crown, snapped front brim & crimson ribbon" },
    { id: "hat-2", label: "Moscow Ushanka", description: "Plush fur winter cap with ear flaps & brass-enamel star" },
  ],
  jewelry: [
    { id: "jewelry-1", label: "Gold Lapel Pin & Chain", description: "1962 compass medallion brooch & draped fob chain" },
    { id: "jewelry-2", label: "Gold Chronograph Watch", description: "Mid-century Swiss gold dress watch on left wrist" },
  ],
  scarf: {
    label: "Cashmere Scarf",
    description: "Skinned draped crimson cashmere scarf with fringed swaying tails",
  },
  poses: [
    { id: "idle", label: "Field Ready" },
    { id: "hat-tip", label: "Hat Tip / Salute" },
    { id: "watch-check", label: "Check Watch" },
    { id: "walk", label: "Berlin Stride" },
    { id: "t-pose", label: "Bind / T-Pose" },
  ],
  extraControls: [
    {
      kind: "choice",
      id: "eyewear",
      label: "1962 Eyewear",
      defaultValue: "none",
      options: [
        { id: "none", label: "None" },
        { id: "horn-rim", label: "Horn-Rim" },
        { id: "shades", label: "Noir Shades" },
        { id: "cat-eye", label: "Cat-Eye" },
      ],
    },
    {
      kind: "choice",
      id: "coatColor",
      label: "Coat Fabric",
      defaultValue: "charcoal",
      options: [
        { id: "charcoal", label: "Charcoal" },
        { id: "camel", label: "Camel" },
        { id: "navy", label: "Navy" },
        { id: "burgundy", label: "Burgundy" },
      ],
    },
    {
      kind: "choice",
      id: "hairColor",
      label: "Hair Shade",
      defaultValue: "espresso",
      options: [
        { id: "espresso", label: "Espresso" },
        { id: "chestnut", label: "Chestnut" },
        { id: "blonde", label: "Blonde" },
        { id: "silver", label: "Silver" },
      ],
    },
    {
      kind: "choice",
      id: "skinTone",
      label: "Complexion",
      defaultValue: "warm",
      options: [
        { id: "fair", label: "Porcelain" },
        { id: "warm", label: "Warm Ivory" },
        { id: "olive", label: "Olive" },
        { id: "deep", label: "Rich Umber" },
      ],
    },
  ],
};

type OperativeRigBundle = {
  gender: CharacterGender;
  scene: Group;
  poseController: RigPoseController;
  rigNodes: Object3D[];
  sockets: {
    hair: Object3D | null;
    hat: Object3D | null;
    scarf: Object3D | null;
    jewelry1: Object3D | null;
    jewelry2: Object3D | null;
    eyewear: Object3D | null;
  };
  hatSocketBaseQuat: Quaternion;
  scarfMesh: Object3D | null;
  hairs: {
    hair1: Object3D | null;
    hair1Hatfit: Object3D | null;
    hair2: Object3D | null;
    hair2Hatfit: Object3D | null;
  };
  materials: Map<string, MeshStandardMaterial[]>;
};

type SharedWardrobeBundle = {
  scene: Group;
  hat1: Object3D | null;
  hat2: Object3D | null;
  jewelry1: Object3D | null;
  jewelry2: Object3D | null;
  eyewearHornRim: Object3D | null;
  eyewearShades: Object3D | null;
  eyewearCatEye: Object3D | null;
  materials: Map<string, MeshStandardMaterial[]>;
};

function findNode(root: Object3D, exactName: string): Object3D | null {
  let found: Object3D | null = null;
  root.traverse((obj) => {
    if (!found && obj.name === exactName) found = obj;
  });
  return found;
}

function collectAndEnhanceMaterials(
  root: Object3D,
  textures: ProceduralTextureSet,
): Map<string, MeshStandardMaterial[]> {
  const byName = new Map<string, MeshStandardMaterial[]>();
  const seen = new Set<Material>();

  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    if (obj instanceof SkinnedMesh) {
      obj.frustumCulled = false;
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    let isClearGlass = false;

    for (const mat of mats) {
      if (!(mat instanceof MeshStandardMaterial)) continue;
      if (mat.name === "LensClear") isClearGlass = true;
      if (seen.has(mat)) continue;
      seen.add(mat);

      const list = byName.get(mat.name) ?? [];
      list.push(mat);
      byName.set(mat.name, list);

      switch (mat.name) {
        case "CoatFabric":
        case "CoatTrim":
        case "TrousersFabric":
          mat.map = textures.coatWeaveMap;
          mat.bumpMap = textures.coatWeaveBump;
          mat.bumpScale = 0.0032;
          mat.roughness = 0.82;
          break;
        case "ScarfWool":
          mat.map = textures.scarfWeaveMap;
          mat.bumpMap = textures.scarfWeaveBump;
          mat.bumpScale = 0.0045;
          mat.roughness = 0.88;
          break;
        case "Hair":
          mat.bumpMap = textures.hairStrandBump;
          mat.bumpScale = 0.0028;
          mat.roughness = 0.44;
          break;
        case "UshankaFur":
          mat.bumpMap = textures.furBump;
          mat.bumpScale = 0.0095;
          mat.roughness = 0.94;
          break;
        case "FedoraFelt":
          mat.bumpMap = textures.feltBump;
          mat.bumpScale = 0.0030;
          mat.roughness = 0.86;
          break;
        case "Leather":
        case "BeltLeather":
        case "WatchStrap":
          mat.bumpMap = textures.leatherBump;
          mat.bumpScale = 0.0020;
          mat.roughness = mat.name === "Leather" ? 0.30 : 0.42;
          break;
        case "EyeIris":
          mat.map = textures.irisMap;
          mat.roughness = 0.12;
          break;
        case "WatchDial":
          mat.map = textures.watchDialMap;
          mat.roughness = 0.18;
          break;
        case "LensClear":
          mat.transparent = true;
          mat.opacity = 0.22;
          mat.roughness = 0.06;
          mat.metalness = 0.12;
          mat.depthWrite = false;
          break;
        case "LensDark":
          mat.transparent = false;
          mat.opacity = 1.0;
          mat.roughness = 0.06;
          mat.metalness = 0.28;
          break;
        default:
          break;
      }
      mat.needsUpdate = true;
    }

    obj.castShadow = !isClearGlass;
    obj.receiveShadow = true;
  });

  return byName;
}

function prepareOperativeBundle(
  gender: CharacterGender,
  scene: Group,
  textures: ProceduralTextureSet,
): OperativeRigBundle {
  scene.name = `OperativeRig_${gender}`;
  const materials = collectAndEnhanceMaterials(scene, textures);

  const sockets = {
    hair: findNode(scene, "socket_hair"),
    hat: findNode(scene, "socket_hat"),
    scarf: findNode(scene, "socket_scarf"),
    jewelry1: findNode(scene, "socket_jewelry_1"),
    jewelry2: findNode(scene, "socket_jewelry_2"),
    eyewear: findNode(scene, "socket_eyewear"),
  };

  for (const sock of Object.values(sockets)) {
    if (sock) sock.userData.socket = true;
  }

  const rigNodes: Object3D[] = [];
  scene.traverse((obj) => {
    if (obj instanceof Bone || obj.userData.socket === true) {
      rigNodes.push(obj);
    }
  });

  const poseController = createRigPoseController(scene);
  const hatSocketBaseQuat = sockets.hat ? sockets.hat.quaternion.clone() : new Quaternion();

  return {
    gender,
    scene,
    poseController,
    rigNodes,
    sockets,
    hatSocketBaseQuat,
    scarfMesh: findNode(scene, "Scarf"),
    hairs: {
      hair1: findNode(scene, "hair_1"),
      hair1Hatfit: findNode(scene, "hair_1_hatfit"),
      hair2: findNode(scene, "hair_2"),
      hair2Hatfit: findNode(scene, "hair_2_hatfit"),
    },
    materials,
  };
}

function prepareWardrobeBundle(scene: Group, textures: ProceduralTextureSet): SharedWardrobeBundle {
  scene.name = "SharedWardrobe1962";
  const materials = collectAndEnhanceMaterials(scene, textures);
  return {
    scene,
    hat1: findNode(scene, "hat_1"),
    hat2: findNode(scene, "hat_2"),
    jewelry1: findNode(scene, "jewelry_1"),
    jewelry2: findNode(scene, "jewelry_2"),
    eyewearHornRim: findNode(scene, "eyewear_hornrim"),
    eyewearShades: findNode(scene, "eyewear_shades"),
    eyewearCatEye: findNode(scene, "eyewear_cateye"),
    materials,
  };
}

function mountInSocket(item: Object3D | null, socket: Object3D | null) {
  if (!item || !socket) return;
  if (item.parent !== socket) {
    socket.add(item);
  }
  item.position.set(0, 0, 0);
  item.rotation.set(0, 0, 0);
  item.scale.set(1, 1, 1);
}

function disposeObjectTree(root: Object3D) {
  const geometries = new Set<Mesh["geometry"]>();
  const materials = new Set<Material>();

  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    if (obj.geometry) geometries.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat) materials.add(mat);
    }
  });

  for (const geo of geometries) geo.dispose();
  for (const mat of materials) mat.dispose();
}

function tintMaterialGroup(
  map: Map<string, MeshStandardMaterial[]>,
  name: string,
  hexColor: number,
) {
  const mats = map.get(name);
  if (!mats) return;
  for (const mat of mats) {
    mat.color.setHex(hexColor);
  }
}

function resolvePoseId(raw: string): PoseId {
  if (raw === "idle" || raw === "hat-tip" || raw === "watch-check" || raw === "walk" || raw === "t-pose") {
    return raw;
  }
  return "idle";
}

export const neonXhighBuilder: CharacterBuilderEntry = {
  id: "neon-xhigh",
  shortName: "Neon 4 XHigh",
  title: "Gemini 4 Neon (xhigh)",
  status: "ready",
  meta: {
    authorLabel: "Gemini 4 Neon",
    category: "ai-delegate",
    providerDetail: "antigravity · gemini-4-neon · thought_level: xhigh",
    buildDurationSec: 1522,
    approach: "Parametric Blender 5.3.1 sculpted & skinned GLBs + procedural Canvas PBR maps + character-space skeletal poses",
    riggingSummary: "28-bone humanoid + coat/scarf secondary skeleton (`THREE.SkinnedMesh`) with 6 bone-parented sockets (`socket_hair`, `socket_hat`, `socket_scarf`, `socket_jewelry_1`, `socket_jewelry_2`, `socket_eyewear`) & dual hat-fitted hair swaps",
    assetSummary: "3 GLBs (~2.4 MB total: male 986 KB, female 1,109 KB, shared modular wardrobe 325 KB) + 10 runtime Canvas PBR textures",
    notes: [
      "Both 1.78m male and 1.68m female operatives are analytically weighted to a 28-bone rig with zero bone-heat artifacts.",
      "Every hairstyle ships with a dedicated hat-fitted crown mesh that swaps automatically under Fedora or Ushanka headwear to guarantee zero hair-through-hat clipping.",
      "Shared hats, Gold Lapel Compass Pin & Chain, Gold Chronograph Watch, and 3 periods of 1962 eyewear mount into calibrated bone sockets across both rigs.",
      "5 smoothly blended character-space poses including dynamic hat-tip tilt, wrist-aligned watch check, and coat/scarf secondary sway during the Berlin Stride walk cycle.",
    ],
  },
  catalog: CATALOG,
  async create({ initialState }) {
    const loader = new GLTFLoader();
    const textures = createProceduralTextures();

    const [maleGltf, femaleGltf, wardrobeGltf] = await Promise.all([
      loader.loadAsync(maleGlbUrl),
      loader.loadAsync(femaleGlbUrl),
      loader.loadAsync(wardrobeGlbUrl),
    ]);

    const maleRig = prepareOperativeBundle("male", maleGltf.scene, textures);
    const femaleRig = prepareOperativeBundle("female", femaleGltf.scene, textures);
    const wardrobe = prepareWardrobeBundle(wardrobeGltf.scene, textures);

    const root = new Group();
    root.name = "NeonXHighCharacterRoot";

    let activeRig: OperativeRigBundle = maleRig;
    let activePose: PoseId = resolvePoseId(initialState.pose);
    let activeHat = initialState.hat;
    let lastElapsedSec = 0;
    let lastUpdateWallMs = 0;

    const hatExtraEuler = new Euler(0, 0, 0, "YXZ");
    const hatExtraQuat = new Quaternion();

    function applyHatSocketOrientation(rig: OperativeRigBundle, hatId: WardrobeState["hat"], tip: HatTipExtra) {
      if (!rig.sockets.hat) return;
      // Give the 1962 Trilby Fedora a classic subtle espionage forward-side jaunt; keep Ushanka square.
      const basePitch = hatId === "hat-1" ? 0.035 : 0.0;
      const baseRoll = hatId === "hat-1" ? -0.048 : 0.0;
      hatExtraEuler.set(basePitch + tip.pitch, 0, baseRoll + tip.roll, "YXZ");
      hatExtraQuat.setFromEuler(hatExtraEuler);
      rig.sockets.hat.quaternion.copy(rig.hatSocketBaseQuat).multiply(hatExtraQuat);
    }

    function applyExtrasMaterials(state: WardrobeState) {
      const coatKey = (String(state.extras.coatColor ?? "charcoal") in COAT_SWATCHES
        ? state.extras.coatColor
        : "charcoal") as CoatSwatchId;
      const hairKey = (String(state.extras.hairColor ?? "espresso") in HAIR_SWATCHES
        ? state.extras.hairColor
        : "espresso") as HairSwatchId;
      const skinKey = (String(state.extras.skinTone ?? "warm") in SKIN_SWATCHES
        ? state.extras.skinTone
        : "warm") as SkinSwatchId;

      const coatSwatch = COAT_SWATCHES[coatKey];
      const hairHex = HAIR_SWATCHES[hairKey];
      const skinSwatch = SKIN_SWATCHES[skinKey];

      for (const rig of [maleRig, femaleRig]) {
        const isFemale = rig.gender === "female";
        tintMaterialGroup(rig.materials, "CoatFabric", coatSwatch.coat);
        tintMaterialGroup(rig.materials, "CoatTrim", coatSwatch.trim);
        tintMaterialGroup(rig.materials, "Hair", hairHex);
        tintMaterialGroup(rig.materials, "Skin", isFemale ? skinSwatch.female : skinSwatch.male);
        tintMaterialGroup(rig.materials, "Lips", isFemale ? skinSwatch.femaleLip : skinSwatch.maleLip);
      }

      // Harmonize Fedora felt with active coat fabric palette
      const hatTint = new Color(coatSwatch.hat);
      for (const mat of wardrobe.materials.get("FedoraFelt") ?? []) {
        mat.color.copy(hatTint);
      }
    }

    function applyState(state: WardrobeState) {
      const nextRig = state.gender === "female" ? femaleRig : maleRig;
      const genderChanged = nextRig !== activeRig || activeRig.scene.parent !== root;
      const nextPose = resolvePoseId(state.pose);
      const poseChanged = nextPose !== activePose;

      if (genderChanged) {
        if (maleRig.scene.parent === root) root.remove(maleRig.scene);
        if (femaleRig.scene.parent === root) root.remove(femaleRig.scene);
        root.add(nextRig.scene);
        activeRig = nextRig;
      }

      // Mount shared modular accessories into active rig's calibrated sockets
      mountInSocket(wardrobe.hat1, activeRig.sockets.hat);
      mountInSocket(wardrobe.hat2, activeRig.sockets.hat);
      mountInSocket(wardrobe.jewelry1, activeRig.sockets.jewelry1);
      mountInSocket(wardrobe.jewelry2, activeRig.sockets.jewelry2);
      mountInSocket(wardrobe.eyewearHornRim, activeRig.sockets.eyewear);
      mountInSocket(wardrobe.eyewearShades, activeRig.sockets.eyewear);
      mountInSocket(wardrobe.eyewearCatEye, activeRig.sockets.eyewear);

      // Hair visibility with automatic hat-fitted crown swap when any hat is worn
      const wearingHat = state.hat !== "none";
      if (activeRig.hairs.hair1) activeRig.hairs.hair1.visible = state.hair === "hair-1" && !wearingHat;
      if (activeRig.hairs.hair1Hatfit) activeRig.hairs.hair1Hatfit.visible = state.hair === "hair-1" && wearingHat;
      if (activeRig.hairs.hair2) activeRig.hairs.hair2.visible = state.hair === "hair-2" && !wearingHat;
      if (activeRig.hairs.hair2Hatfit) activeRig.hairs.hair2Hatfit.visible = state.hair === "hair-2" && wearingHat;

      // Hats, Jewelry, Scarf, and 1962 Eyewear
      if (wardrobe.hat1) wardrobe.hat1.visible = state.hat === "hat-1";
      if (wardrobe.hat2) wardrobe.hat2.visible = state.hat === "hat-2";
      if (wardrobe.jewelry1) wardrobe.jewelry1.visible = state.jewelry.includes("jewelry-1");
      if (wardrobe.jewelry2) wardrobe.jewelry2.visible = state.jewelry.includes("jewelry-2");
      if (activeRig.scarfMesh) activeRig.scarfMesh.visible = state.scarf;

      const eyeChoice = String(state.extras.eyewear ?? "none");
      if (wardrobe.eyewearHornRim) wardrobe.eyewearHornRim.visible = eyeChoice === "horn-rim";
      if (wardrobe.eyewearShades) wardrobe.eyewearShades.visible = eyeChoice === "shades";
      if (wardrobe.eyewearCatEye) wardrobe.eyewearCatEye.visible = eyeChoice === "cat-eye";

      applyExtrasMaterials(state);

      activePose = nextPose;
      activeHat = state.hat;

      // Snap immediately on gender swap or when paused so static studio inspection reflects pose right away
      const isPaused = performance.now() - lastUpdateWallMs > 160;
      if (genderChanged || (poseChanged && isPaused)) {
        const tip = activeRig.poseController.applyInstant(
          activePose,
          lastElapsedSec,
          activeRig.gender === "female",
        );
        applyHatSocketOrientation(activeRig, activeHat, tip);
      } else {
        applyHatSocketOrientation(activeRig, activeHat, { pitch: 0, roll: 0 });
      }
    }

    applyState(initialState);

    return {
      root,
      applyState,
      update(deltaSec, elapsedSec, state) {
        lastElapsedSec = elapsedSec;
        lastUpdateWallMs = performance.now();
        const pose = resolvePoseId(state.pose);
        const tip = activeRig.poseController.step(
          deltaSec,
          elapsedSec,
          pose,
          activeRig.gender === "female",
        );
        applyHatSocketOrientation(activeRig, state.hat, tip);
        return true;
      },
      getRigNodes: () => activeRig.rigNodes,
      dispose() {
        disposeObjectTree(maleRig.scene);
        disposeObjectTree(femaleRig.scene);
        disposeObjectTree(wardrobe.scene);
        textures.dispose();
      },
    };
  },
};
