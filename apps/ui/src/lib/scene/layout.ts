import type { CityId, PassportColor } from "@repo/game";
import { CITY_POS, SHEET_H, SHEET_W, zone } from "#lib/board/mapData.ts";
import type { Box, SheetPoint, ZoneId } from "#lib/board/mapData.ts";

/**
 * The desk in metres: x runs right, y up, z toward the seat. The map's centre is the origin.
 */
export const MAP_W = 0.96;
export const SHEET_SCALE = MAP_W / SHEET_W;
export const MAP_D = SHEET_H * SHEET_SCALE;

/** The map was put down without squaring it to the desk. */
export const MAP_YAW = 3.5;

const FOLD_RISE = 0.011;
const PAPER_LIFT = 0.0012;

/**
 * How far the paper stands off the desk at a point on the sheet. It was folded in four along its length and
 * once across, and the folds never flatten out again: ridges at the quarter lines, a valley down the middle.
 */
export function foldHeight(point: SheetPoint): number {
  const u = point.x / SHEET_W;
  const v = point.y / SHEET_H;
  const along = 1 - Math.abs(((u * 2) % 1) * 2 - 1);
  const across = 1 - Math.abs(v * 2 - 1);
  return PAPER_LIFT + FOLD_RISE * (0.72 * along + 0.28 * across);
}

const yaw = (MAP_YAW * Math.PI) / 180;
const cos = Math.cos(yaw);
const sin = Math.sin(yaw);

export type Spot = { x: number; y: number; z: number };

export function sheetToDesk(point: SheetPoint): Spot {
  const x = (point.x - SHEET_W / 2) * SHEET_SCALE;
  const z = (point.y - SHEET_H / 2) * SHEET_SCALE;
  return { x: x * cos + z * sin, y: foldHeight(point), z: -x * sin + z * cos };
}

export const SEATS: readonly PassportColor[] = ["black", "green", "pink", "white"];

/**
 * Where the agents in one city stand, by how many of them share it: offsets from the middle of the tile, in
 * sheet units. Four fit inside one tile, in two staggered rows so every head shows from the seat, and all of
 * them keep off the name plate along the tile's near edge.
 */
const STANDING: readonly (readonly SheetPoint[])[] = [
  [{ x: 0, y: -9 }],
  [
    { x: -12, y: -9 },
    { x: 12, y: -9 },
  ],
  [
    { x: -13, y: -17 },
    { x: 13, y: -17 },
    { x: 0, y: 1 },
  ],
  [
    { x: -17, y: -18 },
    { x: 7, y: -18 },
    { x: -7, y: 1 },
    { x: 17, y: 1 },
  ],
];

export function standingSpot(city: CityId, place: number, sharing: number): Spot {
  const at = CITY_POS[city];
  const offset = STANDING[sharing - 1]![place]!;
  return sheetToDesk({ x: at.x + offset.x, y: at.y + offset.y });
}

export const CAMERA = {
  fov: 24,
  home: { x: 0, y: 1.35, z: 1.055, tx: 0, ty: 0, tz: 0.08 },
};

/** A held card or open document is read at this distance from the lens, square to it. */
export const READING_DISTANCE = 0.42;

export const DESK = { width: 3.2, depth: 2.2 };

// The cup and the ashtray stand on the desk at the two ends of the sheet, their rims just over its edge, where
// the printed board keeps its own clutter and nothing is drawn underneath.
export const CUP = { ...sheetToDesk({ x: SHEET_W + 96, y: 250 }), turn: 2.2 };
export const ASHTRAY = sheetToDesk({ x: -92, y: 310 });
export const PENCIL = sheetToDesk({ x: 560, y: SHEET_H + 34 });

export const CARD_SIZE = { width: 0.07, height: 0.098 };

/** A flat thing lying on the folded sheet rests on the highest paper under it and is squared to the sheet. */
function lyingOn(box: Box): Spot & { ry: number } {
  const corners = [0, 1].flatMap((u) => [0, 1].map((v) => ({ x: box.x + box.width * u, y: box.y + box.height * v })));
  const middle = sheetToDesk({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  return { ...middle, y: Math.max(middle.y, ...corners.map(foldHeight)), ry: MAP_YAW };
}

const cardSpace = (id: ZoneId) => lyingOn(zone(id).box);

/** The Player deck and its discard lie on the two spaces the board prints for them. */
export const DECK = cardSpace("cardSpaceBottomLeft");
export const PILE = cardSpace("cardSpaceBottomRight");

export const PASSPORT = { width: 0.105, height: 0.148 };

/** Passports lie along the near edge of the desk, half out of frame, until someone throws one open. */
export function passportRest(index: number): Spot & { ry: number } {
  const spread = [-0.43, -0.3, -0.17, -0.04][index]!;
  const turn = [7, -4, 3, -6][index]!;
  return { x: spread, y: 0.0005, z: MAP_D / 2 + 0.2, ry: turn };
}
