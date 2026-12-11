import {
  Bone,
  BufferGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  SkinnedMesh,
  Vector3,
  type Material,
} from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { CharacterGender, CharacterRigInstance, HatOptionId, WardrobeState } from "../../types.ts";
import femaleUrl from "./assets/female.glb?url";
import maleUrl from "./assets/male.glb?url";
import wardrobeUrl from "./assets/wardrobe.glb?url";
import { buildEyewear } from "./eyewear.ts";
import { EYEWEAR, Wardrobe, type EyewearId } from "./looks.ts";
import { BONES, poseById, type BoneName, type IkGoal, type PoseSample } from "./poses.ts";

const HATS: readonly Exclude<HatOptionId, "none">[] = ["hat-1", "hat-2"];
const BLEND_SEC = 0.45;

type Rest = { q: Quaternion; p: Vector3; parentWorld: Quaternion; parentWorldInv: Quaternion };

type Figure = {
  gender: CharacterGender;
  root: Group;
  bones: Map<BoneName, Bone>;
  rest: Map<Bone, Rest>;
  boneList: Bone[];
  sockets: Map<string, Object3D>;
  seats: Map<string, Object3D>;
  hair: Map<string, Object3D>;
  hats: Map<string, Object3D>;
  jewelry: Map<string, Object3D>;
  eyewear: Map<string, Object3D>;
  scarf: Object3D;
  rigNodes: Object3D[];
};

function need<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`opus-high: GLB is missing ${what}`);
  return value;
}

function retarget(root: Object3D, wardrobe: Wardrobe, discard: Set<Material>) {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const original = obj.material as Material;
    discard.add(original);
    const slot = obj.name === "body_hands" ? "hands" : original.name;
    obj.material = wardrobe.material(slot);
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (obj instanceof SkinnedMesh) obj.frustumCulled = false;
  });
}

function socketNode(name: string, from: Object3D): Object3D {
  const node = new Object3D();
  node.name = name;
  node.userData.socket = true;
  node.position.copy(from.position);
  node.quaternion.copy(from.quaternion);
  node.scale.copy(from.scale);
  return node;
}

function buildFigure(gender: CharacterGender, gltf: GLTF, wardrobeGltf: GLTF, wardrobe: Wardrobe, eyewearTemplates: Map<string, Group>, discard: Set<Material>): Figure {
  const root = gltf.scene;
  root.name = `opus-high_${gender}`;
  retarget(root, wardrobe, discard);
  root.updateMatrixWorld(true);

  const bones = new Map<BoneName, Bone>();
  for (const name of BONES) {
    const bone = root.getObjectByName(name);
    if (!(bone instanceof Bone)) throw new Error(`opus-high: ${gender}.glb has no bone ${name}`);
    bones.set(name, bone);
  }
  const rest = new Map<Bone, Rest>();
  const inv = new Matrix4().copy(root.matrixWorld).invert();
  const tmp = new Matrix4();
  const scratchP = new Vector3();
  const scratchS = new Vector3();
  for (const bone of bones.values()) {
    const parentWorld = new Quaternion();
    if (bone.parent) {
      tmp.multiplyMatrices(inv, bone.parent.matrixWorld).decompose(scratchP, parentWorld, scratchS);
    }
    rest.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone(), parentWorld, parentWorldInv: parentWorld.clone().invert() });
  }

  const empties = new Map<string, Object3D>();
  root.traverse((obj) => {
    if (obj.name.startsWith("socket_") || obj.name.startsWith("seat_")) empties.set(obj.name, obj);
  });
  const sockets = new Map<string, Object3D>();
  for (const [name, empty] of empties) {
    if (!name.startsWith("socket_")) continue;
    const boneName = need(empty.userData.bone as BoneName | undefined, `${name}.extras.bone`);
    const node = socketNode(name, empty);
    empty.parent?.add(node);
    node.updateMatrixWorld(true);
    need(bones.get(boneName), `bone ${boneName}`).attach(node);
    empty.removeFromParent();
    sockets.set(name, node);
  }
  const head = need(bones.get("head"), "head bone");
  const seats = new Map<string, Object3D>();
  for (const [name, empty] of empties) {
    if (!name.startsWith("seat_")) continue;
    head.attach(empty);
    seats.set(name, empty);
  }
  const hatSocket = new Object3D();
  hatSocket.name = "socket_hat";
  hatSocket.userData.socket = true;
  head.add(hatSocket);
  sockets.set("socket_hat", hatSocket);

  const hairSocket = need(sockets.get("socket_hair"), "socket_hair");
  const hair = new Map<string, Object3D>();
  for (const obj of root.children.slice()) {
    if (obj.name.startsWith("hair_")) {
      hairSocket.attach(obj);
      hair.set(obj.name.slice(5), obj);
    }
  }

  const hats = new Map<string, Object3D>();
  for (const id of HATS) {
    const hat = need(wardrobeGltf.scene.getObjectByName(id), `wardrobe ${id}`).clone(true);
    hat.position.set(0, 0, 0);
    hat.quaternion.identity();
    hat.scale.set(1, 1, 1);
    hatSocket.add(hat);
    hats.set(id, hat);
  }
  const jewelry = new Map<string, Object3D>();
  for (const [id, socketName] of [
    ["jewelry-1", "socket_jewelry_1"],
    ["jewelry-2", "socket_jewelry_2"],
  ] as const) {
    const piece = need(wardrobeGltf.scene.getObjectByName(id), `wardrobe ${id}`).clone(true);
    piece.position.set(0, 0, 0);
    piece.quaternion.identity();
    piece.scale.set(1, 1, 1);
    need(sockets.get(socketName), socketName).add(piece);
    jewelry.set(id, piece);
  }
  const eyesSocket = need(sockets.get("socket_eyes"), "socket_eyes");
  const eyewear = new Map<string, Object3D>();
  for (const [id, template] of eyewearTemplates) {
    const g = template.clone(true);
    eyesSocket.add(g);
    eyewear.set(id, g);
  }

  const scarf = need(root.getObjectByName("scarf"), "scarf mesh");
  const rigNodes: Object3D[] = [...bones.values(), ...sockets.values()];
  return {
    gender,
    root,
    bones,
    rest,
    boneList: [...bones.values()],
    sockets,
    seats,
    hair,
    hats,
    jewelry,
    eyewear,
    scarf,
    rigNodes,
  };
}

