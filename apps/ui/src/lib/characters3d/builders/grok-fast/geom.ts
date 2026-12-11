import {
  BufferGeometry,
  Float32BufferAttribute,
  Matrix3,
  Matrix4,
  Uint16BufferAttribute,
  Vector3,
} from "three";

/** Triangle soup accumulated in metres, +Y up, +Z forward. */
export class Surf {
  readonly positions: number[] = [];
  readonly uvs: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];
  readonly skinIndex: number[] = [];
  readonly skinWeight: number[] = [];

  get vertexCount(): number {
    return this.positions.length / 3;
  }

  vertex(
    x: number,
    y: number,
    z: number,
    u = 0,
    v = 0,
    cr = 1,
    cg = 1,
    cb = 1,
  ): number {
    const index = this.vertexCount;
    this.positions.push(x, y, z);
    this.uvs.push(u, v);
    this.colors.push(cr, cg, cb);
    this.skinIndex.push(0, 0, 0, 0);
    this.skinWeight.push(1, 0, 0, 0);
    return index;
  }

  tri(a: number, b: number, c: number) {
    this.indices.push(a, b, c);
  }

  flip() {
    for (let i = 0; i < this.indices.length; i += 3) {
      const tmp = this.indices[i + 1]!;
      this.indices[i + 1] = this.indices[i + 2]!;
      this.indices[i + 2] = tmp;
    }
  }

  setInfluences(vertex: number, influences: readonly { bone: number; w: number }[]) {
    const merged = new Map<number, number>();
    for (const entry of influences) {
      if (entry.w <= 1e-5) continue;
      merged.set(entry.bone, (merged.get(entry.bone) ?? 0) + entry.w);
    }
    const list = [...merged.entries()]
      .map(([bone, w]) => ({ bone, w }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 4);
    let sum = 0;
    for (const entry of list) sum += entry.w;
    const offset = vertex * 4;
    if (sum <= 1e-8) {
      this.skinIndex[offset] = 0;
      this.skinIndex[offset + 1] = 0;
      this.skinIndex[offset + 2] = 0;
      this.skinIndex[offset + 3] = 0;
      this.skinWeight[offset] = 1;
      this.skinWeight[offset + 1] = 0;
      this.skinWeight[offset + 2] = 0;
      this.skinWeight[offset + 3] = 0;
      return;
    }
    for (let k = 0; k < 4; k++) {
      const entry = list[k];
      this.skinIndex[offset + k] = entry ? entry.bone : 0;
      this.skinWeight[offset + k] = entry ? entry.w / sum : 0;
    }
  }

  append(other: Surf) {
    const base = this.vertexCount;
    for (let i = 0; i < other.positions.length; i++) this.positions.push(other.positions[i]!);
    for (let i = 0; i < other.uvs.length; i++) this.uvs.push(other.uvs[i]!);
    for (let i = 0; i < other.colors.length; i++) this.colors.push(other.colors[i]!);
    for (let i = 0; i < other.skinIndex.length; i++) this.skinIndex.push(other.skinIndex[i]!);
    for (let i = 0; i < other.skinWeight.length; i++) this.skinWeight.push(other.skinWeight[i]!);
    for (let i = 0; i < other.indices.length; i++) this.indices.push(other.indices[i]! + base);
  }

  translate(x: number, y: number, z: number) {
    for (let i = 0; i < this.vertexCount; i++) {
      this.positions[i * 3]! += x;
      this.positions[i * 3 + 1]! += y;
      this.positions[i * 3 + 2]! += z;
    }
  }

  toGeometry(skinned: boolean): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    if (skinned) {
      geometry.setAttribute("skinIndex", new Uint16BufferAttribute(this.skinIndex, 4));
      geometry.setAttribute("skinWeight", new Float32BufferAttribute(this.skinWeight, 4));
    }
    geometry.computeVertexNormals();
    return geometry;
  }
}

export function mergeSurfs(parts: readonly Surf[]): Surf {
  const out = new Surf();
  for (const part of parts) out.append(part);
  return out;
}

export function transformed(source: Surf, matrix: Matrix4): Surf {
  const out = new Surf();
  const position = new Vector3();
  for (let i = 0; i < source.vertexCount; i++) {
    position.fromArray(source.positions, i * 3).applyMatrix4(matrix);
    const c = i * 3;
    const index = out.vertex(
      position.x,
      position.y,
      position.z,
      source.uvs[i * 2],
      source.uvs[i * 2 + 1],
      source.colors[c],
      source.colors[c + 1],
      source.colors[c + 2],
    );
    out.setInfluences(
      index,
      [0, 1, 2, 3].map((k) => ({
        bone: source.skinIndex[i * 4 + k]!,
        w: source.skinWeight[i * 4 + k]!,
      })),
    );
  }
  for (let i = 0; i < source.indices.length; i++) out.indices.push(source.indices[i]!);
  const det = new Matrix3().setFromMatrix4(matrix).determinant();
  if (det < 0) out.flip();
  return out;
}

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _ab = new Vector3();
const _ac = new Vector3();
const _n = new Vector3();
const _mid = new Vector3();
const _nearest = new Vector3();

