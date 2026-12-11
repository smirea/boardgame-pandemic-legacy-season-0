import {
  Bone,
  Float32BufferAttribute,
  Group,
  Mesh,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
  type BufferGeometry,
  type MeshStandardMaterial,
} from "three";
import type { CharacterGender, WardrobeState } from "../../types.ts";
import { addFace, neckGeometry } from "./face.ts";
import { group, mesh, smooth, type Point } from "./geometry.ts";
import { makeMaterials, profiles } from "./spec.ts";
import { cuffs, hand, leg, shoes, skirt, sleeve, tailoring } from "./tailoring.ts";
import { fitUnderHat, hairstyle, hats, lapelPin, scarfLoop, scarfTail, wristwatch } from "./wardrobe.ts";

function bone(parent: Group | Bone, name: string, world: Point, origin: Point = [0, 0, 0]) {
  const joint = new Bone();
  joint.name = name;
  joint.position.set(world[0] - origin[0], world[1] - origin[1], world[2] - origin[2]);
  parent.add(joint);
  return joint;
}

function socket(parent: Group | Bone, name: string, position: Point) {
  const anchor = group(parent, `socket_${name}`, position);
  anchor.userData.socket = true;
  return anchor;
}

function bind(
  root: Group,
  skeleton: Skeleton,
  name: string,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  proximal: Bone,
  distal: Bone,
  boundary: number,
  fade: number,
) {
  const primary = skeleton.bones.indexOf(proximal);
  const secondary = skeleton.bones.indexOf(distal);
  const position = geometry.getAttribute("position");
  const indices = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const weight = smooth(boundary - fade, boundary + fade, position.getY(i));
    indices[i * 4] = primary;
    indices[i * 4 + 1] = secondary;
    weights[i * 4] = weight;
    weights[i * 4 + 1] = 1 - weight;
  }
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
  const garment = new SkinnedMesh(geometry, material);
  garment.name = name;
  garment.frustumCulled = false;
  garment.castShadow = true;
  garment.receiveShadow = true;
  root.add(garment);
  garment.bind(skeleton, root.matrixWorld);
}

