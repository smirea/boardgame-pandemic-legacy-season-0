import type { CityId } from "@repo/game";
import { PerspectiveCamera, Vector3 } from "three";
import { CITY_POS, CITY_RADIUS, cityLabel, EDGE_SIGNS, ROUTE_LINES } from "#lib/board/mapData.ts";
import { TOKEN_SIZE_REM } from "#lib/design/theme.ts";
import { PILES } from "./cardMoves.ts";
import { CAMERA, GAME_BOX, MONTH_TRACK, monthTileCenter, sheetToDesk, THREAT_TRACK, threatSlotCenter } from "./layout.ts";

// Important playable bounds; blank sheet margins and empty southern ocean may tuck under the HUD.
const horizontalLimits = [
  sheetToDesk({ x: MONTH_TRACK.originX, y: MONTH_TRACK.originY }),
  sheetToDesk({ x: threatSlotCenter(5).x + THREAT_TRACK.radius, y: THREAT_TRACK.slotY - THREAT_TRACK.radius }),
  ...EDGE_SIGNS.map(({ at }) => sheetToDesk(at)),
  ...ROUTE_LINES.filter((line) => line.edge).map(({ points }) => sheetToDesk(points.at(-1)!)),
  sheetToDesk({ x: CITY_POS.sydney.x + 36, y: CITY_POS.sydney.y }),
  sheetToDesk({ x: PILES.threat.x - PILES.threat.width / 2, y: PILES.threat.y + 58 }),
  sheetToDesk({ x: PILES.end.x - PILES.end.width / 2, y: PILES.end.y + 58 }),
  { x: GAME_BOX.x - 0.043, y: GAME_BOX.y + 0.021, z: GAME_BOX.z + 0.035 },
];

const topTeamLimits = [
  sheetToDesk({ x: CITY_POS.leningrad.x, y: CITY_POS.leningrad.y - 52 }),
  sheetToDesk({ x: monthTileCenter(11).x + MONTH_TRACK.cellW / 2, y: MONTH_TRACK.originY }),
];

const topEdgeLimits = [
  sheetToDesk({ x: MONTH_TRACK.originX, y: MONTH_TRACK.originY }),
  sheetToDesk({ x: threatSlotCenter(5).x + THREAT_TRACK.radius, y: THREAT_TRACK.slotY - THREAT_TRACK.radius }),
];

const bottomCardsLimits = [
  sheetToDesk({ x: CITY_POS.santiago.x, y: cityLabel("santiago").y + 26 }),
  sheetToDesk({ x: CITY_POS["buenos-aires"].x, y: cityLabel("buenos-aires").y + 26 }),
  sheetToDesk({ x: CITY_POS.johannesburg.x, y: cityLabel("johannesburg").y + 26 }),
  sheetToDesk({ x: PILES.first.x, y: PILES.first.y + 70 }),
  sheetToDesk({ x: PILES.end.x, y: PILES.end.y + 82 }),
];

const bottomEdgeLimits = [
  sheetToDesk({ x: PILES.threat.x, y: PILES.threat.y + 62 }),
  sheetToDesk({ x: PILES.threatDiscard.x, y: PILES.threatDiscard.y + 62 }),
  sheetToDesk({ x: CITY_POS.sydney.x, y: cityLabel("sydney").y + 26 }),
];

export type Clearances = { top: number; bottom: number; right: number; fullRows?: boolean };

export function frameBoard(lens: PerspectiveCamera, width: number, height: number, rem: number, city?: CityId, panels?: Clearances) {
  // Fit the resting shot even when a resize catches the live camera mid-move.
  const { x, y, z, tx, ty, tz } = CAMERA.home;
  const rest = new PerspectiveCamera(lens.fov, width / height);
  rest.position.set(x, y, z);
  rest.lookAt(tx, ty, tz);
  rest.updateMatrixWorld();
  const point = new Vector3();
  const project = (spot: { x: number; y: number; z: number }) => {
    point.set(spot.x, spot.y, spot.z).project(rest);
    return { x: (point.x * width) / 2, y: (-point.y * height) / 2 };
  };

  let left = Infinity, right = -Infinity;
  for (const spot of horizontalLimits) {
    const projected = project(spot);
    left = Math.min(left, projected.x);
    right = Math.max(right, projected.x);
  }
  const topTeam = Math.min(...topTeamLimits.map((spot) => project(spot).y));
  const topEdge = Math.min(...topEdgeLimits.map((spot) => project(spot).y));
  const bottomCards = Math.max(...bottomCardsLimits.map((spot) => project(spot).y));
  const bottomEdge = Math.max(...bottomEdgeLimits.map((spot) => project(spot).y));

  // Keep every important map feature clear of the persistent controls while letting empty regions fill the frame.
  const x0 = 0.25 * rem;
  const x1 = (panels?.right ?? width - 15.125 * rem) - x0;
  const yTopTeam = (panels?.top ?? 4.5 * rem) + 0.125 * rem;
  // A second row of seats reaches both corners, including the printed tracks.
  const yTopTools = panels?.fullRows ? yTopTeam : Math.min(yTopTeam, 3.25 * rem);
  const yBottomCards = (panels?.bottom ?? height - 10.125 * rem) - 0.125 * rem;
  const yBottomEdge = panels?.fullRows ? yBottomCards : Math.min(height - x0, yBottomCards + 1.75 * rem);
  const bounds = { width, height, spanX: x1 - x0, spanY: yBottomCards - yTopTeam, midX: (x0 + x1) / 2, midY: (yTopTeam + yBottomCards) / 2 };

  if (city) {
    const center = CITY_POS[city];
    const origin = project(sheetToDesk(center));
    // Frame the Atlanta routes out to Los Angeles, with room for the Toronto standee above its label.
    const east = project(sheetToDesk({ ...center, x: center.x + 280 }));
    const south = project(sheetToDesk({ ...center, y: center.y + 195 }));
    const zoom = Math.min((x1 - x0) / (east.x - origin.x), (yBottomCards - yTopTeam) / (south.y - origin.y)) / 2;
    return { ...bounds, zoom, cx: (x0 + x1) / 2 - origin.x * zoom, cy: (yTopTeam + yBottomCards) / 2 - origin.y * zoom };
  }

  const zoom = Math.max(
    0.01,
    Math.min(
      (x1 - x0) / (right - left),
      (yBottomCards - yTopTeam) / (bottomCards - topTeam),
      (yBottomEdge - yTopTools) / (bottomEdge - topEdge),
    ),
  );
  const cx = (x0 - left * zoom + x1 - right * zoom) / 2;
  const cyMin = Math.max(yTopTeam - topTeam * zoom, yTopTools - topEdge * zoom);
  const cyMax = Math.min(yBottomCards - bottomCards * zoom, yBottomEdge - bottomEdge * zoom);
  const cy = (cyMin + cyMax) / 2;
  // An aim bar can leave a much smaller map. Size the far edge's discs for a fingertip at full pinch.
  const north = CITY_POS.leningrad;
  const diameter = project(sheetToDesk({ ...north, x: north.x + 2 * CITY_RADIUS })).x - project(sheetToDesk(north)).x;
  const pinchZoom = Math.min(5, TOKEN_SIZE_REM.lg * rem / (diameter * zoom));
  return { ...bounds, zoom, cx, cy, pinchZoom };
}
