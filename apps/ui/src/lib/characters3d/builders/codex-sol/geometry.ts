import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  Mesh,
  SphereGeometry,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Point = readonly [x: number, y: number, z: number];
export const tau = Math.PI * 2;
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export function smooth(min: number, max: number, value: number) {
  const t = clamp((value - min) / (max - min));
  return t * t * (3 - 2 * t);
}

export function grid(
  columns: number,
  rows: number,
  point: (u: number, v: number) => Point,
  { flip = false, wrap = false }: { flip?: boolean; wrap?: boolean } = {},
) {
  const positions: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      positions.push(...point(column / columns, row / rows));
      uv.push(column / columns, row / rows);
      if (row === rows || column === columns) continue;
      const a = row * (columns + 1) + column;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      indices.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (wrap) {
    const normals = geometry.getAttribute("normal");
    const normal = new Vector3();
    for (let row = 0; row <= rows; row++) {
      const start = row * (columns + 1);
      const end = start + columns;
      normal.set(
        normals.getX(start) + normals.getX(end),
        normals.getY(start) + normals.getY(end),
        normals.getZ(start) + normals.getZ(end),
      ).normalize();
      normals.setXYZ(start, normal.x, normal.y, normal.z);
      normals.setXYZ(end, normal.x, normal.y, normal.z);
    }
  }
  return geometry;
}

export type Ring = readonly [y: number, cx: number, cz: number, rx: number, rz: number];

export function loft(
  rings: readonly Ring[],
  segments = 36,
  shape?: (theta: number, ring: number, point: Point) => Point,
) {
  return grid(segments, rings.length - 1, (u, v) => {
    const row = Math.round(v * (rings.length - 1));
    const [y, cx, cz, rx, rz] = rings[row]!;
    const theta = u * tau;
    const point: Point = [cx + Math.sin(theta) * rx, y, cz + Math.cos(theta) * rz];
    return shape?.(theta, row, point) ?? point;
  }, { wrap: true });
}

export function ellipsoid(center: Point, scale: Point, segments = 24, rows = 16, tilt = 0) {
  const geometry = new SphereGeometry(1, segments, rows);
  geometry.scale(...scale);
  geometry.rotateZ(tilt);
  geometry.translate(...center);
  return geometry;
}

export function tube(
  points: readonly Point[],
  radius: number | ((t: number) => number),
  steps = 16,
  sides = 8,
  flatten = 1,
) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const frames = curve.computeFrenetFrames(steps, false);
  return grid(sides, steps, (u, v) => {
    const index = Math.round(v * steps);
    const center = curve.getPointAt(v);
    const r = typeof radius === "number" ? radius : radius(v);
    center.addScaledVector(frames.normals[index]!, Math.cos(tau * u) * r);
    center.addScaledVector(frames.binormals[index]!, Math.sin(tau * u) * r * flatten);
    return [center.x, center.y, center.z];
  }, { wrap: true });
}

export function mesh(parent: Object3D, name: string, geometry: BufferGeometry, material: Material) {
  const result = new Mesh(geometry, material);
  result.name = name;
  result.castShadow = true;
  result.receiveShadow = true;
  parent.add(result);
  return result;
}

export function group(parent: Object3D, name: string, position?: Point) {
  const result = new Group();
  result.name = name;
  if (position) result.position.set(...position);
  parent.add(result);
  return result;
}

export function batches(parent: Object3D) {
  const geometries = new Map<Material, BufferGeometry[]>();
  return {
    add(material: Material, geometry: BufferGeometry) {
      const batch = geometries.get(material);
      if (batch) batch.push(geometry);
      else geometries.set(material, [geometry]);
    },
    finish() {
      for (const [material, batch] of geometries) {
        if (batch.length === 1) {
          mesh(parent, material.name, batch[0]!, material);
          continue;
        }
        const geometry = mergeGeometries(batch);
        for (const part of batch) part.dispose();
        mesh(parent, material.name, geometry, material);
      }
    },
  };
}