/** Flip the soup if most sampled faces point toward the supplied interior points. */
export function faceOutward(surf: Surf, inside: readonly Vector3[]) {
  if (surf.indices.length < 3 || inside.length === 0) return;
  const step = Math.max(3, Math.floor(surf.indices.length / 48 / 3) * 3);
  let vote = 0;
  for (let i = 0; i < surf.indices.length; i += step) {
    _a.fromArray(surf.positions, surf.indices[i]! * 3);
    _b.fromArray(surf.positions, surf.indices[i + 1]! * 3);
    _c.fromArray(surf.positions, surf.indices[i + 2]! * 3);
    _ab.subVectors(_b, _a);
    _ac.subVectors(_c, _a);
    _n.crossVectors(_ab, _ac);
    if (_n.lengthSq() < 1e-12) continue;
    _mid.copy(_a).add(_b).add(_c).multiplyScalar(1 / 3);
    let best = Infinity;
    _nearest.copy(inside[0]!);
    for (const point of inside) {
      const d = point.distanceToSquared(_mid);
      if (d < best) {
        best = d;
        _nearest.copy(point);
      }
    }
    vote += Math.sign(_n.dot(_mid.sub(_nearest)));
  }
  if (vote < 0) surf.flip();
}

export type Ring = {
  y: number;
  x?: number;
  z?: number;
  rx: number;
  rz: number;
  /** phi 0 at -X, PI/2 at +Z (front), PI at +X. Added to the ring height. */
  yBias?: (phi: number) => number;
};

/**
 * Vertical loft. phi follows Three's sphere: x = -cos(phi), z = sin(phi), so PI/2 is the face.
 */
export function loft(rings: readonly Ring[], segments: number): Surf {
  const surf = new Surf();
  const rows: number[][] = [];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]!;
    const cx = ring.x ?? 0;
    const cz = ring.z ?? 0;
    const row: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const phi = u * Math.PI * 2;
      const x = cx - Math.cos(phi) * ring.rx;
      const z = cz + Math.sin(phi) * ring.rz;
      const y = ring.y + (ring.yBias?.(phi) ?? 0);
      row.push(surf.vertex(x, y, z, u * 2, r / Math.max(1, rings.length - 1)));
    }
    rows.push(row);
  }
  for (let iy = 0; iy < rings.length - 1; iy++) {
    for (let ix = 0; ix < segments; ix++) {
      const a = rows[iy]![ix + 1]!;
      const b = rows[iy]![ix]!;
      const c = rows[iy + 1]![ix]!;
      const d = rows[iy + 1]![ix + 1]!;
      // Rings are listed bottom-to-top, opposite the UV sphere, so the winding is swapped.
      surf.tri(a, d, b);
      surf.tri(b, d, c);
    }
  }
  faceOutward(
    surf,
    rings.map((ring) => new Vector3(ring.x ?? 0, ring.y, ring.z ?? 0)),
  );
  return surf;
}

export type TubeSample = {
  p: Vector3;
  /** Side-to-side radius. */
  rx: number;
  /** Front-to-back radius. */
  rz: number;
};

export function tube(samples: readonly TubeSample[], segments: number, cap = true): Surf {
  const surf = new Surf();
  if (samples.length < 2) return surf;
  const frames: { side: Vector3; front: Vector3; tangent: Vector3 }[] = [];
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[Math.max(0, i - 1)]!.p;
    const next = samples[Math.min(samples.length - 1, i + 1)]!.p;
    const tangent = new Vector3().subVectors(next, prev);
    if (tangent.lengthSq() < 1e-10) tangent.set(0, -1, 0);
    tangent.normalize();
    const front = new Vector3(0, 0, 1);
    front.addScaledVector(tangent, -front.dot(tangent));
    if (front.lengthSq() < 1e-8) front.set(1, 0, 0);
    front.normalize();
    const side = new Vector3().crossVectors(tangent, front).normalize();
    front.crossVectors(side, tangent).normalize();
    frames.push({ side, front, tangent });
  }

  const rows: number[][] = [];
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]!;
    const frame = frames[i]!;
    const row: number[] = [];
    for (let s = 0; s <= segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      const offset = new Vector3()
        .addScaledVector(frame.front, Math.cos(theta) * sample.rz)
        .addScaledVector(frame.side, Math.sin(theta) * sample.rx);
      const p = sample.p.clone().add(offset);
      row.push(surf.vertex(p.x, p.y, p.z, s / segments, i / (samples.length - 1)));
    }
    rows.push(row);
  }
  for (let iy = 0; iy < samples.length - 1; iy++) {
    for (let ix = 0; ix < segments; ix++) {
      const a = rows[iy]![ix]!;
      const b = rows[iy]![ix + 1]!;
      const c = rows[iy + 1]![ix + 1]!;
      const d = rows[iy + 1]![ix]!;
      surf.tri(a, b, d);
      surf.tri(b, c, d);
    }
  }
  if (cap) {
    capFan(surf, rows[0]!, samples[0]!.p, true);
    capFan(surf, rows[rows.length - 1]!, samples[samples.length - 1]!.p, false);
  }
  faceOutward(
    surf,
    samples.map((sample) => sample.p),
  );
  return surf;
}

