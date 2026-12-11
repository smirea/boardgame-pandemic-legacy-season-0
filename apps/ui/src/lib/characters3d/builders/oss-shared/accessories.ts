import {
  Bone,
  Box3,
  Group,
  Mesh,
  SkinnedMesh,
  Skeleton,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import accessoriesUrl from "./spy-accessories.glb?url";

const loader = new GLTFLoader();
const gltfCache = new Map<string, Promise<GLTF>>();

export function loadCachedGlb(url: string): Promise<GLTF> {
  let promise = gltfCache.get(url);
  if (!promise) {
    promise = loader.loadAsync(url);
    gltfCache.set(url, promise);
  }
  return promise;
}

export type SpyAccessorySet = {
  fedora: Group;
  ushanka: Group;
  pearls: Group;
  watch: Group;
  scarf: Group;
  glasses: Group;
  dispose: () => void;
};

function cloneSubtree(source: Object3D, materialsOut: Material[]): Group {
  const clone = source.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  clone.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    const copied = mats.map((m) => {
      const next = m.clone();
      materialsOut.push(next);
      return next;
    });
    node.material = Array.isArray(node.material) ? copied : copied[0]!;
  });
  const wrapper = new Group();
  wrapper.name = `${source.name}_Wrap`;
  wrapper.add(clone);
  return wrapper;
}

export async function createSpyAccessorySet(): Promise<SpyAccessorySet> {
  const gltf = await loadCachedGlb(accessoriesUrl);
  const ownedMaterials: Material[] = [];
  const grab = (name: string): Group => {
    const found = gltf.scene.getObjectByName(name);
    if (!found) throw new Error(`Missing accessory node "${name}" in spy-accessories.glb`);
    return cloneSubtree(found, ownedMaterials);
  };
  return {
    fedora: grab("Hat_Fedora"),
    ushanka: grab("Hat_Ushanka"),
    pearls: grab("Jewelry_Pearls"),
    watch: grab("Jewelry_Watch"),
    scarf: grab("Scarf_Cashmere"),
    glasses: grab("Glasses_HornRim"),
    dispose() {
      for (const mat of ownedMaterials) mat.dispose();
    },
  };
}

/** Finds the primary Skeleton and bone lookup map on a rigged glTF root. */
export function collectSkeleton(root: Object3D): {
  skeleton: Skeleton | null;
  bonesByName: Map<string, Bone>;
} {
  const bonesByName = new Map<string, Bone>();
  let skeleton: Skeleton | null = null;
  root.traverse((node) => {
    if (node instanceof Bone) {
      bonesByName.set(node.name, node);
    }
    if (!skeleton && node instanceof SkinnedMesh && node.skeleton) {
      skeleton = node.skeleton;
    }
  });
  return { skeleton, bonesByName };
}

/**
 * Extracts and clones every `SkinnedMesh` from a modular wardrobe/hair GLB and rebinds it
 * onto `targetBones` so animations & transforms follow the character's live skeleton.
 */
export function bindModularSkinnedPart(
  sourceScene: Object3D,
  targetBones: Map<string, Bone>,
  options: { color?: number; roughness?: number; metalness?: number; namePrefix: string },
): { group: Group; meshes: SkinnedMesh[]; dispose: () => void } {
  const group = new Group();
  group.name = options.namePrefix;
  const meshes: SkinnedMesh[] = [];
  const ownedMaterials: Material[] = [];

  sourceScene.updateMatrixWorld(true);
  sourceScene.traverse((node) => {
    if (!(node instanceof SkinnedMesh)) return;
    const mesh = new SkinnedMesh(node.geometry, node.material);
    mesh.name = `${options.namePrefix}_${node.name}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    if (node.morphTargetDictionary && node.morphTargetInfluences) {
      mesh.morphTargetDictionary = { ...node.morphTargetDictionary };
      mesh.morphTargetInfluences = [...node.morphTargetInfluences];
    }

    const mats = Array.isArray(node.material) ? node.material : [node.material];
    const copied = mats.map((m) => {
      const next = m.clone();
      if ("color" in next && options.color !== undefined) {
        (next as { color: { setHex: (hex: number) => void } }).color.setHex(options.color);
      }
      if ("roughness" in next && options.roughness !== undefined) {
        (next as { roughness: number }).roughness = options.roughness;
      }
      if ("metalness" in next && options.metalness !== undefined) {
        (next as { metalness: number }).metalness = options.metalness;
      }
      ownedMaterials.push(next);
      return next;
    });
    mesh.material = Array.isArray(node.material) ? copied : copied[0]!;

    const origSkeleton = node.skeleton;
    if (origSkeleton) {
      const mappedBones: Bone[] = [];
      const mappedInverses = [];
      for (let i = 0; i < origSkeleton.bones.length; i++) {
        const srcBone = origSkeleton.bones[i]!;
        const dstBone = targetBones.get(srcBone.name) ?? srcBone;
        mappedBones.push(dstBone);
        mappedInverses.push(origSkeleton.boneInverses[i]!.clone());
      }
      const nextSkeleton = new Skeleton(mappedBones, mappedInverses);
      mesh.bind(nextSkeleton, node.bindMatrix.clone());
    }

    group.add(mesh);
    meshes.push(mesh);
  });

  return {
    group,
    meshes,
    dispose() {
      for (const m of ownedMaterials) m.dispose();
    },
  };
}

/**
 * Mounts a named socket onto `bone` using rest-pose world-space placement so the socket stays
 * locked to the bone regardless of the armature's internal bone roll or axis conventions.
 */
export function createBoneSocket(
  stageRoot: Object3D,
  bone: Bone,
  name: string,
  worldPos: readonly [number, number, number],
  worldRot: readonly [number, number, number] = [0, 0, 0],
): Group {
  stageRoot.updateMatrixWorld(true);
  const socket = new Group();
  socket.name = name;
  socket.userData.socket = name;
  socket.position.set(worldPos[0], worldPos[1], worldPos[2]);
  socket.rotation.set(worldRot[0], worldRot[1], worldRot[2]);
  stageRoot.add(socket);
  bone.attach(socket);
  return socket;
}

/** Computes a bone's rest-pose world position and direction to its child/end. */
export function boneWorldPosition(bone: Bone): Vector3 {
  bone.updateWorldMatrix(true, false);
  return new Vector3().setFromMatrixPosition(bone.matrixWorld);
}

/** Measures the current visible bounding box of an object in world space. */
export function measureWorldBounds(obj: Object3D): Box3 {
  obj.updateMatrixWorld(true);
  return new Box3().setFromObject(obj);
}
