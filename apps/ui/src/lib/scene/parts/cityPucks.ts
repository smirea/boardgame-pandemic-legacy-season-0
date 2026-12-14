import { pack } from "@repo/game";
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute } from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { puckAtlas } from "#lib/board/mapTexture.ts";
import { badgeShapes } from "#lib/board/cityBadge.ts";
import { CITY_POS } from "#lib/board/mapData.ts";
import { PUCK_BEVEL, PUCK_DEPTH, PUCK_HEIGHT, SHEET_SCALE, sheetToDesk } from "../layout.ts";

export function cityPucks() {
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

  const pieces = pack.cities.map(({ id, region }, index) => {
    const at = puckAtlas.center(index);
    const piece = new BufferGeometry().copy(dies.get(region)!);
    const positions = piece.getAttribute("position");
    const uv = piece.getAttribute("uv");
    const colors = [];
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      const side = positions.getY(i) <= PUCK_DEPTH;
      const inset = side ? 0.94 : 1;
      uv.setXY(i, (at.x + x * inset) / puckAtlas.width, 1 - (at.y + z * inset) / puckAtlas.height);
      const shade = side ? 0.32 : 1;
      colors.push(shade, shade, shade);
    }
    piece.setAttribute("color", new Float32BufferAttribute(colors, 3));
    piece.scale(SHEET_SCALE, SHEET_SCALE, SHEET_SCALE);
    return { id, geometry: piece, spot: sheetToDesk(CITY_POS[id]) };
  });
  for (const die of dies.values()) die.dispose();
  return pieces;
}
