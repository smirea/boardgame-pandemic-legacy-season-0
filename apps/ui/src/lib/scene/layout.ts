import { pack, type CityId, type PassportColor } from "@repo/game";
import type { SeatCorner } from "@stefan.inc/boardgame-engine";
import { CITY_POS, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
import type { SheetPoint } from "#lib/board/mapData.ts";

/**
 * The desk in metres: x runs right, y up, z toward the seat. The map's centre is the origin.
 */
export const MAP_W = 0.99;
export const SHEET_SCALE = MAP_W / SHEET_W;
export const MAP_D = SHEET_H * SHEET_SCALE;

/** Subtle skew so the atlas feels hand-laid on the walnut desk while still filling nearly the entire viewport. */
export const MAP_YAW = 1.1;

const FOLD_RISE = 0.011;
const PAPER_LIFT = 0.0012;

/**
 * How far the paper stands off the desk at a point on the sheet. It was folded in four along its length and
 * once across, and the folds never flatten out again: ridges at the quarter lines, a valley down the middle.
 */
export function foldHeight(point: SheetPoint): number {
  const u = Math.max(0, Math.min(1, point.x / SHEET_W));
  const v = Math.max(0, Math.min(1, point.y / SHEET_H));
  const along = 1 - Math.abs(((u * 2) % 1) * 2 - 1);
  const across = 1 - Math.abs(v * 2 - 1);
  return PAPER_LIFT + FOLD_RISE * (0.72 * along + 0.28 * across);
}

const yaw = (MAP_YAW * Math.PI) / 180;
const cos = Math.cos(yaw);
const sin = Math.sin(yaw);

export type Spot = { x: number; y: number; z: number };
export type SheetPose = Spot & { rx: number; rz: number };

export function sheetToDesk(point: SheetPoint): Spot {
  const x = (point.x - SHEET_W / 2) * SHEET_SCALE;
  const z = (point.y - SHEET_H / 2) * SHEET_SCALE;
  return { x: x * cos + z * sin, y: foldHeight(point), z: -x * sin + z * cos };
}

/**
 * Computes a flat tile's resting height and local paper tilt (in radians, inside a group rotated by `MAP_YAW`)
 * so small 3D components hug the folded sheet without clipping over a quarter-fold ridge.
 */
export function tileOnSheet(center: SheetPoint, width: number, height: number): SheetPose {
  const halfW = width / 2;
  const halfH = height / 2;
  const worldW = width * SHEET_SCALE;
  const worldH = height * SHEET_SCALE;
  const hLeft = foldHeight({ x: center.x - halfW, y: center.y });
  const hRight = foldHeight({ x: center.x + halfW, y: center.y });
  const hTop = foldHeight({ x: center.x, y: center.y - halfH });
  const hBottom = foldHeight({ x: center.x, y: center.y + halfH });
  const rz = Math.atan2(hRight - hLeft, worldW);
  const rx = -Math.atan2(hBottom - hTop, worldH);
  // Lift cleanly past any fold crest passing under the tile's own rectangle.
  const samples = [-1, 0, 1].flatMap((u) =>
    [-1, 0, 1].map((v) => {
      const dx = u * halfW;
      const dy = v * halfH;
      const paper = foldHeight({ x: center.x + dx, y: center.y + dy });
      const planeOffset = dx * SHEET_SCALE * Math.sin(rz) - dy * SHEET_SCALE * Math.sin(rx);
      return paper - planeOffset;
    }),
  );
  const spot = sheetToDesk(center);
  return { x: spot.x, y: Math.max(...samples) + 0.0003, z: spot.z, rx, rz };
}

/**
 * Resting spot for a rigid prop (cup saucer, ashtray, pencil, card stack) sitting on or straddling the folded map.
 */
function propOnSheet(center: SheetPoint, halfWMetres: number, halfHMetres = halfWMetres): Spot {
  const halfW = halfWMetres / SHEET_SCALE;
  const halfH = halfHMetres / SHEET_SCALE;
  const samples = [-1, 0, 1].flatMap((u) =>
    [-1, 0, 1].map((v) => ({ x: center.x + u * halfW, y: center.y + v * halfH })),
  );
  const middle = sheetToDesk(center);
  const onSheet = samples.filter((s) => s.x >= 0 && s.x <= SHEET_W && s.y >= 0 && s.y <= SHEET_H);
  const y = onSheet.length > 0 ? Math.max(...onSheet.map(foldHeight)) + 0.0004 : 0.0005;
  return { x: middle.x, y, z: middle.z };
}

export const SEATS: readonly PassportColor[] = ["black", "green", "pink", "white"];

export type StandingPose = Spot & { ry: number; rz: number; scale: number };

/**
 * Fan-out arrangements when 1–4 transparent character cutouts share a city tile.
 * Co-located operatives sit cleanly on top of ONE unified multicolored shared stand positioned above the city nameplate.
 */
const STANDING_FAN: readonly (readonly { x: number; y: number; ry: number; rz: number; scale: number }[])[] = [
  [{ x: 0, y: -9, ry: 0, rz: 0, scale: 1 }],
  [
    { x: -7.5, y: -15.5, ry: -13, rz: 9, scale: 0.94 },
    { x: 7.5, y: -15.5, ry: 13, rz: -9, scale: 0.94 },
  ],
  [
    { x: -11.5, y: -16.5, ry: -19, rz: 14, scale: 0.88 },
    { x: 0, y: -22, ry: 0, rz: 0, scale: 0.88 },
    { x: 11.5, y: -16.5, ry: 19, rz: -14, scale: 0.88 },
  ],
  [
    { x: -11.5, y: -19, ry: -19, rz: 14, scale: 0.82 },
    { x: -4, y: -24, ry: -7, rz: 5, scale: 0.82 },
    { x: 4, y: -24, ry: 7, rz: -5, scale: 0.82 },
    { x: 11.5, y: -19, ry: 19, rz: -14, scale: 0.82 },
  ],
];

// Lift standing operatives northward only on monitored cities so crimson Surveillance Eyes stay unobstructed below
// without pushing unmonitored cities (e.g. Washington) into neighboring nameplates (e.g. New York).
function eyeLift(city: CityId): number {
  return pack.cityById[city].startingSurveillance > 0 ? -8 : 0;
}

export function sharedStandSpot(city: CityId, seatCount = 2): Spot {
  const at = CITY_POS[city];
  const liftY = (seatCount >= 4 ? -21.5 : seatCount === 3 ? -18.5 : -15.5) + eyeLift(city);
  return sheetToDesk({ x: at.x, y: at.y + liftY });
}

export function standingPose(city: CityId, place: number, sharing: number): StandingPose {
  const at = CITY_POS[city];
  const slot = STANDING_FAN[Math.max(0, Math.min(3, sharing - 1))]![Math.max(0, Math.min(3, place))]!;
  const spot = sheetToDesk({ x: at.x + slot.x, y: at.y + slot.y + eyeLift(city) });
  return { ...spot, ry: slot.ry, rz: slot.rz, scale: slot.scale };
}

export function standingSpot(city: CityId, place: number, sharing: number): Spot {
  const { x, y, z } = standingPose(city, place, sharing);
  return { x, y, z };
}

export const CAMERA = {
  fov: 24,
  home: { x: 0, y: 1.6, z: 0.44, tx: 0, ty: 0, tz: 0.008 },
};

/** A held card or open document is read at this distance from the lens, square to it. */
export const READING_DISTANCE = 0.42;

export const DESK = { width: 3.2, depth: 2.2 };

/** The twelve campaign months rendered as physical 3D tiles along the top-left Arctic margin (Prologue & 1962 omitted). */
export const CAMPAIGN_MONTHS = [
  { short: "JAN", name: "January", stars: 2 },
  { short: "FEB", name: "February", stars: 2 },
  { short: "MAR", name: "March", stars: 2 },
  { short: "APR", name: "April", stars: 2 },
  { short: "MAY", name: "May", stars: 3 },
  { short: "JUN", name: "June", stars: 3 },
  { short: "JUL", name: "July", stars: 3 },
  { short: "AUG", name: "August", stars: 3 },
  { short: "SEP", name: "September", stars: 3 },
  { short: "OCT", name: "October", stars: 3 },
  { short: "NOV", name: "November", stars: 3 },
  { short: "DEC", name: "December", stars: 3 },
] as const;

export const MONTH_TRACK = {
  originX: 34,
  originY: 26,
  cellW: 54,
  cellH: 46,
  gap: 4,
  thickness: 0.0024,
};

export function monthTileCenter(index: number): SheetPoint {
  return {
    x: MONTH_TRACK.originX + index * (MONTH_TRACK.cellW + MONTH_TRACK.gap) + MONTH_TRACK.cellW / 2,
    y: MONTH_TRACK.originY + MONTH_TRACK.cellH / 2,
  };
}

/** The six escalating Threat Level slots rendered as physical 3D medallions along the top-right Arctic corridor. */
export const THREAT_RATES = [2, 2, 2, 3, 3, 4] as const;

export const THREAT_TRACK = {
  firstSlotX: 1152,
  slotY: 49,
  pitch: 45,
  radius: 19.5,
  thickness: 0.0026,
};

export function threatSlotCenter(index: number): SheetPoint {
  return {
    x: THREAT_TRACK.firstSlotX + index * THREAT_TRACK.pitch,
    y: THREAT_TRACK.slotY,
  };
}

export function threatSlotPose(index: number): SheetPose {
  const diameter = THREAT_TRACK.radius * 2;
  return tileOnSheet(threatSlotCenter(index), diameter, diameter);
}

// Props sit strategically on open ocean margins so the atlas fills the frame without blocking cities, routes, passports, or corner HUDs.
export const CUP = { ...propOnSheet({ x: 1575, y: 555 }, 0.064), turn: 2.45 };
export const ASHTRAY = { ...propOnSheet({ x: 135, y: 585 }, 0.062), turn: -0.45 };

export const CARD_SIZE = { width: 0.07, height: 0.098 };

function cardOnEdge(center: SheetPoint, turnOffset: number): Spot & { ry: number } {
  const spot = propOnSheet(center, CARD_SIZE.width / 2, CARD_SIZE.height / 2);
  return { ...spot, ry: MAP_YAW + turnOffset };
}

/** Unmarked Player deck and discard sitting casually across the open Southern Indian Ocean, clear of the bottom hand dock and BR passports. */
export const DECK = cardOnEdge({ x: 1055, y: 735 }, -4);
export const PILE = cardOnEdge({ x: 1190, y: 740 }, 5);

export const PASSPORT = { width: 0.084, height: 0.118 };

/** Vertical pitch between stacked leather passport booklets so stacked covers cast crisp shadows with zero Z-fighting. */
export const PASSPORT_STACK_STEP = 0.0054;

/** Canonical corner assignment for the four seats matching `placeSeats(SEATS, "green")` clockwise around the desk. */
export const SEAT_DEFAULT_CORNER: Record<PassportColor, SeatCorner> = {
  black: "tr",
  green: "br",
  pink: "bl",
  white: "tl",
};

const CORNER_PASSPORT_ANCHOR: Record<
  SeatCorner,
  { cx: number; cy: number; ry: number; dx: number; dy: number; dry: number }
> = {
  tl: { cx: 285, cy: -56, ry: -86, dx: -18, dy: -4, dry: -6 },
  tr: { cx: 1315, cy: -56, ry: 86, dx: 18, dy: -4, dry: 6 },
  bl: { cx: 305, cy: 952, ry: 9, dx: -19, dy: 6, dry: 7 },
  br: { cx: 1235, cy: 952, ry: -9, dx: 19, dy: 6, dry: -7 },
};

/**
 * Resting pose for a passport booklet in a player's corner stack, slightly overlapping their side of the folded map.
 * `stackIndex` is 0 for the bottom booklet up to `stackTotal - 1` for the active top booklet.
 */
export function passportRestForCorner(
  corner: SeatCorner,
  stackIndex = 0,
  stackTotal = 1,
): Spot & { ry: number } {
  const anchor = CORNER_PASSPORT_ANCHOR[corner];
  const depthFromTop = Math.max(0, stackTotal - 1 - stackIndex);
  const center: SheetPoint = {
    x: anchor.cx + anchor.dx * depthFromTop,
    y: anchor.cy + anchor.dy * depthFromTop,
  };
  const ry = MAP_YAW + anchor.ry + anchor.dry * depthFromTop;
  const baseSpot = propOnSheet(center, PASSPORT.width * 0.45, PASSPORT.height * 0.45);
  // Passport.svelte pivots around its left spine (local x = 0), so offset back from the visual center.
  const theta = (ry * Math.PI) / 180;
  const originX = baseSpot.x - (PASSPORT.width / 2) * Math.cos(theta);
  const originZ = baseSpot.z + (PASSPORT.width / 2) * Math.sin(theta);
  return {
    x: originX,
    y: baseSpot.y + 0.0008 + stackIndex * PASSPORT_STACK_STEP,
    z: originZ,
    ry,
  };
}

/** Top passport resting pose for a seat index in `SEATS`, anchored on that seat's side of the map. */
export function passportRest(index: number, stackIndex = 0, stackTotal = 1): Spot & { ry: number } {
  const seat = SEATS[index] ?? "green";
  return passportRestForCorner(SEAT_DEFAULT_CORNER[seat], stackIndex, stackTotal);
}
