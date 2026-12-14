import { pack, type CityId } from "@repo/game";
import { Box3, BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Ray, Sphere, Vector3, type Intersection, type Object3D, type Raycaster } from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { puckAtlas } from "#lib/board/mapTexture.ts";
import { badgeShapes } from "#lib/board/cityBadge.ts";
import { CITY_POS } from "#lib/board/mapData.ts";
import { PUCK_BEVEL, PUCK_DEPTH, PUCK_DROP, PUCK_HEIGHT, SHEET_SCALE, sheetToDesk } from "../layout.ts";

type PuckSlice = {
  id: CityId;
  faceStart: number;
  faceCount: number;
  edgeStart: number;
  edgeCount: number;
  baseMinY: number;
  baseMaxY: number;
  baseMinZ: number;
  baseMaxZ: number;
  box: Box3;
};

export type MergedCityPucks = {
  geometry: BufferGeometry;
  cityAtFace: (faceIndex: number | null | undefined) => CityId | null;
  syncShifts: (shifts: Partial<Record<CityId, number>>) => boolean;
  raycast: (mesh: Object3D, raycaster: Raycaster, intersects: Intersection[]) => void;
  dispose: () => void;
};

const rcInvMat = new Matrix4();
const rcLocalRay = new Ray();
const rcV0 = new Vector3();
const rcV1 = new Vector3();
const rcV2 = new Vector3();
const rcHitLocal = new Vector3();
const rcHitWorld = new Vector3();

/**
 * Merges all 48 extruded city pucks into a single 2-group BufferGeometry (face + edge) so all 48
 * badges draw in 2 draw calls instead of 96, while still supporting per-city vertical/Z hover shifts
 * and O(1) faceIndex-to-CityId picking.
 */
