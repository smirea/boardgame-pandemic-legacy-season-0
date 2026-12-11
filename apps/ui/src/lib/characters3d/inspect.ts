import {
  Bone,
  Box3,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  SkinnedMesh,
  SkeletonHelper,
  SphereGeometry,
  Texture,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import type { CharacterRigInstance, LiveRigStats } from "./types.ts";

const TEXTURE_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "emissiveMap",
  "bumpMap",
  "alphaMap",
] as const;

const SOCKET_PATTERN = /^(?:socket|attach|mount|anchor|slot)[_:\-\s]/i;

function isEffectivelyVisible(node: Object3D): boolean {
  let cur: Object3D | null = node;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function geometryCounts(geo: BufferGeometry): { triangles: number; vertices: number } {
  const pos = geo.getAttribute("position");
  const vertices = pos ? pos.count : 0;
  const triangles = geo.index ? Math.floor(geo.index.count / 3) : Math.floor(vertices / 3);
  return { triangles, vertices };
}

export function collectRigStats(
  instance: CharacterRigInstance,
  timings: { loadTimeMs: number; applyTimeMs: number },
): LiveRigStats {
  const root = instance.root;
  root.updateMatrixWorld(true);

  let triangles = 0;
  let totalTriangles = 0;
  let vertices = 0;
  let meshCount = 0;
  let totalMeshCount = 0;
  let skinnedMeshCount = 0;
  let boneCount = 0;

  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  const socketSet = new Set<string>();
  const jointSet = new Set<Object3D>();
  const visibleBounds = new Box3();
  const tempBox = new Box3();
  let hasVisibleBounds = false;

  root.traverse((obj) => {
    const visible = isEffectivelyVisible(obj);
    if (visible && obj instanceof Bone) {
      boneCount++;
      jointSet.add(obj);
    }
    if (visible && (obj.userData?.socket || SOCKET_PATTERN.test(obj.name))) {
      socketSet.add(obj.name || String(obj.userData?.socket));
      jointSet.add(obj);
    }
    if (obj instanceof Mesh) {
      totalMeshCount++;
      const counts = geometryCounts(obj.geometry);
      totalTriangles += counts.triangles;

      if (visible && obj instanceof SkinnedMesh) {
        skinnedMeshCount++;
        if (obj.skeleton) {
          for (const bone of obj.skeleton.bones) jointSet.add(bone);
        }
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        const rec = mat as unknown as Record<string, unknown>;
        for (const key of TEXTURE_KEYS) {
          const val = rec[key];
          if (val instanceof Texture) textures.add(val);
        }
      }

      if (isEffectivelyVisible(obj)) {
        meshCount++;
        triangles += counts.triangles;
        vertices += counts.vertices;
        // Measure base position bounds (rather than Three's conservative sum of all morph targets)
        // so high-morph rigs like MakeHuman report real standing height instead of 4.8m.
        const posAttr = obj.geometry.getAttribute("position");
        if (posAttr && posAttr.count > 0) {
          tempBox.setFromBufferAttribute(posAttr as never);
          tempBox.applyMatrix4(obj.matrixWorld);
          if (!hasVisibleBounds) {
            visibleBounds.copy(tempBox);
            hasVisibleBounds = true;
          } else {
            visibleBounds.union(tempBox);
          }
        }
      }
    }
  });

  if (instance.getRigNodes) {
    for (const node of instance.getRigNodes()) {
      jointSet.add(node);
    }
  }

  const size = new Vector3();
  if (hasVisibleBounds) visibleBounds.getSize(size);

  return {
    triangles,
    totalTriangles,
    vertices,
    meshCount,
    totalMeshCount,
    skinnedMeshCount,
    boneCount,
    rigJointCount: Math.max(boneCount, jointSet.size),
    socketNames: [...socketSet].sort(),
    materialCount: materials.size,
    textureCount: textures.size,
    widthM: hasVisibleBounds ? size.x : 0,
    heightM: hasVisibleBounds ? size.y : 0,
    depthM: hasVisibleBounds ? size.z : 0,
    minYM: hasVisibleBounds ? visibleBounds.min.y : 0,
    loadTimeMs: timings.loadTimeMs,
    applyTimeMs: timings.applyTimeMs,
  };
}

export type RigOverlayHandle = {
  group: Group;
  sync: () => void;
  dispose: () => void;
};

/**
 * Builds a live rig visualizer that works both for `THREE.SkinnedMesh` / `THREE.Bone` skeletons
 * (using `SkeletonHelper`) and for hierarchical joint/socket rigs returned via `getRigNodes()`.
 */
export function createRigOverlay(
  instance: CharacterRigInstance,
  colors: { bone: string; socket: string },
): RigOverlayHandle {
  const group = new Group();
  group.name = "Character3DRigOverlay";
  const disposables: { dispose: () => void }[] = [];

  const root = instance.root;
  root.updateMatrixWorld(true);

  let hasBones = false;
  root.traverse((obj) => {
    if (obj instanceof Bone) hasBones = true;
  });

  let skelHelper: SkeletonHelper | null = null;
  if (hasBones) {
    skelHelper = new SkeletonHelper(root);
    const mat = skelHelper.material as LineBasicMaterial;
    mat.depthTest = false;
    mat.transparent = true;
    mat.opacity = 0.92;
    skelHelper.renderOrder = 999;
    group.add(skelHelper);
    disposables.push(skelHelper);
  }

  const customNodes: Object3D[] = [];
  const seen = new Set<Object3D>();
  const addNode = (node: Object3D) => {
    if (seen.has(node)) return;
    seen.add(node);
    customNodes.push(node);
  };

  if (instance.getRigNodes) {
    for (const node of instance.getRigNodes()) addNode(node);
  }
  root.traverse((obj) => {
    if (obj instanceof Bone || obj.userData?.socket || SOCKET_PATTERN.test(obj.name)) {
      addNode(obj);
    }
  });

  const jointGeo = new SphereGeometry(0.014, 10, 8);
  const socketGeo = new SphereGeometry(0.02, 12, 8);
  const boneMat = new MeshBasicMaterial({
    color: new Color(colors.bone),
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });
  const socketMat = new MeshBasicMaterial({
    color: new Color(colors.socket),
    depthTest: false,
    transparent: true,
    opacity: 0.95,
  });
  disposables.push(jointGeo, socketGeo, boneMat, socketMat);

  const markers: { node: Object3D; mesh: Mesh }[] = [];
  for (const node of customNodes) {
    const isSocket = Boolean(node.userData?.socket) || SOCKET_PATTERN.test(node.name);
    const mesh = new Mesh(isSocket ? socketGeo : jointGeo, isSocket ? socketMat : boneMat);
    mesh.renderOrder = 1000;
    group.add(mesh);
    markers.push({ node, mesh });
  }

  // Draw hierarchical links between custom rig nodes when no SkeletonHelper exists.
  const pairs: { child: Object3D; parent: Object3D }[] = [];
  if (!skelHelper && customNodes.length > 1) {
    const nodeSet = new Set(customNodes);
    for (const node of customNodes) {
      let p = node.parent;
      while (p && p !== root) {
        if (nodeSet.has(p)) {
          pairs.push({ child: node, parent: p });
          break;
        }
        p = p.parent;
      }
    }
  }

  let linkLines: LineSegments | null = null;
  let linkPositions: Float32Array | null = null;
  if (pairs.length > 0) {
    linkPositions = new Float32Array(pairs.length * 6);
    const lineGeo = new BufferGeometry();
    lineGeo.setAttribute("position", new Float32BufferAttribute(linkPositions, 3));
    const lineMat = new LineBasicMaterial({
      color: new Color(colors.bone),
      depthTest: false,
      transparent: true,
      opacity: 0.85,
    });
    linkLines = new LineSegments(lineGeo, lineMat);
    linkLines.renderOrder = 998;
    group.add(linkLines);
    disposables.push(lineGeo, lineMat);
  }

  const worldA = new Vector3();
  const worldB = new Vector3();

  const sync = () => {
    root.updateMatrixWorld(true);
    if (skelHelper) skelHelper.updateMatrixWorld(true);
    for (const { node, mesh } of markers) {
      const vis = isEffectivelyVisible(node);
      mesh.visible = vis;
      if (vis) {
        node.getWorldPosition(worldA);
        mesh.position.copy(worldA);
      }
    }
    if (linkLines && linkPositions) {
      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i]!;
        pair.parent.getWorldPosition(worldA);
        pair.child.getWorldPosition(worldB);
        const offset = i * 6;
        linkPositions[offset] = worldA.x;
        linkPositions[offset + 1] = worldA.y;
        linkPositions[offset + 2] = worldA.z;
        linkPositions[offset + 3] = worldB.x;
        linkPositions[offset + 4] = worldB.y;
        linkPositions[offset + 5] = worldB.z;
      }
      const attr = linkLines.geometry.getAttribute("position");
      if (attr) attr.needsUpdate = true;
    }
  };

  sync();

  return {
    group,
    sync,
    dispose: () => {
      for (const item of disposables) item.dispose();
    },
  };
}

export function setWireframeMode(root: Object3D, wireframe: boolean): void {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat && "wireframe" in mat) {
        (mat as Material & { wireframe: boolean }).wireframe = wireframe;
      }
    }
  });
}
