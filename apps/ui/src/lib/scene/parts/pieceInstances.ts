import {
  BufferGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineSegments,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import type { MiniatureId } from "#lib/pieces/inventory.ts";
import type { GhostBlueprint, MeshPart, PieceKit } from "./pieceKit.ts";

export type PieceInstanceItem = {
  id: MiniatureId;
  cubeCount?: number;
  ghost?: boolean;
  x: number;
  y: number;
  z: number;
  rx?: number;
  ry: number;
  rz?: number;
  scale: number;
};

type SolidBucket = {
  mesh: InstancedMesh;
  capacity: number;
  cursor: number;
};

type GhostBucket = {
  mask: InstancedMesh;
  fill: InstancedMesh;
  edges: LineSegments;
  edgeGeo: BufferGeometry;
  edgeBuffer: Float32Array;
  capacity: number;
  cursor: number;
};

const noopRaycast = () => {};
const tmpPos = new Vector3();
const tmpEuler = new Euler();
const tmpQuat = new Quaternion();
const tmpScale = new Vector3();
const tmpPieceMatrix = new Matrix4();
const tmpPartMatrix = new Matrix4();
const tmpVec = new Vector3();

function nextCapacity(needed: number, current = 0): number {
  let cap = Math.max(8, current);
  while (cap < needed) cap *= 2;
  return cap;
}

/**
 * Renders arbitrary collections of board or shelf miniatures using GPU `InstancedMesh` pools
 * backed by `PieceKit`'s canonical blueprints, collapsing hundreds of per-piece meshes into
 * one draw call per unique sub-part while keeping raycasting off the visual GLTF triangles.
 */
export class PieceInstanceRenderer {
  readonly group = new Group();
  #kit: PieceKit;
  #solid = new Map<MeshPart, SolidBucket>();
  #ghosts = new Map<GhostBlueprint, GhostBucket>();
  #solidCounts = new Map<MeshPart, number>();
  #ghostCounts = new Map<GhostBlueprint, number>();

  constructor(kit: PieceKit, name: string) {
    this.#kit = kit;
    this.group.name = name;
  }

  #ensureSolid(part: MeshPart, needed: number): SolidBucket {
    let bucket = this.#solid.get(part);
    if (bucket && bucket.capacity >= needed) return bucket;
    const capacity = nextCapacity(needed, bucket?.capacity ?? 0);
    if (bucket) {
      this.group.remove(bucket.mesh);
      bucket.mesh.dispose();
    }
    const mesh = new InstancedMesh(part.geometry, part.material, capacity);
    mesh.castShadow = part.castShadow;
    mesh.receiveShadow = part.receiveShadow;
    mesh.frustumCulled = false;
    mesh.raycast = noopRaycast;
    mesh.count = 0;
    mesh.visible = false;
    this.group.add(mesh);
    bucket = { mesh, capacity, cursor: 0 };
    this.#solid.set(part, bucket);
    return bucket;
  }

  #ensureGhost(ghost: GhostBlueprint, needed: number): GhostBucket {
    let bucket = this.#ghosts.get(ghost);
    if (bucket && bucket.capacity >= needed) return bucket;
    const capacity = nextCapacity(needed, bucket?.capacity ?? 0);
    if (bucket) {
      this.group.remove(bucket.mask, bucket.fill, bucket.edges);
      bucket.mask.dispose();
      bucket.fill.dispose();
      bucket.edgeGeo.dispose();
    }
    const mask = new InstancedMesh(ghost.meshGeometry, this.#kit.depthMaterial, capacity);
    mask.renderOrder = -1;
    mask.frustumCulled = false;
    mask.raycast = noopRaycast;
    mask.count = 0;
    mask.visible = false;

    const fill = new InstancedMesh(ghost.meshGeometry, ghost.fillMaterial, capacity);
    fill.frustumCulled = false;
    fill.raycast = noopRaycast;
    fill.count = 0;
    fill.visible = false;

    const edgeBuffer = new Float32Array(Math.max(3, ghost.edgePositions.length * capacity));
    const edgeGeo = new BufferGeometry();
    edgeGeo.setAttribute("position", new Float32BufferAttribute(edgeBuffer, 3));
    edgeGeo.setDrawRange(0, 0);
    const edges = new LineSegments(edgeGeo, ghost.edgeMaterial);
    edges.frustumCulled = false;
    edges.raycast = noopRaycast;
    edges.visible = false;

    this.group.add(mask, fill, edges);
    bucket = { mask, fill, edges, edgeGeo, edgeBuffer, capacity, cursor: 0 };
    this.#ghosts.set(ghost, bucket);
    return bucket;
  }

  sync(items: readonly PieceInstanceItem[]) {
    this.#solidCounts.clear();
    this.#ghostCounts.clear();

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      if (item.scale <= 1e-4) continue;
      if (item.ghost) {
        const ghost = this.#kit.ghostFor(item.id);
        this.#ghostCounts.set(ghost, (this.#ghostCounts.get(ghost) ?? 0) + 1);
      } else {
        const parts = this.#kit.partsFor(item.id, item.cubeCount ?? 0);
        for (let p = 0; p < parts.length; p++) {
          const part = parts[p]!;
          this.#solidCounts.set(part, (this.#solidCounts.get(part) ?? 0) + 1);
        }
      }
    }

    for (const [part, count] of this.#solidCounts) this.#ensureSolid(part, count);
    for (const [ghost, count] of this.#ghostCounts) this.#ensureGhost(ghost, count);

    for (const bucket of this.#solid.values()) bucket.cursor = 0;
    for (const bucket of this.#ghosts.values()) bucket.cursor = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      if (item.scale <= 1e-4) continue;
      tmpPos.set(item.x, item.y, item.z);
      tmpEuler.set(item.rx ?? 0, item.ry, item.rz ?? 0, "XYZ");
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.setScalar(item.scale);
      tmpPieceMatrix.compose(tmpPos, tmpQuat, tmpScale);

      if (item.ghost) {
        const ghost = this.#kit.ghostFor(item.id);
        const bucket = this.#ghosts.get(ghost)!;
        const idx = bucket.cursor++;
        bucket.mask.setMatrixAt(idx, tmpPieceMatrix);
        bucket.fill.setMatrixAt(idx, tmpPieceMatrix);

        const src = ghost.edgePositions;
        const dst = bucket.edgeBuffer;
        let out = idx * src.length;
        for (let v = 0; v < src.length; v += 3) {
          tmpVec.set(src[v]!, src[v + 1]!, src[v + 2]!).applyMatrix4(tmpPieceMatrix);
          dst[out++] = tmpVec.x;
          dst[out++] = tmpVec.y;
          dst[out++] = tmpVec.z;
        }
      } else {
        const parts = this.#kit.partsFor(item.id, item.cubeCount ?? 0);
        for (let p = 0; p < parts.length; p++) {
          const part = parts[p]!;
          const bucket = this.#solid.get(part)!;
          tmpPartMatrix.multiplyMatrices(tmpPieceMatrix, part.localMatrix);
          bucket.mesh.setMatrixAt(bucket.cursor++, tmpPartMatrix);
        }
      }
    }

    for (const bucket of this.#solid.values()) {
      const count = bucket.cursor;
      bucket.mesh.count = count;
      bucket.mesh.visible = count > 0;
      if (count > 0) bucket.mesh.instanceMatrix.needsUpdate = true;
    }

    for (const [ghost, bucket] of this.#ghosts) {
      const count = bucket.cursor;
      bucket.mask.count = count;
      bucket.mask.visible = count > 0;
      bucket.fill.count = count;
      bucket.fill.visible = count > 0;
      const edgeVerts = (count * ghost.edgePositions.length) / 3;
      bucket.edgeGeo.setDrawRange(0, edgeVerts);
      bucket.edges.visible = edgeVerts > 0;
      if (count > 0) {
        bucket.mask.instanceMatrix.needsUpdate = true;
        bucket.fill.instanceMatrix.needsUpdate = true;
        bucket.edgeGeo.getAttribute("position").needsUpdate = true;
      }
    }
  }

  dispose() {
    for (const bucket of this.#solid.values()) {
      this.group.remove(bucket.mesh);
      bucket.mesh.dispose();
    }
    this.#solid.clear();
    for (const bucket of this.#ghosts.values()) {
      this.group.remove(bucket.mask, bucket.fill, bucket.edges);
      bucket.mask.dispose();
      bucket.fill.dispose();
      bucket.edgeGeo.dispose();
    }
    this.#ghosts.clear();
  }
}

/** Projects the 8 transformed corners of a local Box3 for Feedback Engine capture without retaining per-piece scene nodes. */
export function boxCornersWorld(
  minX: number, minY: number, minZ: number,
  maxX: number, maxY: number, maxZ: number,
  matrix: Matrix4,
): { x: number; y: number; z: number }[] {
  const xs = [minX, maxX];
  const ys = [minY, maxY];
  const zs = [minZ, maxZ];
  const out: { x: number; y: number; z: number }[] = [];
  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        tmpVec.set(x, y, z).applyMatrix4(matrix);
        out.push({ x: tmpVec.x, y: tmpVec.y, z: tmpVec.z });
      }
    }
  }
  return out;
}