const _q = new Quaternion();
const _q2 = new Quaternion();
const _v = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _t = new Vector3();
const _pole = new Vector3();
const _dir = new Vector3();
const _rootQ = new Quaternion();
const _euler = new Euler(0, 0, 0, "YXZ");

function eulerQuat(e: readonly [number, number, number], out: Quaternion): Quaternion {
  return out.setFromEuler(_euler.set(e[0], e[1], e[2], "YXZ"));
}

/** Rotates a bone so its world-space rotation is pre-multiplied by `worldDelta`, keeping its parent fixed. */
function rotateWorld(bone: Bone, worldDelta: Quaternion) {
  const parentQ = bone.parent ? bone.parent.getWorldQuaternion(_q2) : _q2.identity();
  const worldQ = _q.copy(parentQ).multiply(bone.quaternion);
  worldQ.premultiply(worldDelta);
  bone.quaternion.copy(parentQ.invert().multiply(worldQ));
  bone.updateMatrixWorld(true);
}

class PoseDriver {
  private current = "idle";
  private previous = "idle";
  private blendStart = -Infinity;
  private readonly bufA: Quaternion[] = BONES.map(() => new Quaternion());
  private readonly bufB: Quaternion[] = BONES.map(() => new Quaternion());
  private readonly hipsA = new Vector3();
  private readonly hipsB = new Vector3();

  setPose(id: string, elapsed: number) {
    if (id === this.current) return;
    this.previous = this.current;
    this.current = id;
    this.blendStart = elapsed;
  }

  tick(fig: Figure, elapsed: number, hat: boolean) {
    const w = Math.min(1, (elapsed - this.blendStart) / BLEND_SEC);
    const eased = w * w * (3 - 2 * w);
    this.evaluate(fig, this.current, elapsed, hat, this.bufB, this.hipsB);
    if (eased < 1) {
      this.evaluate(fig, this.previous, elapsed, hat, this.bufA, this.hipsA);
      for (let i = 0; i < fig.boneList.length; i++) fig.boneList[i]!.quaternion.slerpQuaternions(this.bufA[i]!, this.bufB[i]!, eased);
      fig.bones.get("hips")!.position.lerpVectors(this.hipsA, this.hipsB, eased);
    } else {
      for (let i = 0; i < fig.boneList.length; i++) fig.boneList[i]!.quaternion.copy(this.bufB[i]!);
      fig.bones.get("hips")!.position.copy(this.hipsB);
    }
  }