export function buildRig(gender: CharacterGender) {
  const profile = profiles[gender];
  const m = makeMaterials(profile);
  const female = gender === "female";
  const root = new Group();
  root.name = female ? "Field operative — tailored day suit" : "Field operative — double-breasted overcoat";

  const spineOrigin: Point = [0, profile.waist - 0.044, 0];
  const chestOrigin: Point = [0, profile.chest, 0];
  const pelvisOrigin: Point = [0, profile.pelvis, 0];
  const neckOrigin: Point = [0, profile.head - (female ? 0.164 : 0.187), -0.013];
  const headOrigin: Point = [0, profile.head - 0.085, -0.011];
  const pelvis = bone(root, "pelvis", pelvisOrigin);
  const spine = bone(pelvis, "spine", spineOrigin, pelvisOrigin);
  const chest = bone(spine, "chest", chestOrigin, spineOrigin);
  const neck = bone(chest, "neck", neckOrigin, chestOrigin);
  const head = bone(neck, "head", headOrigin, neckOrigin);
  const faceCenter: Point = [0, 0.085, 0.011];
  const hairSocket = socket(head, "hair", faceCenter);
  const hatSocket = socket(head, "hat", [0, 0.085 + (female ? -0.004 : 0), 0.011]);
  const scarfY = profile.head - (female ? 0.202 : 0.22);
  const scarf = socket(chest, "scarf", [0, scarfY - profile.chest, 0]);
  const tails = ([1, -1] as const).map((side) => {
    const tail = bone(scarf, side > 0 ? "scarf_tail.L" : "scarf_tail.R", [side * 0.018, -0.031, side > 0 ? 0.137 : 0.131]);
    scarfTail(tail, profile, m, side);
    return tail;
  });
  scarfLoop(scarf, profile, m);
  const pin = socket(chest, "jewelry_1", [
    female ? -0.079 : -0.094, profile.head - profile.chest - 0.276, female ? 0.113 : 0.100,
  ]);
  pin.rotation.set(0.09, -0.21, -0.18);
  lapelPin(pin, m);

  const face = group(head, "Sculpted face", faceCenter);
  addFace(face, profile, m);
  const throat = neckGeometry(profile).translate(-neckOrigin[0], -neckOrigin[1], -neckOrigin[2]);
  mesh(neck, "Neck", throat, m.skin);

  const coat = group(chest, "Tailored coat", [0, -profile.chest, 0]);
  tailoring(coat, profile, m);
  if (female) skirt(group(pelvis, "Vented pencil skirt", [0, -profile.pelvis, 0]), profile, m);

  const hair = (["hair-1", "hair-2"] as const).map((id, index) => {
    const piece = group(hairSocket, id);
    hairstyle(piece, profile, m, index === 1);
    return piece;
  });
  const hat = (["hat-1", "hat-2"] as const).map((id, index) => {
    const piece = group(hatSocket, id);
    hats(piece, profile, m, index === 1);
    return piece;
  });

  function limbs(side: -1 | 1) {
    const suffix = side === 1 ? "L" : "R";
    const shoulderOrigin: Point = [side * profile.shoulder, profile.head - 0.248, -0.014];
    const elbowOrigin: Point = [side * (profile.shoulder + 0.032), profile.elbow, 0.006];
    const wristOrigin: Point = [side * (profile.shoulder + 0.047), profile.wrist, 0.024];
    const hipOrigin: Point = [side * profile.hip, profile.pelvis - 0.035, -0.022];
    const kneeOrigin: Point = [side * (profile.hip + 0.011), profile.knee, 0.001];
    const ankleOrigin: Point = [side * (profile.hip + 0.015), profile.ankle, -0.006];
    const clavicleOrigin: Point = [side * 0.047, shoulderOrigin[1] - 0.015, shoulderOrigin[2]];
    const clavicle = bone(chest, `clavicle.${suffix}`, clavicleOrigin, chestOrigin);
    const shoulder = bone(clavicle, `upper_arm.${suffix}`, shoulderOrigin, clavicleOrigin);
    const elbow = bone(shoulder, `forearm.${suffix}`, elbowOrigin, shoulderOrigin);
    const wrist = bone(elbow, `hand.${suffix}`, wristOrigin, elbowOrigin);
    const hip = bone(pelvis, `thigh.${suffix}`, hipOrigin, pelvisOrigin);
    const knee = bone(hip, `shin.${suffix}`, kneeOrigin, hipOrigin);
    const ankle = bone(knee, `foot.${suffix}`, ankleOrigin, kneeOrigin);
    const cuff = group(elbow, "Shirt cuff", [wrist.position.x, wrist.position.y, wrist.position.z]);
    cuffs(cuff, profile, m, side);
    hand(wrist, profile, m, side);
    const shoe = group(ankle, "Leather shoe", [0, -profile.ankle, 0.006]);
    shoe.rotation.y = side * 0.085;
    shoes(shoe, profile, m);
    return { side, shoulderOrigin, elbowOrigin, wristOrigin, hipOrigin, kneeOrigin, ankleOrigin, shoulder, elbow, wrist, hip, knee };
  }
  const arms = [limbs(1), limbs(-1)] as const;
  const watch = socket(arms[0].wrist, "jewelry_2", [0, female ? -0.028 : -0.032, 0]);
  wristwatch(watch, profile, m);

  const bones: Bone[] = [];
  root.traverse((node) => {
    if (node instanceof Bone) bones.push(node);
  });
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  for (const { shoulderOrigin, elbowOrigin, wristOrigin, hipOrigin, kneeOrigin, ankleOrigin, shoulder, elbow, hip, knee } of arms) {
    const suffix = shoulder.name.slice(-1);
    bind(root, skeleton, `Wool sleeve.${suffix}`, sleeve(profile, shoulderOrigin, elbowOrigin, wristOrigin),
      m.coat, shoulder, elbow, elbowOrigin[1], 0.067);
    bind(root, skeleton, `Tailored leg.${suffix}`, leg(profile, hipOrigin, kneeOrigin, ankleOrigin),
      female ? m.stocking : m.lower, hip, knee, kneeOrigin[1], 0.125);
  }

  function dress(state: WardrobeState) {
    hair.forEach((piece) => {
      piece.visible = state.hair === piece.name;
      fitUnderHat(piece, state.hat !== "none");
    });
    hat.forEach((piece) => { piece.visible = state.hat === piece.name; });
    scarf.visible = state.scarf;
    pin.visible = state.jewelry.includes("jewelry-1");
    watch.visible = state.jewelry.includes("jewelry-2");
  }

  function dispose() {
    root.traverse((node) => {
      if (node instanceof Mesh) node.geometry.dispose();
    });
    for (const material of Object.values(m)) material.dispose();
    skeleton.dispose();
    root.clear();
  }

  const solvers = arms.map((arm) => {
    const start = new Vector3(...arm.shoulderOrigin);
    const upper = new Vector3(...arm.elbowOrigin).sub(start);
    const lower = new Vector3(...arm.wristOrigin).sub(new Vector3(...arm.elbowOrigin));
    return {
      ...arm,
      start,
      upper,
      lower,
      upperLength: upper.length(),
      lowerLength: lower.length(),
      upperDirection: upper.clone().normalize(),
      lowerDirection: lower.clone().normalize(),
    };
  });
  return { root, bones, profile, spine, chest, neck, head, tails, solvers, dress, dispose };
}

export type Rig = ReturnType<typeof buildRig>;
