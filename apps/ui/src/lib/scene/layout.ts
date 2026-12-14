import type { CityId, PassportColor } from "@repo/game";
import { CITY_POS, CITY_RIM, EDGE_SIGNS, MAP_FRAME, SIGN_FACE, cityLabel, cityStickers, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
import type { SheetPoint } from "#lib/board/mapData.ts";

/**
 * The desk in metres: x runs right, y up, z toward the seat. The map's centre is the origin.
 */
export const MAP_W = 0.99;
export const SHEET_SCALE = MAP_W / SHEET_W;
export const MAP_D = SHEET_H * SHEET_SCALE;

/** Square to the viewport so the atlas fills as much of the laptop screen as possible without wasted corner margins. */
export const MAP_YAW = 0;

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

export function deskToSheet(x: number, z: number): SheetPoint {
  return {
    x: (x * cos - z * sin) / SHEET_SCALE + SHEET_W / 2,
    y: (x * sin + z * cos) / SHEET_SCALE + SHEET_H / 2,
  };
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

export const STANDEE = {
  feltRadius: 0.0086,
  feltHeight: 0.001,
  baseRadiusTop: 0.0074,
  baseRadiusBottom: 0.0084,
  baseHeight: 0.0034,
  cutoutW: 0.032,
  cutoutH: 0.039,
  cutoutTilt: -0.87,
} as const;

export function standeeCrownOffset(scale: number, hideBase: boolean, ryDeg = 0, rzDeg = 0): Spot {
  const baseTop = STANDEE.feltHeight + STANDEE.baseHeight + (hideBase ? 0.0018 : 0.001);
  const topY = hideBase ? STANDEE.cutoutH : STANDEE.cutoutH - 0.0012;
  const ly = baseTop + topY * Math.cos(STANDEE.cutoutTilt);
  const lz = topY * Math.sin(STANDEE.cutoutTilt);
  const ry = (ryDeg * Math.PI) / 180;
  const rz = (rzDeg * Math.PI) / 180;
  const x1 = lz * Math.sin(ry);
  const z1 = lz * Math.cos(ry);
  const x2 = x1 * Math.cos(rz) - ly * Math.sin(rz);
  const y2 = x1 * Math.sin(rz) + ly * Math.cos(rz);
  return { x: x2 * scale, y: y2 * scale, z: z1 * scale };
}

/**
 * Fan-out arrangements when 1–4 transparent character cutouts share a city tile.
 */
const STANDING_FAN: readonly (readonly { x: number; y: number; ry: number; rz: number; scale: number }[])[] = [
  [{ x: 0, y: 0, ry: 0, rz: 0, scale: 1 }],
  [
    { x: -18, y: 0, ry: -7, rz: 7, scale: 0.95 },
    { x: 18, y: 0, ry: 7, rz: -7, scale: 0.95 },
  ],
  [
    { x: -34, y: 1, ry: -9, rz: 9, scale: 0.91 },
    { x: 0, y: -4, ry: 0, rz: 0, scale: 0.91 },
    { x: 34, y: 1, ry: 9, rz: -9, scale: 0.91 },
  ],
  [
    { x: -48, y: 2, ry: -10, rz: 11, scale: 0.87 },
    { x: -16, y: -3, ry: -4, rz: 3.5, scale: 0.87 },
    { x: 16, y: -3, ry: 4, rz: -3.5, scale: 0.87 },
    { x: 48, y: 2, ry: 10, rz: -11, scale: 0.87 },
  ],
];

// The cutouts rise north of their feet. In tight gaps, fan them beside the
// medallion or away from the next city's nameplate.
const north = { x: 0, y: -30 };
const aboveName = { x: 0, y: -74 };
const standOffsets: Partial<Record<CityId, SheetPoint | "west" | "east">> = {
  atlanta: "west",
  havana: "east",
  "los-angeles": "east",
  "mexico-city": { x: -22, y: -31 },
  "new-york": { x: 50, y: 12 },
  "san-francisco": aboveName,
  washington: "west",
  bogota: "west",
  "buenos-aires": { x: -37, y: -31 },
  lima: { x: 0, y: -29 },
  "east-berlin": { x: -38, y: -20 },
  istanbul: { x: 52, y: -14 },
  kiev: { x: 20, y: -31 },
  leningrad: "west",
  madrid: { x: -12, y: -31 },
  paris: "west",
  prague: { x: -7, y: -29 },
  rome: { x: -42, y: 10 },
  warsaw: { x: 0, y: -28 },
  algiers: "west",
  cairo: "west",
  johannesburg: { x: 30, y: -30 },
  khartoum: { x: 8, y: -30 },
  lagos: { x: -10, y: -30 },
  baghdad: { x: 42, y: 28 },
  bangkok: { x: 17, y: -30 },
  bombay: north,
  calcutta: north,
  delhi: "west",
  hanoi: { x: 24, y: -36 },
  karachi: north,
  novosibirsk: { x: 8, y: -30 },
  peking: north,
  pyongyang: { x: 10, y: 65 },
  riyadh: "west",
  saigon: "west",
  shanghai: { x: 24, y: 46 },
  jakarta: { x: 39, y: -30 },
  osaka: { x: 44, y: 24 },
  sydney: { x: -44, y: -30 },
  tokyo: aboveName,
};

// Keep the inside edge of a side stand near its city as more players join.
const compactFan = [
  { reach: 36, spread: 1 },
  { reach: 44, spread: 0.66 },
  { reach: 47, spread: 0.5 },
  { reach: 49, spread: 0.4 },
];

type ObstacleBox = { x: number; y: number; halfW: number; halfH: number };

const standObstacles: readonly ObstacleBox[] = [
  ...EDGE_SIGNS.map(({ width, lines, at, align }) => {
    const halfW = width / 2;
    const halfH = (SIGN_FACE.size + SIGN_FACE.leading * (lines.length - 1) + SIGN_FACE.stroke) / 2;
    const x = align === "left" ? at.x + halfW : align === "right" ? at.x - halfW : at.x;
    return { x, y: at.y, halfW: halfW + 2, halfH: halfH + 2 };
  }),
  // Keep North American stands clear of MonthTrack + full late-game SupplyShelf banks.
  { x: 320.5, y: 72, halfW: 286.5, halfH: 36 },
  { x: 184, y: 123, halfW: 150, halfH: 15 },
  { x: 532.5, y: 123, halfW: 72.5, halfH: 15 },
];

const anchors = new Map<string, SheetPoint & { scale: number; spread: number }>();

export function standAnchor(city: CityId, count: number) {
  const key = city + ":" + count;
  const cached = anchors.get(key);
  if (cached) return cached;
  const at = CITY_POS[city];
  const placement = standOffsets[city] ?? north;
  const { reach, spread } = compactFan[Math.max(0, Math.min(compactFan.length - 1, count - 1))]!;
  const preferred = typeof placement === "string"
    ? { x: placement === "west" ? -reach : reach, y: 0 }
    : placement;
  const solo = count > 1 ? standAnchor(city, 1) : undefined;
  const nearby = (Object.keys(CITY_POS) as CityId[]).filter(id =>
    Math.hypot(CITY_POS[id].x - at.x, CITY_POS[id].y - at.y) < 220,
  ).map(id => {
    const marked = cityStickers(id, { target: true });
    return { id, center: CITY_POS[id], label: cityLabel(id), marked: [marked.label, ...marked.tags] };
  });
  const neighbors = nearby.filter(n => n.id !== city).map(n => n.center);
  let best = Infinity;
  let anchor;
  for (const scale of [0.8, 0.72, 0.65, 0.58, 0.52, 0.46, 0.42]) {
    const fan = spread * scale / 0.8;
    const halfW = 24 * scale + (count - 1) * 16 * fan;
    const halfH = 37 * scale;
    for (let dx = -84; dx <= 84; dx += 3) {
      for (let dy = -84; dy <= 96; dy += 3) {
        const x = at.x + dx;
        const baseY = at.y + dy;
        const y = baseY - 24 * scale;
        const distSelf = Math.hypot(dx, dy);
        const boxSelf = Math.hypot(x - at.x, y - at.y);
        let bisectorPenalty = 0;
        let pastNeighbor = false;
        for (const c of neighbors) {
          const distOther = Math.hypot(x - c.x, y - c.y);
          if (distOther < boxSelf - 6) {
            pastNeighbor = true;
            break;
          }
          if (distOther < boxSelf + 16) bisectorPenalty += (boxSelf + 16 - distOther) * 6;
        }
        if (pastNeighbor) continue;
        const soloPull = solo ? Math.hypot(x - solo.x, baseY - solo.y) * 0.45 : 0;
        let score = distSelf + Math.hypot(dx - preferred.x, dy - preferred.y) * 0.5 + soloPull + bisectorPenalty + (0.8 - scale) * 115;
        if (score >= best || x - halfW < MAP_FRAME.x || x + halfW > MAP_FRAME.x + MAP_FRAME.width ||
          y - halfH < MAP_FRAME.y || y + halfH > MAP_FRAME.y + MAP_FRAME.height) continue;
        if (standObstacles.some(b => Math.abs(x - b.x) < halfW + b.halfW && Math.abs(y - b.y) < halfH + b.halfH)) continue;
        if (nearby.some(({ center, label }) =>
          (Math.abs(x - label.x) < halfW + label.halfW + 2 && Math.abs(y - label.y) < halfH + label.halfH + 2) ||
          Math.hypot(Math.max(0, Math.abs(x - center.x) - halfW), Math.max(0, Math.abs(y - center.y) - halfH)) < CITY_RIM + 1,
        )) continue;
        for (const { marked } of nearby) {
          for (const box of marked) {
            if (Math.abs(x - box.x) < halfW + box.halfW + 1 && Math.abs(y - box.y) < halfH + box.halfH + 1) score += 90;
          }
        }
        if (score >= best) continue;
        best = score;
        anchor = { x, y: baseY, scale, spread: fan };
      }
    }
  }
  if (!anchor) throw new Error("No space for a stand at " + city);
  anchors.set(key, anchor);
  return anchor;
}

export function sharedStandSpot(city: CityId, seatCount = 2): Spot {
  const { x, y } = standAnchor(city, seatCount);
  return sheetToDesk({ x, y });
}

export function standingPose(city: CityId, place: number, sharing: number): StandingPose {
  const { x, y, scale, spread } = standAnchor(city, sharing);
  const slot = STANDING_FAN[Math.max(0, Math.min(3, sharing - 1))]![Math.max(0, Math.min(3, place))]!;
  const spot = sheetToDesk({ x: x + slot.x * spread, y: y + slot.y });
  return { ...spot, ry: slot.ry, rz: slot.rz, scale: slot.scale * scale };
}

export function standingSpot(city: CityId, place: number, sharing: number): Spot {
  const { x, y, z } = standingPose(city, place, sharing);
  return { x, y, z };
}

export const CAMERA = {
  fov: 16,
  home: { x: 0, y: 2.42, z: 0.56, tx: 0, ty: 0, tz: 0.008 },
};

/** A held card or open document is read at this distance from the lens, square to it. */
export const READING_DISTANCE = 0.63;

export const GAME_BOX = { x: -0.427, y: 0.021, z: 0.042 };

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
  originY: 36,
  cellW: 45,
  cellH: 34,
  gap: 3,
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
  firstSlotX: 1315,
  slotY: 56,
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

export const CUP = { ...propOnSheet({ x: 1555, y: 603 }, 0.064), turn: 2.45 };
export const ASHTRAY = { ...propOnSheet({ x: 156, y: 682 }, 0.062), turn: -1.18 };

export const CARD_SIZE = { width: 0.07, height: 0.098 };

function cardOnEdge(center: SheetPoint, turnOffset: number): Spot & { ry: number } {
  const spot = propOnSheet(center, CARD_SIZE.width / 2, CARD_SIZE.height / 2);
  return { ...spot, ry: MAP_YAW + turnOffset };
}

export const DECK = cardOnEdge({ x: 1090, y: 694 }, -7);
export const PILE = cardOnEdge({ x: 1226, y: 704 }, 5);

export const PASSPORT = { width: 0.084, height: 0.118 };