  private evaluate(fig: Figure, poseId: string, t: number, hat: boolean, out: Quaternion[], hipsOut: Vector3) {
    for (const bone of fig.boneList) {
      const r = fig.rest.get(bone)!;
      bone.quaternion.copy(r.q);
      bone.position.copy(r.p);
    }
    const sample = poseById(poseId).sample({ t, female: fig.gender === "female", hat });
    applyFk(fig, sample);
    if (sample.ik?.length) {
      fig.root.updateWorldMatrix(true, true);
      for (const goal of sample.ik) if (goal.weight > 0.001) solveArm(fig, goal);
    }
    for (let i = 0; i < fig.boneList.length; i++) out[i]!.copy(fig.boneList[i]!.quaternion);
    hipsOut.copy(fig.bones.get("hips")!.position);
  }
}

function applyFk(fig: Figure, sample: PoseSample) {
  for (const [name, e] of Object.entries(sample.rot) as [BoneName, readonly [number, number, number]][]) {
    const bone = fig.bones.get(name);
    if (!bone) continue;
    const r = fig.rest.get(bone)!;
    eulerQuat(e, _q);
    bone.quaternion.copy(r.parentWorldInv).multiply(_q).multiply(r.parentWorld).multiply(r.q);
  }
  if (sample.hips) {
    const hips = fig.bones.get("hips")!;
    const r = fig.rest.get(hips)!;
    _v.set(sample.hips[0], sample.hips[1], sample.hips[2]).applyQuaternion(r.parentWorldInv);
    hips.position.copy(r.p).add(_v);
  }
}

function aimSpace(fig: Figure, goal: IkGoal) {
  if (goal.space === "head") return fig.sockets.get("socket_eyes")!;
  if (goal.space === "chest") return fig.sockets.get("socket_scarf")!;
  return fig.root;
}

function anchorPoint(fig: Figure, goal: IkGoal, out: Vector3): Vector3 {
  return aimSpace(fig, goal).localToWorld(out.set(goal.offset[0], goal.offset[1], goal.offset[2]));
}