function capFan(surf: Surf, ring: readonly number[], center: Vector3, flip: boolean) {
  const hub = surf.vertex(center.x, center.y, center.z);
  for (let i = 0; i < ring.length - 1; i++) {
    if (flip) surf.tri(hub, ring[i + 1]!, ring[i]!);
    else surf.tri(hub, ring[i]!, ring[i + 1]!);
  }
}

export function ellipsoid(rx: number, ry: number, rz: number, stacks = 16, slices = 20): Surf {
  const grid = unitGrid(stacks, slices);
  const surf = new Surf();
  const ids: number[][] = [];
  for (let iy = 0; iy <= stacks; iy++) {
    const row: number[] = [];
    for (let ix = 0; ix <= slices; ix++) {
      const d = grid[iy]![ix]!;
      row.push(surf.vertex(d.x * rx, d.y * ry, d.z * rz, ix / slices, iy / stacks));
    }
    ids.push(row);
  }
  stitchGrid(surf, ids, stacks, slices);
  faceOutward(surf, [new Vector3()]);
  return surf;
}

/** Unit directions, theta top-to-bottom, phi matching Three's sphere (PI/2 = +Z). */
export function unitGrid(stacks: number, slices: number): Vector3[][] {
  const grid: Vector3[][] = [];
  for (let iy = 0; iy <= stacks; iy++) {
    const row: Vector3[] = [];
    const theta = (iy / stacks) * Math.PI;
    const y = Math.cos(theta);
    const ring = Math.sin(theta);
    for (let ix = 0; ix <= slices; ix++) {
      const phi = (ix / slices) * Math.PI * 2;
      row.push(new Vector3(-ring * Math.cos(phi), y, ring * Math.sin(phi)));
    }
    grid.push(row);
  }
  return grid;
}

export function stitchGrid(surf: Surf, ids: readonly (readonly number[])[], stacks: number, slices: number) {
  for (let iy = 0; iy < stacks; iy++) {
    for (let ix = 0; ix < slices; ix++) {
      const a = ids[iy]![ix + 1]!;
      const b = ids[iy]![ix]!;
      const c = ids[iy + 1]![ix]!;
      const d = ids[iy + 1]![ix + 1]!;
      surf.tri(a, b, d);
      surf.tri(b, c, d);
    }
  }
}

export function cuboid(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): Surf {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const surf = new Surf();
  const v = (
    x: number,
    y: number,
    z: number,
  ) => surf.vertex(cx + x, cy + y, cz + z);
  const p = [
    v(-hx, -hy, -hz),
    v(hx, -hy, -hz),
    v(hx, hy, -hz),
    v(-hx, hy, -hz),
    v(-hx, -hy, hz),
    v(hx, -hy, hz),
    v(hx, hy, hz),
    v(-hx, hy, hz),
  ];
  const face = (a: number, b: number, c: number, d: number) => {
    surf.tri(p[a]!, p[b]!, p[c]!);
    surf.tri(p[a]!, p[c]!, p[d]!);
  };
  face(4, 5, 6, 7); // +Z
  face(1, 0, 3, 2); // -Z
  face(5, 1, 2, 6); // +X
  face(0, 4, 7, 3); // -X
  face(3, 7, 6, 2); // +Y
  face(0, 1, 5, 4); // -Y
  return surf;
}

