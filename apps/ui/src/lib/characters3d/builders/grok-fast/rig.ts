import { Bone, Group, Matrix4, Mesh, Skeleton, SkinnedMesh, Vector3, type Material, type Object3D } from "three";
import type { CharacterGender, WardrobeState } from "../../types.ts";
import {
  beltSurface,
  buttonSurfaces,
  coatSurface,
  collarSurface,
  earSurface,
  handSurface,
  lapelSurface,
  legSurface,
  nailSurfaces,
  neckSurface,
  pocketFlaps,
  shirtPanel,
  shoeSurface,
  skirtSurface,
  sleeveSurface,
  tieSurface,
} from "./body.ts";
import { Surf, mergeSurfs, transformed } from "./geom.ts";
import type { MatLib } from "./materials.ts";
import { figureMetrics, type FigureMetrics, type V3 } from "./metrics.ts";
import { buildHeadGrid, hairSurface, headSurface, type HairKind } from "./sculpt.ts";
import {
  browSurface,
  eyeSurfaces,
  fedoraSurface,
  mustacheSurface,
  pinSurface,
  scarfSurface,
  shadesSurface,
  spectaclesSurface,
  ushankaSurface,
  watchSurface,
} from "./wardrobe.ts";

export type ArmRig = {
  side: 1 | -1;
  clavicle: Bone;
  shoulder: Bone;
  elbow: Bone;
  wrist: Bone;
  upperLength: number;
  lowerLength: number;
  upperRest: Vector3;
  lowerRest: Vector3;
};

export type Figure = {
  gender: CharacterGender;
  root: Group;
  metrics: FigureMetrics;
  bones: Bone[];
  sockets: Object3D[];
  skeleton: Skeleton;
  spine: Bone;
  chest: Bone;
  neck: Bone;
  head: Bone;
  scarfTail: Bone;
  thighL: Bone;
  thighR: Bone;
  kneeL: Bone;
  kneeR: Bone;
  footL: Bone;
  footR: Bone;
  arms: readonly [ArmRig, ArmRig];
  hatSocket: Object3D;
  hairPivot: Object3D;
  hair1: Object3D;
  hair2: Object3D;
  hat1: Object3D;
  hat2: Object3D;
  scarf: Object3D;
  watch: Object3D;
  pin: Object3D;
  spectacles: Object3D;
  shades: Object3D;
  mustache: Object3D | null;
  dress: (state: WardrobeState) => void;
  dispose: () => void;
};

type Joint = { bone: number; p: V3 };

function smoother(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Bind-pose chain skinning. The last 38% of each segment blends into the next joint. */
function skinChain(surf: Surf, chain: readonly Joint[]) {
  const pos = surf.positions;
  for (let v = 0; v < surf.vertexCount; v++) {
    const x = pos[v * 3]!;
    const y = pos[v * 3 + 1]!;
    const z = pos[v * 3 + 2]!;
    let best = Infinity;
    let seg = 0;
    let along = 0;
    for (let i = 0; i < chain.length - 1; i++) {
      const a = chain[i]!.p;
      const b = chain[i + 1]!.p;
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abz = b.z - a.z;
      const apx = x - a.x;
      const apy = y - a.y;
      const apz = z - a.z;
      const ab2 = abx * abx + aby * aby + abz * abz;
      let t = ab2 < 1e-8 ? 0 : (apx * abx + apy * aby + apz * abz) / ab2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const dx = apx - abx * t;
      const dy = apy - aby * t;
      const dz = apz - abz * t;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < best) {
        best = d2;
        seg = i;
        along = t;
      }
    }
    const u = smoother(0.62, 1, along);
    surf.setInfluences(v, [
      { bone: chain[seg]!.bone, w: 1 - u },
      { bone: chain[seg + 1]!.bone, w: u },
    ]);
  }
}

function extraString(state: WardrobeState, id: string, fallback: string): string {
  const value = state.extras[id];
  return typeof value === "string" ? value : fallback;
}

function extraFlag(state: WardrobeState, id: string): boolean {
  return state.extras[id] === true;
}