/** Analytic two-bone IK on upperarm→forearm→hand, blended over the FK pose by `goal.weight`. */
function solveArm(fig: Figure, goal: IkGoal) {
  const upper = fig.bones.get(`upperarm_${goal.arm}`)!;
  const lower = fig.bones.get(`forearm_${goal.arm}`)!;
  const end = fig.bones.get(`hand_${goal.arm}`)!;
  const fkUpper = upper.quaternion.clone();
  const fkLower = lower.quaternion.clone();
  upper.getWorldPosition(_a);
  lower.getWorldPosition(_b);
  end.getWorldPosition(_c);
  const lenA = _a.distanceTo(_b);
  const lenB = _b.distanceTo(_c);
  anchorPoint(fig, goal, _t);
  fig.root.getWorldQuaternion(_rootQ);
  _dir.subVectors(_t, _a);
  const dist = Math.min(Math.max(_dir.length(), Math.abs(lenA - lenB) + 1e-3), lenA + lenB - 1e-3);
  _dir.normalize();
  _pole.set(goal.pole[0], goal.pole[1], goal.pole[2]).applyQuaternion(_rootQ);
  _pole.addScaledVector(_dir, -_pole.dot(_dir)).normalize();
  const cosA = (lenA * lenA + dist * dist - lenB * lenB) / (2 * lenA * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const elbow = _v.copy(_a).addScaledVector(_dir, cosA * lenA).addScaledVector(_pole, sinA * lenA);

  const from = new Vector3().subVectors(_b, _a).normalize();
  const to = new Vector3().subVectors(elbow, _a).normalize();
  rotateWorld(upper, new Quaternion().setFromUnitVectors(from, to));
  lower.getWorldPosition(_b);
  end.getWorldPosition(_c);
  const target = _a.copy(_b).addScaledVector(_dir.subVectors(_t, _b).normalize(), lenB);
  from.subVectors(_c, _b).normalize();
  to.subVectors(target, _b).normalize();
  rotateWorld(lower, new Quaternion().setFromUnitVectors(from, to));
  if (goal.twist) rotateWorld(lower, new Quaternion().setFromAxisAngle(to, goal.twist));
  const fkHand = end.quaternion.clone();
  if (goal.aim) {
    const tip = fig.bones.get(`fingers_${goal.arm}`)!;
    end.getWorldPosition(_b);
    from.subVectors(tip.getWorldPosition(_c), _b).normalize();
    to.set(goal.aim[0], goal.aim[1], goal.aim[2]).transformDirection(aimSpace(fig, goal).matrixWorld);
    rotateWorld(end, new Quaternion().setFromUnitVectors(from, to));
    if (goal.roll) rotateWorld(end, new Quaternion().setFromAxisAngle(to, goal.roll));
  }
  if (goal.weight < 1) {
    upper.quaternion.slerpQuaternions(fkUpper, upper.quaternion.clone(), goal.weight);
    lower.quaternion.slerpQuaternions(fkLower, lower.quaternion.clone(), goal.weight);
    end.quaternion.slerpQuaternions(fkHand, end.quaternion.clone(), goal.weight);
    upper.updateMatrixWorld(true);
  }
}

const loader = new GLTFLoader();

export async function createOpusRig(initialState: WardrobeState): Promise<CharacterRigInstance> {
  const [maleGltf, femaleGltf, wardrobeGltf] = await Promise.all([
    loader.loadAsync(maleUrl),
    loader.loadAsync(femaleUrl),
    loader.loadAsync(wardrobeUrl),
  ]);
  const wardrobe = new Wardrobe();
  const discard = new Set<Material>();
  retarget(wardrobeGltf.scene, wardrobe, discard);
  const eyewearGeometries: BufferGeometry[] = [];
  const eyewearTemplates = new Map<string, Group>();
  for (const id of Object.keys(EYEWEAR) as EyewearId[]) {
    if (id === "none") continue;
    const built = buildEyewear(id, wardrobe);
    eyewearTemplates.set(id, built.group);
    eyewearGeometries.push(...built.geometries);
  }
  const figures: Record<CharacterGender, Figure> = {
    male: buildFigure("male", maleGltf, wardrobeGltf, wardrobe, eyewearTemplates, discard),
    female: buildFigure("female", femaleGltf, wardrobeGltf, wardrobe, eyewearTemplates, discard),
  };
  for (const m of discard) m.dispose();

  const root = new Group();
  root.name = "OpusHighOperative";
  const driver = new PoseDriver();
  let active: Figure = figures[initialState.gender];
  let state = initialState;
  let lastElapsed = 0;
  root.add(active.root);

  const applyState = (next: WardrobeState) => {
    state = next;
    const fig = figures[next.gender];
    if (fig !== active) {
      root.remove(active.root);
      root.add(fig.root);
      active = fig;
    }
    wardrobe.apply(next.gender, next.extras);
    for (const f of [figures.male, figures.female]) {
      const hairKey = next.hair === "none" ? null : next.hat === "none" ? next.hair : `${next.hair}__${next.hat}`;
      for (const [key, mesh] of f.hair) mesh.visible = key === hairKey;
      for (const [id, hat] of f.hats) hat.visible = id === next.hat;
      if (next.hat !== "none") {
        const seat = need(f.seats.get(`seat_${next.hat}_${next.hair}`), `seat_${next.hat}_${next.hair}`);
        const socket = f.sockets.get("socket_hat")!;
        socket.position.copy(seat.position);
        socket.quaternion.copy(seat.quaternion);
        socket.scale.copy(seat.scale);
      }
      for (const [id, piece] of f.jewelry) piece.visible = next.jewelry.includes(id as "jewelry-1" | "jewelry-2");
      f.scarf.visible = next.scarf;
      const eyewear = typeof next.extras.eyewear === "string" ? next.extras.eyewear : "none";
      for (const [id, g] of f.eyewear) g.visible = id === eyewear;
    }
    driver.setPose(next.pose, lastElapsed);
  };
  applyState(initialState);
  driver.tick(active, 0, state.hat !== "none");

  return {
    root,
    applyState,
    update: (_dt, elapsed, current) => {
      lastElapsed = elapsed;
      if (current.pose !== state.pose) driver.setPose(current.pose, elapsed);
      driver.tick(active, elapsed, current.hat !== "none");
      return true;
    },
    getRigNodes: () => active.rigNodes,
    dispose: () => {
      const geometries = new Set<BufferGeometry>(eyewearGeometries);
      for (const gltf of [maleGltf, femaleGltf, wardrobeGltf]) {
        gltf.scene.traverse((obj) => {
          if (obj instanceof Mesh) geometries.add(obj.geometry);
          if (obj instanceof SkinnedMesh) obj.skeleton.dispose();
        });
      }
      for (const f of [figures.male, figures.female]) {
        f.root.traverse((obj) => {
          if (obj instanceof Mesh) geometries.add(obj.geometry);
        });
      }
      for (const g of geometries) g.dispose();
      wardrobe.dispose();
      root.clear();
    },
  };
}