export function cityPucks(): MergedCityPucks {
  const loader = new SVGLoader();
  const dies = new Map(pack.regions.map(region => {
    const { path } = badgeShapes[region];
    const svg = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`);
    const [shape] = svg.paths[0]!.toShapes();
    if (!shape) throw new Error(`Missing badge shape for ${region}`);
    const die = new ExtrudeGeometry(shape, {
      depth: PUCK_DEPTH, bevelThickness: PUCK_BEVEL, bevelSize: PUCK_BEVEL, bevelOffset: -PUCK_BEVEL, bevelSegments: 3,
    });
    die.rotateX(Math.PI / 2);
    die.translate(0, PUCK_DEPTH, 0);
    die.computeBoundingBox();
    if (Math.abs(die.boundingBox!.max.y * SHEET_SCALE - PUCK_HEIGHT) > 1e-8) {
      throw new Error("Stand height does not match the " + region + " puck");
    }
    return [region, die] as const;
  }));

  let totalFaceVerts = 0;
  let totalEdgeVerts = 0;
  for (const { region } of pack.cities) {
    const die = dies.get(region)!;
    for (const g of die.groups) {
      if (g.materialIndex === 0) totalFaceVerts += g.count;
      else totalEdgeVerts += g.count;
    }
  }
  const totalVerts = totalFaceVerts + totalEdgeVerts;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const baseY = new Float32Array(totalVerts);
  const baseZ = new Float32Array(totalVerts);
  const cityByFace: CityId[] = [];
  const slices = new Map<CityId, PuckSlice>();

  let faceCursor = 0;
  let edgeCursor = totalFaceVerts;

  pack.cities.forEach(({ id, region }, index) => {
    const die = dies.get(region)!;
    const at = puckAtlas.center(index);
    const spot = sheetToDesk(CITY_POS[id]);
    const srcPos = die.getAttribute("position");
    const srcNorm = die.getAttribute("normal");

    const faceStart = faceCursor;
    const edgeStart = edgeCursor;
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    for (const g of die.groups) {
      const isFace = g.materialIndex === 0;
      let dst = isFace ? faceCursor : edgeCursor;
      const end = g.start + g.count;
      for (let i = g.start; i < end; i++) {
        const lx = srcPos.getX(i);
        const ly = srcPos.getY(i);
        const lz = srcPos.getZ(i);
        const wx = lx * SHEET_SCALE + spot.x;
        const wy = ly * SHEET_SCALE + spot.y;
        const wz = lz * SHEET_SCALE + spot.z;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wy < minY) minY = wy;
        if (wy > maxY) maxY = wy;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;

        const p3 = dst * 3;
        positions[p3] = wx;
        positions[p3 + 1] = wy;
        positions[p3 + 2] = wz;
        baseY[dst] = wy;
        baseZ[dst] = wz;

        normals[p3] = srcNorm.getX(i);
        normals[p3 + 1] = srcNorm.getY(i);
        normals[p3 + 2] = srcNorm.getZ(i);

        const side = ly <= PUCK_DEPTH;
        const inset = side ? 0.94 : 1;
        const u2 = dst * 2;
        uvs[u2] = (at.x + lx * inset) / puckAtlas.width;
        uvs[u2 + 1] = 1 - (at.y + lz * inset) / puckAtlas.height;

        const shade = side ? 0.32 : 1;
        colors[p3] = shade;
        colors[p3 + 1] = shade;
        colors[p3 + 2] = shade;
        dst++;
      }
      if (isFace) {
        for (let tri = faceCursor / 3; tri < dst / 3; tri++) cityByFace[tri] = id;
        faceCursor = dst;
      } else {
        for (let tri = edgeCursor / 3; tri < dst / 3; tri++) cityByFace[tri] = id;
        edgeCursor = dst;
      }
    }

    slices.set(id, {
      id,
      faceStart,
      faceCount: faceCursor - faceStart,
      edgeStart,
      edgeCount: edgeCursor - edgeStart,
      baseMinY: minY,
      baseMaxY: maxY,
      baseMinZ: minZ,
      baseMaxZ: maxZ,
      box: new Box3(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ)),
    });
  });

  for (const die of dies.values()) die.dispose();

  const geometry = new BufferGeometry();
  const posAttr = new Float32BufferAttribute(positions, 3);
  geometry.setAttribute("position", posAttr);
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.addGroup(0, totalFaceVerts, 0);
  geometry.addGroup(totalFaceVerts, totalEdgeVerts, 1);

  // Pre-expand bounds by the maximum hover shift so shifting a puck never invalidates raycast bounds.
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!.clone();
  box.max.y += 0.002;
  box.max.z += Math.max(0, PUCK_DROP) + 0.001;
  box.min.z += Math.min(0, PUCK_DROP) - 0.001;
  geometry.boundingBox = box;
  const center = new Vector3();
  box.getCenter(center);
  geometry.boundingSphere = new Sphere(center, box.min.distanceTo(box.max) / 2);

  const applied = new Map<CityId, number>();

  const sliceList = Array.from(slices.values());

  function applySlice(slice: PuckSlice, next: number) {
    const dy = next * 0.001;
    const dz = next * PUCK_DROP;
    const updateRange = (start: number, count: number) => {
      const end = start + count;
      for (let i = start; i < end; i++) {
        const p3 = i * 3;
        positions[p3 + 1] = baseY[i]! + dy;
        positions[p3 + 2] = baseZ[i]! + dz;
      }
    };
    updateRange(slice.faceStart, slice.faceCount);
    updateRange(slice.edgeStart, slice.edgeCount);
    slice.box.min.y = slice.baseMinY + dy;
    slice.box.max.y = slice.baseMaxY + dy;
    slice.box.min.z = slice.baseMinZ + dz;
    slice.box.max.z = slice.baseMaxZ + dz;
  }

  function syncShifts(shifts: Partial<Record<CityId, number>>): boolean {
    let changed = false;
    for (const [city, prev] of applied) {
      const next = shifts[city] ?? 0;
      if (next === prev) continue;
      const slice = slices.get(city);
      if (slice) {
        applySlice(slice, next);
        changed = true;
      }
      if (next === 0) applied.delete(city);
      else applied.set(city, next);
    }
    for (const city of Object.keys(shifts) as CityId[]) {
      const next = shifts[city] ?? 0;
      if (next === (applied.get(city) ?? 0)) continue;
      const slice = slices.get(city);
      if (slice) {
        applySlice(slice, next);
        changed = true;
      }
      if (next === 0) applied.delete(city);
      else applied.set(city, next);
    }
    if (changed) posAttr.needsUpdate = true;
    return changed;
  }

  function testSlice(slice: PuckSlice, start: number, count: number, mesh: Object3D, raycaster: Raycaster, intersects: Intersection[]) {
    const end = start + count;
    for (let i = start; i < end; i += 3) {
      const a = i * 3;
      const b = a + 3;
      const c = a + 6;
      rcV0.set(positions[a]!, positions[a + 1]!, positions[a + 2]!);
      rcV1.set(positions[b]!, positions[b + 1]!, positions[b + 2]!);
      rcV2.set(positions[c]!, positions[c + 1]!, positions[c + 2]!);
      if (!rcLocalRay.intersectTriangle(rcV0, rcV1, rcV2, true, rcHitLocal)) continue;
      rcHitWorld.copy(rcHitLocal).applyMatrix4(mesh.matrixWorld);
      const distance = raycaster.ray.origin.distanceTo(rcHitWorld);
      if (distance < raycaster.near || distance > raycaster.far) continue;
      intersects.push({
        distance,
        point: rcHitWorld.clone(),
        faceIndex: i / 3,
        object: mesh,
      });
    }
  }

  // Per-city AABB culling skips >97% of puck triangles during pointermove raycasting.
  function raycast(mesh: Object3D, raycaster: Raycaster, intersects: Intersection[]) {
    rcInvMat.copy(mesh.matrixWorld).invert();
    rcLocalRay.copy(raycaster.ray).applyMatrix4(rcInvMat);
    if (!rcLocalRay.intersectsBox(box)) return;
    for (let s = 0; s < sliceList.length; s++) {
      const slice = sliceList[s]!;
      if (!rcLocalRay.intersectsBox(slice.box)) continue;
      testSlice(slice, slice.faceStart, slice.faceCount, mesh, raycaster, intersects);
      testSlice(slice, slice.edgeStart, slice.edgeCount, mesh, raycaster, intersects);
    }
  }

  return {
    geometry,
    cityAtFace: (faceIndex) => (faceIndex != null ? cityByFace[faceIndex] ?? null : null),
    syncShifts,
    raycast,
    dispose: () => geometry.dispose(),
  };
}
