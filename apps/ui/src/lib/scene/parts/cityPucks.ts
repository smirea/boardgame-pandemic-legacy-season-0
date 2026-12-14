import { pack } from "@repo/game";
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute } from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { mergeGeometries, mergeGroups } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { badgeShapes } from "#lib/board/cityBadge.ts";
import { CITY_POS, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
import { foldHeight, SHEET_SCALE } from "../layout.ts";

export function cityPucks() {
  const depth = 7;
  const bevel = 2;
  const loader = new SVGLoader();
  const dies = new Map(pack.regions.map(region => {
    const { path } = badgeShapes[region];
    const svg = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`);
    const [shape] = svg.paths[0]!.toShapes();
    if (!shape) throw new Error(`Missing badge shape for ${region}`);
    const die = new ExtrudeGeometry(shape, {
      depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3,
    });
    return [region, die] as const;
  }));

  // The front cap faces up after rotation. Sample the sheet itself so permanent marks stay on the face.
  const pieces = pack.cities.map(({ id, region }) => {
    const at = CITY_POS[id];
    const piece = new BufferGeometry().copy(dies.get(region)!);
    const positions = piece.getAttribute("position");
    const uv = piece.getAttribute("uv");
    const colors = [];
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      const inset = z >= 0 ? 0.94 : 1;
      uv.setXY(i, (at.x + x * inset) / SHEET_W, 1 - (at.y + y * inset) / SHEET_H);
      const shade = z >= 0 ? 0.32 : 1;
      colors.push(shade, shade, shade);
    }
    piece.setAttribute("color", new Float32BufferAttribute(colors, 3));
    piece.rotateX(Math.PI / 2);
    piece.translate(at.x - SHEET_W / 2, foldHeight(at) / SHEET_SCALE + depth, at.y - SHEET_H / 2);
    return piece;
  });
  const geometry = mergeGeometries(pieces);
  geometry.scale(SHEET_SCALE, SHEET_SCALE, SHEET_SCALE);
  // Batch all printed caps and all lit bevels into two draws.
  let offset = 0;
  for (const piece of pieces) {
    for (const group of piece.groups) geometry.addGroup(offset + group.start, group.count, group.materialIndex);
    offset += piece.getAttribute("position").count;
  }
  return mergeGroups(geometry);
}