export function buildFigure(gender: CharacterGender, mats: MatLib): Figure {
  const metrics = figureMetrics(gender);
  const joints = metrics.joints;
  const root = new Group();
  root.name = gender === "female" ? "Field operative — day suit" : "Field operative — overcoat";
  const bones: Bone[] = [];
  const sockets: Object3D[] = [];

  const addBone = (parent: Object3D, name: string, world: V3, origin: V3): Bone => {
    const bone = new Bone();
    bone.name = name;
    bone.position.set(world.x - origin.x, world.y - origin.y, world.z - origin.z);
    parent.add(bone);
    bones.push(bone);
    return bone;
  };
  const addSocket = (parent: Object3D, name: string, world: V3, origin: V3): Group => {
    const socket = new Group();
    socket.name = name;
    socket.userData.socket = true;
    socket.position.set(world.x - origin.x, world.y - origin.y, world.z - origin.z);
    parent.add(socket);
    sockets.push(socket);
    return socket;
  };
  const origin: V3 = { x: 0, y: 0, z: 0 };
  const pelvis = addBone(root, "pelvis", joints.hips, origin);
  const spine = addBone(pelvis, "spine", joints.spine, joints.hips);
  const chest = addBone(spine, "chest", joints.chest, joints.spine);
  const neck = addBone(chest, "neck", joints.neck, joints.chest);
  const head = addBone(neck, "head", joints.head, joints.neck);
  head.rotation.order = "YXZ";

  const hairPivot = addSocket(head, "socket_hair", metrics.headCenter, joints.head);
  const hatSocket = addSocket(head, "socket_hat", metrics.sockets.hat, joints.head);
  const glassesSocket = addSocket(head, "socket_glasses", metrics.sockets.glasses, joints.head);
  addSocket(neck, "socket_scarf", metrics.sockets.scarf, joints.neck);
  const pinSocket = addSocket(chest, "socket_jewelry_2", metrics.sockets.jewelry2, joints.chest);

  const scarfTailWorld: V3 = {
    x: joints.neck.x + 0.02,
    y: joints.neck.y - 0.03,
    z: joints.neck.z + 0.07,
  };
  const scarfTail = addBone(neck, "scarf_tail", scarfTailWorld, joints.neck);

  const clavicleL = addBone(chest, "clavicle.L", {
    x: joints.shoulderL.x * 0.38,
    y: joints.shoulderL.y - 0.012,
    z: joints.shoulderL.z,
  }, joints.chest);
  const shoulderL = addBone(clavicleL, "upper_arm.L", joints.shoulderL, {
    x: joints.shoulderL.x * 0.38,
    y: joints.shoulderL.y - 0.012,
    z: joints.shoulderL.z,
  });
  const elbowL = addBone(shoulderL, "forearm.L", joints.elbowL, joints.shoulderL);
  const wristL = addBone(elbowL, "hand.L", joints.wristL, joints.elbowL);
  const watchSocket = addSocket(wristL, "socket_jewelry_1", metrics.sockets.jewelry1, joints.wristL);

  const clavicleR = addBone(chest, "clavicle.R", {
    x: joints.shoulderR.x * 0.38,
    y: joints.shoulderR.y - 0.012,
    z: joints.shoulderR.z,
  }, joints.chest);
  const shoulderR = addBone(clavicleR, "upper_arm.R", joints.shoulderR, {
    x: joints.shoulderR.x * 0.38,
    y: joints.shoulderR.y - 0.012,
    z: joints.shoulderR.z,
  });
  const elbowR = addBone(shoulderR, "forearm.R", joints.elbowR, joints.shoulderR);
  const wristR = addBone(elbowR, "hand.R", joints.wristR, joints.elbowR);

  const thighL = addBone(pelvis, "thigh.L", joints.hipL, joints.hips);
  const kneeL = addBone(thighL, "shin.L", joints.kneeL, joints.hipL);
  const footL = addBone(kneeL, "foot.L", joints.ankleL, joints.kneeL);
  const thighR = addBone(pelvis, "thigh.R", joints.hipR, joints.hips);
  const kneeR = addBone(thighR, "shin.R", joints.kneeR, joints.hipR);
  const footR = addBone(kneeR, "foot.R", joints.ankleR, joints.kneeR);

  const index = new Map(bones.map((bone, i) => [bone, i]));
  const id = (bone: Bone) => index.get(bone)!;
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);

  const wearSkin = (name: string, surf: Surf, material: Material, chain: readonly Joint[]) => {
    skinChain(surf, chain);
    const mesh = new SkinnedMesh(surf.toGeometry(true), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton);
    return mesh;
  };
  const wear = (parent: Object3D, name: string, surf: Surf, material: Material) => {
    parent.updateWorldMatrix(true, false);
    const geo = transformed(surf, new Matrix4().copy(parent.matrixWorld).invert()).toGeometry(false);
    const mesh = new Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const group = (parent: Object3D, name: string) => {
    const node = new Group();
    node.name = name;
    parent.add(node);
    return node;
  };

  const grid = buildHeadGrid(metrics);
  wear(head, "Head", headSurface(grid), mats.skin);
  wear(head, "Neck", neckSurface(metrics), mats.skin);
  wear(head, "Ear.L", earSurface(metrics, 1), mats.skin);
  wear(head, "Ear.R", earSurface(metrics, -1), mats.skin);
  for (const side of [1, -1] as const) {
    const tag = side > 0 ? "L" : "R";
    const eye = eyeSurfaces(metrics, side);
    wear(head, `Sclera.${tag}`, eye.sclera, mats.sclera);
    wear(head, `Iris.${tag}`, eye.iris, mats.iris);
    wear(head, `Pupil.${tag}`, eye.pupil, mats.pupil);
    wear(head, `Catch.${tag}`, eye.glint, mats.catch);
    wear(head, `Lid.${tag}`, eye.lid, mats.skin);
    wear(head, `Lash.${tag}`, eye.lash, mats.lash);
    wear(head, `Brow.${tag}`, browSurface(metrics, side), mats.hair);
  }
  const mustache = metrics.female ? null : wear(head, "Mustache", mustacheSurface(metrics), mats.hair);

  const hairKind = (slot: "hair-1" | "hair-2"): HairKind => {
    if (metrics.female) return slot === "hair-1" ? "bouffant" : "flip";
    return slot === "hair-1" ? "side" : "crew";
  };
  const hair1 = group(hairPivot, "hair-1");
  const hair2 = group(hairPivot, "hair-2");
  wear(hair1, "Hair.side", hairSurface(grid, hairKind("hair-1")), mats.hair);
  wear(hair2, "Hair.alt", hairSurface(grid, hairKind("hair-2")), mats.hair);

  const hat1 = group(hatSocket, "hat-1");
  const fedora = fedoraSurface(metrics);
  wear(hat1, "Fedora.crown", fedora.crown, mats.hat);
  wear(hat1, "Fedora.brim", fedora.brim, mats.hat);
  wear(hat1, "Fedora.band", fedora.band, mats.hatBand);
  const hat2 = group(hatSocket, "hat-2");
  const ushanka = ushankaSurface(metrics);
  wear(hat2, "Ushanka.crown", ushanka.crown, mats.hat);
  wear(hat2, "Ushanka.fur", ushanka.fur, mats.fur);
  wear(hat2, "Ushanka.flaps", ushanka.flaps, mats.fur);

  const spectacles = group(glassesSocket, "spectacles");
  const specs = spectaclesSurface(metrics);
  wear(spectacles, "Spectacles.frame", specs.frame, mats.metal);
  wear(spectacles, "Spectacles.lens", specs.lenses, mats.lens);
  const shades = group(glassesSocket, "shades");
  const dark = shadesSurface(metrics);
  wear(shades, "Shades.frame", dark.frame, mats.shade);
  wear(shades, "Shades.lens", dark.lenses, mats.shade);

  const torso: Joint[] = [
    { bone: id(pelvis), p: joints.hips },
    { bone: id(spine), p: joints.spine },
    { bone: id(chest), p: joints.chest },
    { bone: id(neck), p: joints.neck },
  ];
  wearSkin("Coat", coatSurface(metrics), mats.coat, torso);
  wear(chest, "Lapel.L", lapelSurface(metrics, 1), mats.coat);
  wear(chest, "Lapel.R", lapelSurface(metrics, -1), mats.coat);
  wear(chest, "Shirt", shirtPanel(metrics), mats.shirt);
  wear(chest, "Buttons", buttonSurfaces(metrics), mats.metal);
  wear(neck, "Collar", collarSurface(metrics), mats.coat);
  if (!metrics.female) {
    wear(chest, "Tie", tieSurface(metrics), mats.tie);
    wear(chest, "Pockets", pocketFlaps(metrics), mats.coat);
  }
  const belt = beltSurface(metrics);
  wear(pelvis, "Belt", belt.strap, mats.belt);
  wear(pelvis, "Buckle", belt.buckle, mats.metal);
  if (metrics.female) wear(pelvis, "Skirt", skirtSurface(metrics), mats.coat);

  const armChain = (shoulder: Bone, elbow: Bone, wrist: Bone, shoulderP: V3, elbowP: V3, wristP: V3): Joint[] => [
    { bone: id(shoulder), p: shoulderP },
    { bone: id(elbow), p: elbowP },
    { bone: id(wrist), p: wristP },
  ];
  wearSkin("Sleeve.L", sleeveSurface(metrics, 1), mats.coat, armChain(shoulderL, elbowL, wristL, joints.shoulderL, joints.elbowL, joints.wristL));
  wearSkin("Sleeve.R", sleeveSurface(metrics, -1), mats.coat, armChain(shoulderR, elbowR, wristR, joints.shoulderR, joints.elbowR, joints.wristR));

  const legChain = (thigh: Bone, knee: Bone, foot: Bone, hip: V3, kneeP: V3, ankle: V3): Joint[] => [
    { bone: id(thigh), p: hip },
    { bone: id(knee), p: kneeP },
    { bone: id(foot), p: ankle },
  ];
  if (metrics.female) {
    wearSkin("Stocking.L", legSurface(metrics, 1, "stocking"), mats.stocking, legChain(thighL, kneeL, footL, joints.hipL, joints.kneeL, joints.ankleL));
    wearSkin("Stocking.R", legSurface(metrics, -1, "stocking"), mats.stocking, legChain(thighR, kneeR, footR, joints.hipR, joints.kneeR, joints.ankleR));
  } else {
    wearSkin("Trouser.L", legSurface(metrics, 1, "trouser"), mats.trouser, legChain(thighL, kneeL, footL, joints.hipL, joints.kneeL, joints.ankleL));
    wearSkin("Trouser.R", legSurface(metrics, -1, "trouser"), mats.trouser, legChain(thighR, kneeR, footR, joints.hipR, joints.kneeR, joints.ankleR));
  }

  const hang: Joint[] = [
    { bone: id(neck), p: joints.neck },
    { bone: id(scarfTail), p: scarfTailWorld },
    {
      bone: id(scarfTail),
      p: { x: joints.neck.x + 0.02, y: joints.neck.y - 0.28, z: joints.neck.z + 0.1 },
    },
  ];
  const scarfParts = scarfSurface(metrics);
  const scarf = wearSkin("Scarf", mergeSurfs([scarfParts.wrap, scarfParts.fringe]), mats.scarf, hang);

  for (const [side, wrist, foot] of [
    [1, wristL, footL],
    [-1, wristR, footR],
  ] as const) {
    const tag = side > 0 ? "L" : "R";
    wear(wrist, `Hand.${tag}`, handSurface(metrics, side), mats.skin);
    wear(wrist, `Nails.${tag}`, nailSurfaces(metrics, side), mats.nail);
    const shoe = shoeSurface(metrics, side);
    wear(foot, `Shoe.${tag}`, shoe.upper, mats.shoe);
    wear(foot, `Sole.${tag}`, shoe.sole, mats.sole);
  }

  const watchParts = watchSurface(metrics);
  const watch = group(watchSocket, "jewelry-1");
  wear(watch, "Watch.case", watchParts.metal, mats.metal);
  wear(watch, "Watch.face", watchParts.face, mats.watchFace);
  wear(watch, "Watch.strap", watchParts.strap, mats.strap);
  const pin = group(pinSocket, "jewelry-2");
  wear(pin, "Lapel pin", pinSurface(metrics), mats.gold);

  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (node instanceof SkinnedMesh) node.bind(skeleton);
  });

  const armOf = (side: 1 | -1, clavicle: Bone, shoulder: Bone, elbow: Bone, wrist: Bone): ArmRig => ({
    side,
    clavicle,
    shoulder,
    elbow,
    wrist,
    upperLength: elbow.position.length(),
    lowerLength: wrist.position.length(),
    upperRest: elbow.position.clone().normalize(),
    lowerRest: wrist.position.clone().normalize(),
  });

  const figure: Figure = {
    gender,
    root,
    metrics,
    bones,
    sockets,
    skeleton,
    spine,
    chest,
    neck,
    head,
    scarfTail,
    thighL,
    thighR,
    kneeL,
    kneeR,
    footL,
    footR,
    arms: [
      armOf(1, clavicleL, shoulderL, elbowL, wristL),
      armOf(-1, clavicleR, shoulderR, elbowR, wristR),
    ],
    hatSocket,
    hairPivot,
    hair1,
    hair2,
    hat1,
    hat2,
    scarf,
    watch,
    pin,
    spectacles,
    shades,
    mustache,
    dress(state) {
      hair1.visible = state.hair === "hair-1";
      hair2.visible = state.hair === "hair-2";
      hat1.visible = state.hat === "hat-1";
      hat2.visible = state.hat === "hat-2";
      const hatted = state.hat !== "none";
      hairPivot.scale.setScalar(hatted ? 0.9 : 1);
      scarf.visible = state.scarf;
      watch.visible = state.jewelry.includes("jewelry-1");
      pin.visible = state.jewelry.includes("jewelry-2");
      const eyewear = extraString(state, "eyewear", "none");
      spectacles.visible = eyewear === "spectacles";
      shades.visible = eyewear === "shades";
      if (mustache) mustache.visible = extraFlag(state, "mustache");
    },
    dispose() {
      root.traverse((node) => {
        if (node instanceof Mesh) node.geometry.dispose();
      });
      skeleton.dispose();
      root.clear();
    },
  };
  return figure;
}
