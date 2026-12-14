import { pack, type CityId } from "@repo/game";
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Sphere, Vector3 } from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { puckAtlas } from "#lib/board/mapTexture.ts";
import { badgeShapes } from "#lib/board/cityBadge.ts";
import { CITY_POS } from "#lib/board/mapData.ts";
import { PUCK_BEVEL, PUCK_DEPTH, PUCK_DROP, PUCK_HEIGHT, SHEET_SCALE, sheetToDesk } from "../layout.ts";

type PuckSlice = {
  faceStart: number;
  faceCount: number;
  edgeStart: number;
  edgeCount: number;
};

export type MergedCityPucks = {
  geometry: BufferGeometry;
  cityAtFace: (faceIndex: number | null | undefined) => CityId | null;
  syncShifts: (shifts: Partial<Record<CityId, number>>) => boolean;
  dispose: () => void;
};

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
      faceStart,
      faceCount: faceCursor - faceStart,
      edgeStart,
      edgeCount: edgeCursor - edgeStart,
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

  function applySlice(start: number, count: number, dy: number, dz: number) {
    const end = start + count;
    for (let i = start; i < end; i++) {
      const p3 = i * 3;
      positions[p3 + 1] = baseY[i]! + dy;
      positions[p3 + 2] = baseZ[i]! + dz;
    }
  }

  function syncShifts(shifts: Partial<Record<CityId, number>>): boolean {
    let changed = false;
    for (const [city, prev] of applied) {
      const next = shifts[city] ?? 0;
      if (next === prev) continue;
      const slice = slices.get(city);
      if (slice) {
        applySlice(slice.faceStart, slice.faceCount, next * 0.001, next * PUCK_DROP);
        applySlice(slice.edgeStart, slice.edgeCount, next * 0.001, next * PUCK_DROP);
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
        applySlice(slice.faceStart, slice.faceCount, next * 0.001, next * PUCK_DROP);
        applySlice(slice.edgeStart, slice.edgeCount, next * 0.001, next * PUCK_DROP);
        changed = true;
      }
      if (next === 0) applied.delete(city);
      else applied.set(city, next);
    }
    if (changed) posAttr.needsUpdate = true;
    return changed;
  }

  return {
    geometry,
    cityAtFace: (faceIndex) => (faceIndex != null ? cityByFace[faceIndex] ?? null : null),
    syncShifts,
    dispose: () => geometry.dispose(),
  };
}
