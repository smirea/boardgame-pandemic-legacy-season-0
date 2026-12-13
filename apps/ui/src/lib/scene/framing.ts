import { PerspectiveCamera, Vector3 } from "three";
import { CITY_POS, EDGE_SIGNS, ROUTE_LINES } from "#lib/board/mapData.ts";
import { PILES } from "./cardMoves.ts";
import { CAMERA, GAME_BOX, sheetToDesk } from "./layout.ts";

// Extremities of the playable sheet, including the raised lid and the bottom corner of the end pile.
const limits = [
  ...EDGE_SIGNS.map(({ at }) => sheetToDesk(at)),
  ...ROUTE_LINES.filter((line) => line.edge).map(({ points }) => sheetToDesk(points.at(-1)!)),
  sheetToDesk({ x: CITY_POS.leningrad.x, y: CITY_POS.leningrad.y - 84 }),
  sheetToDesk({ x: PILES.end.x - 48, y: PILES.end.y + 64 }),
  { x: GAME_BOX.x - 0.043, y: GAME_BOX.y + 0.021, z: GAME_BOX.z + 0.035 },
];

export function frameBoard(lens: PerspectiveCamera, width: number, height: number, rem: number) {
  // Fit the resting shot even when a resize catches the live camera mid-move.
  const { x, y, z, tx, ty, tz } = CAMERA.home;
  const rest = new PerspectiveCamera(lens.fov, width / height);
  rest.position.set(x, y, z);
  rest.lookAt(tx, ty, tz);
  rest.updateMatrixWorld();
  const point = new Vector3();
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const { x, y, z } of limits) {
    point.set(x, y, z).project(rest);
    left = Math.min(left, point.x * width / 2);
    right = Math.max(right, point.x * width / 2);
    top = Math.min(top, -point.y * height / 2);
    bottom = Math.max(bottom, -point.y * height / 2);
  }

  // Leave the orders, teammate portraits and hand outside the playable rectangle.
  const x0 = 0.25 * rem, x1 = width - 16.5 * rem;
  const y0 = 5.5 * rem, y1 = height - 11.625 * rem;
  const zoom = Math.max(0.01, Math.min(width / height * 0.57, 1.018,
    (x1 - x0) / (right - left), (y1 - y0) / (bottom - top)));
  const cx = Math.max(x0 - left * zoom, Math.min(x1 - right * zoom, width * 0.41));
  const cy = Math.max(y0 - top * zoom, Math.min(y1 - bottom * zoom, height * 0.452));
  lens.zoom = zoom;
  lens.setViewOffset(width, height, width / 2 - cx, height / 2 - cy, width, height);
}