/** Major ellipse in XZ at height y, tube of the given radius. Useful for belts and hat bands. */
export function ellipticalBand(
  rx: number,
  rz: number,
  tubeRadius: number,
  y: number,
  segments = 40,
  tubes = 10,
): Surf {
  const surf = new Surf();
  const rows: number[][] = [];
  const centers: Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const phi = (i / segments) * Math.PI * 2;
    const cx = -Math.cos(phi) * rx;
    const cz = Math.sin(phi) * rz;
    const radial = new Vector3(cx, 0, cz);
    if (radial.lengthSq() < 1e-8) radial.set(0, 0, 1);
    radial.normalize();
    const center = new Vector3(-Math.cos(phi) * rx, y, Math.sin(phi) * rz);
    centers.push(center);
    const row: number[] = [];
    for (let j = 0; j <= tubes; j++) {
      const t = (j / tubes) * Math.PI * 2;
      const p = center
        .clone()
        .addScaledVector(radial, Math.cos(t) * tubeRadius)
        .addScaledVector(new Vector3(0, 1, 0), Math.sin(t) * tubeRadius);
      row.push(surf.vertex(p.x, p.y, p.z, i / segments, j / tubes));
    }
    rows.push(row);
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < tubes; j++) {
      const a = rows[i]![j]!;
      const b = rows[i]![j + 1]!;
      const c = rows[i + 1]![j + 1]!;
      const d = rows[i + 1]![j]!;
      surf.tri(a, d, b);
      surf.tri(b, d, c);
    }
  }
  faceOutward(surf, centers);
  return surf;
}

export type RibbonPath = {
  p: Vector3;
  /** Half-width along the binormal. */
  halfWidth: number;
  /** Half-thickness. */
  halfThick: number;
};

/** Closed rectangular ribbon along a path. `upHint` biases the width axis. */
export function ribbon(path: readonly RibbonPath[], upHint = new Vector3(0, 1, 0)): Surf {
  const surf = new Surf();
  if (path.length < 2) return surf;
  const rows: number[][] = [];
  const insides: Vector3[] = [];
  let side = new Vector3(1, 0, 0);
  for (let i = 0; i < path.length; i++) {
    const prev = path[Math.max(0, i - 1)]!.p;
    const next = path[Math.min(path.length - 1, i + 1)]!.p;
    const tangent = new Vector3().subVectors(next, prev);
    if (tangent.lengthSq() < 1e-10) tangent.set(0, -1, 0);
    tangent.normalize();
    side.addScaledVector(tangent, -side.dot(tangent));
    if (side.lengthSq() < 1e-8) {
      side.crossVectors(tangent, upHint);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
    }
    side.normalize();
    const thick = new Vector3().crossVectors(side, tangent).normalize();
    const sample = path[i]!;
    insides.push(sample.p);
    const corners = [
      sample.p.clone().addScaledVector(side, sample.halfWidth).addScaledVector(thick, sample.halfThick),
      sample.p.clone().addScaledVector(side, -sample.halfWidth).addScaledVector(thick, sample.halfThick),
      sample.p.clone().addScaledVector(side, -sample.halfWidth).addScaledVector(thick, -sample.halfThick),
      sample.p.clone().addScaledVector(side, sample.halfWidth).addScaledVector(thick, -sample.halfThick),
    ];
    rows.push(corners.map((corner, k) => surf.vertex(corner.x, corner.y, corner.z, k / 4, i / (path.length - 1))));
  }
  for (let i = 0; i < path.length - 1; i++) {
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      const a = rows[i]![k]!;
      const b = rows[i]![k2]!;
      const c = rows[i + 1]![k2]!;
      const d = rows[i + 1]![k]!;
      surf.tri(a, b, d);
      surf.tri(b, c, d);
    }
  }
  faceOutward(surf, insides);
  return surf;
}

/** Flat disc facing +Z, for watch faces, buttons, and lenses. */
export function disc(radius: number, segments = 20): Surf {
  const surf = new Surf();
  const hub = surf.vertex(0, 0, 0, 0.5, 0.5);
  const ring: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    ring.push(surf.vertex(Math.cos(theta) * radius, Math.sin(theta) * radius, 0, theta, 1));
  }
  for (let i = 0; i < segments; i++) surf.tri(hub, ring[i]!, ring[i + 1]!);
  return surf;
}

export function shiftMinY(surf: Surf, target = 0) {
  let minY = Infinity;
  for (let i = 0; i < surf.vertexCount; i++) minY = Math.min(minY, surf.positions[i * 3 + 1]!);
  if (!Number.isFinite(minY)) return;
  surf.translate(0, target - minY, 0);
}

export function boundsOf(surf: Surf) {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < surf.vertexCount; i++) {
    min.x = Math.min(min.x, surf.positions[i * 3]!);
    min.y = Math.min(min.y, surf.positions[i * 3 + 1]!);
    min.z = Math.min(min.z, surf.positions[i * 3 + 2]!);
    max.x = Math.max(max.x, surf.positions[i * 3]!);
    max.y = Math.max(max.y, surf.positions[i * 3 + 1]!);
    max.z = Math.max(max.z, surf.positions[i * 3 + 2]!);
  }
  return { min, max };
}
