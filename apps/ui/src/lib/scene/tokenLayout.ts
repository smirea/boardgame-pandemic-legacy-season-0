import { pack, type CityId } from "@repo/game";
import { CITY_POS, CITY_RIM, REGION_LABELS, ROUTE_LINES, SIGN_FACE, cityLabel, mapPrints, EDGE_SIGNS, MAP_FRAME, type SheetPoint } from "#lib/board/mapData.ts";
import type { MapStickerState } from "#lib/board/mapTexture.ts";
import { inTray, KREMLIN_TOWERS, type SupplyGroup } from "./supplyShelf.ts";
import { PILES, RESERVE, type BoardCityPieces } from "./board.ts";
import { CAMERA, deskToSheet, foldHeight, CAMPAIGN_MONTHS, MONTH_TRACK, monthTileCenter, standAnchor, THREAT_RATES, THREAT_TRACK } from "./layout.ts";

type Footprint = SheetPoint & { halfW: number; halfH: number; city?: CityId; van?: boolean; stand?: boolean; weight?: number; printed?: boolean; tag?: boolean };
type Kind = "agent" | "pursuit" | "van" | "eyes" | "safehouse";
type Offset = readonly [x: number, y: number];

type Crossing = {
  sx: number;
  sy: number;
  dx: number;
  dy: number;
  adx: number;
  ady: number;
  mx: number;
  my: number;
  halfSpanX: number;
  halfSpanY: number;
  lenPad: number;
};

type Candidate = { dx: number; dy: number; dist: number };
type AgentPattern = { offsets: readonly { r: number; da: number; rot: number }[]; penalty: number };

const camera = deskToSheet(CAMERA.home.x, CAMERA.home.z);
const houseHeight = 0.024 * 1.07;
// RoofSlate peaks at 1.015 in the source model. Only the brass finial reaches 1.2.
const ridgeHeight = houseHeight * (1.015 / 1.2);
const vanShift = -5;
const foldPoint: SheetPoint = { x: 0, y: 0 };

const print: Footprint[] = pack.cities.map(({ id }) => ({
  ...CITY_POS[id], city: id, halfW: CITY_RIM, halfH: CITY_RIM,
}));

// Project the token rectangle onto the normal of each printed run as well as the sheet axes.
function makeCrossing(start: SheetPoint, end: SheetPoint, padding: number): Crossing {
  const dx = end.x - start.x, dy = end.y - start.y;
  const adx = Math.abs(dx), ady = Math.abs(dy);
  const length = Math.hypot(dx, dy);
  return {
    sx: start.x,
    sy: start.y,
    dx,
    dy,
    adx,
    ady,
    mx: (start.x + end.x) / 2,
    my: (start.y + end.y) / 2,
    halfSpanX: adx / 2 + padding,
    halfSpanY: ady / 2 + padding,
    lenPad: length * padding,
  };
}

function crosses(c: Crossing, x: number, y: number, halfW: number, halfH: number): boolean {
  return Math.abs(x - c.mx) < halfW + c.halfSpanX &&
    Math.abs(y - c.my) < halfH + c.halfSpanY &&
    Math.abs((x - c.sx) * c.dy - (y - c.sy) * c.dx) < halfW * c.ady + halfH * c.adx + c.lenPad;
}

const crossings: Crossing[] = EDGE_SIGNS.map(({ width, lines, at, align, angle }) => {
  const radians = angle * Math.PI / 180;
  const start = align === "left" ? 0 : align === "right" ? -width : -width / 2;
  const along = (offset: number) => ({ x: at.x + offset * Math.cos(radians), y: at.y + offset * Math.sin(radians) });
  const height = SIGN_FACE.size + SIGN_FACE.leading * (lines.length - 1) + SIGN_FACE.stroke;
  return makeCrossing(along(start), along(start + width), height / 2 + 3);
});
for (const { a, edge, points } of ROUTE_LINES) {
  if (!edge) continue;
  crossings.push(makeCrossing(CITY_POS[a], points[0]!, 4));
  for (let i = 1; i < points.length; i++) crossings.push(makeCrossing(points[i - 1]!, points[i]!, 4));
}
const citySpokes = new Map<CityId, number[]>();
for (const { id, connections } of pack.cities) {
  const a = CITY_POS[id];
  citySpokes.set(id, connections.map((other) => {
    const b = CITY_POS[other];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return Math.abs(dx) > 900 ? Math.atan2(dy, dx > 0 ? -1 : 1) : Math.atan2(dy, dx);
  }));
}
for (const { id, box } of REGION_LABELS) {
  if (id !== "pacific-rim") continue;
  print.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, halfW: box.width / 2, halfH: box.height / 2, printed: true });
}
const months = (CAMPAIGN_MONTHS.length - 1) / 2;
const threatSpan = (THREAT_RATES.length - 1) * THREAT_TRACK.pitch;
print.push(
  { ...KREMLIN_TOWERS, printed: true },
  { x: PILES.player.x, y: PILES.player.y, halfW: 46, halfH: 62, printed: true },
  { x: PILES.playerDiscard.x, y: PILES.playerDiscard.y, halfW: 46, halfH: 62, printed: true },
  { x: PILES.first.x, y: PILES.first.y, halfW: 51, halfH: 68, printed: true },
  ...[PILES.threat, PILES.threatDiscard].map(({ x, y, width }) => ({
    x, y, halfW: width / 2 + 4, halfH: width * 5 / 14 + 4, printed: true,
  })),
  { ...monthTileCenter(months), halfW: (MONTH_TRACK.cellW + MONTH_TRACK.gap) * CAMPAIGN_MONTHS.length / 2, halfH: MONTH_TRACK.cellH / 2 },
  { x: THREAT_TRACK.firstSlotX + threatSpan / 2, y: THREAT_TRACK.slotY, halfW: threatSpan / 2 + THREAT_TRACK.radius, halfH: THREAT_TRACK.radius },
  { x: RESERVE.x, y: RESERVE.y, halfW: 88, halfH: 20, printed: true },
);

const offsets: Offset[] = [
  [38, 0], [46, 0], [51, -6], [48, 4], [54, 1], [59, 1], [75, -4],
  [30, -26], [49, -25], [41, -35], [53, -34], [33, -49], [57, -48],
  [49, -32], [76, 26], [55, 22], [52, 51], [32, 61], [32, 64], [43, -70],
];
const slots: Offset[] = [[0, -34], [-12, -30], [12, -30], [0, 58], [0, -56], [0, -68], [0, 70]];
for (const [x, y] of offsets) slots.push([-x, y], [x, y]);
for (const x of [-56, -48, -44, -40, -24, 0, 24, 40, 44, 48, 56]) {
  for (const y of [-64, -54, -42, -32, -16, -8, 0, 8, 16, 32, 42, 54, 64]) slots.push([x, y]);
}

function compileCandidates(raw: readonly Offset[]) {
  const seen = new Set<number>();
  const list: Candidate[] = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxDist = 0;
  for (const [dx, dy] of raw) {
    const key = ((dx + 512) << 12) | (dy + 512);
    if (seen.has(key)) continue;
    seen.add(key);
    const dist = Math.hypot(dx, dy);
    list.push({ dx, dy, dist });
    if (dx < minX) minX = dx;
    if (dx > maxX) maxX = dx;
    if (dy < minY) minY = dy;
    if (dy > maxY) maxY = dy;
    if (dist > maxDist) maxDist = dist;
  }
  return { list, minX, maxX, minY, maxY, maxDist };
}

const rawParking: Offset[] = [...slots];
for (let x = -64; x <= 64; x += 4) {
  for (let y = -64; y <= 64; y += 2) {
    if (Math.abs(x) >= 44 || Math.abs(y) >= 34) rawParking.push([x, y]);
  }
}

const parkingPool = compileCandidates(rawParking);
// The gaps beside the print in Rome, Istanbul and Paris fall between parking grid points.
const housePool = compileCandidates([...rawParking, [-42, -19], [36, -12], [36, 6], [32, 6]]);

const AGENT_PATTERNS_1: readonly AgentPattern[] = [
  { offsets: [{ r: 13.5, da: 0, rot: 0 }], penalty: 0 },
  { offsets: [{ r: 18, da: 0, rot: 0 }], penalty: 220 },
  { offsets: [{ r: 23, da: 0, rot: 0 }], penalty: 500 },
];
const AGENT_PATTERNS_2: readonly AgentPattern[] = [
  { offsets: [{ r: 14.5, da: -0.34, rot: -0.18 }, { r: 14.5, da: 0.34, rot: 0.2 }], penalty: 0 },
  { offsets: [{ r: 18.5, da: -0.3, rot: -0.18 }, { r: 18.5, da: 0.3, rot: 0.2 }], penalty: 220 },
  { offsets: [{ r: 23.5, da: -0.27, rot: -0.18 }, { r: 23.5, da: 0.27, rot: 0.2 }], penalty: 500 },
];
const AGENT_PATTERNS_3: readonly AgentPattern[] = [
  // Primary: smooth rim-hugging arc directly around the city circle.
  { offsets: [{ r: 15.5, da: -0.62, rot: -0.24 }, { r: 15.5, da: 0, rot: 0.04 }, { r: 15.5, da: 0.62, rot: 0.22 }], penalty: 0 },
  // Compact rim wedge: two inner pawns hug the rim, third nestles behind them for narrow side gaps.
  { offsets: [{ r: 14, da: -0.36, rot: -0.2 }, { r: 14, da: 0.36, rot: 0.2 }, { r: 24, da: 0, rot: 0.04 }], penalty: 18 },
  { offsets: [{ r: 19.5, da: -0.56, rot: -0.24 }, { r: 19.5, da: 0, rot: 0.04 }, { r: 19.5, da: 0.56, rot: 0.22 }], penalty: 240 },
  // Outer rim wedge for tight coastal gaps where an edge route clips the inner rim.
  { offsets: [{ r: 18.5, da: -0.3, rot: -0.2 }, { r: 18.5, da: 0.3, rot: 0.2 }, { r: 29, da: 0, rot: 0.04 }], penalty: 260 },
  { offsets: [{ r: 24.5, da: -0.5, rot: -0.24 }, { r: 24.5, da: 0, rot: 0.04 }, { r: 24.5, da: 0.5, rot: 0.22 }], penalty: 520 },
];

export function tokenLayout(pieces: readonly BoardCityPieces[], stickers?: MapStickerState, shelf: readonly SupplyGroup[] = []) {
  const taken: Footprint[] = [...print, ...shelf.filter(group => !inTray(group.item)).map(group => ({ ...group, printed: true }))];
  const prints = mapPrints(stickers);
  for (const { id } of pack.cities) {
    const { label, exposed, center, tags, house, counter } = prints[id];
    taken.push({ ...label, halfW: Math.max(label.halfW + 2, pack.cityById[id].name.length * 5 + 11), halfH: 12, printed: true });
    for (const mark of [exposed, center, house, counter]) {
      if (mark) taken.push({ ...mark, weight: 40 });
    }
    for (const tag of tags) {
      taken.push({ ...tag, tag: true, weight: 80 });
    }
  }
  const reservedHouses = new Map<CityId, SheetPoint & { size: number }>();
  for (const item of pieces) {
    const { city, pawns } = item;
    if (pawns) {
      const stand = standAnchor(city, pawns);
      taken.push({
        x: stand.x, y: stand.y - 30 * stand.scale,
        halfW: 26 * stand.scale + (pawns - 1) * stand.step / 2,
        halfH: 34 * stand.scale, stand: true, weight: 10,
      });
    }
  }

  // Work in sheet coordinates so a camera move never changes a token's destination.
  function reserve(city: CityId, preferred: Offset, halfW: number, halfH: number, shiftX: number, shiftY: number, kind?: Kind | "pair", size = 1, clearObstacles = true) {
    const at = CITY_POS[city];
    const isAgentOrPursuit = kind === "agent" || kind === "pursuit";
    const label = isAgentOrPursuit ? cityLabel(city, stickers?.[city]) : undefined;
    const labelSpan = isAgentOrPursuit ? halfW + pack.cityById[city].name.length * 5 : 0;
    const labelDir = label ? label.y - at.y : 0;
    // Checking both ends keeps the whole row on its own side of every city bisector.
    const van = kind === "van" || kind === "pair";
    const isSafehouse = kind === "safehouse";
    let c0x = 0, c0y = 0, c1x = 0, c1y = 0;
    let twoCenters = false;
    if (kind === "pair") {
      c0y = -halfH / 2 - shiftY;
      c1y = halfH / 2 - shiftY;
      twoCenters = true;
    } else if (kind === "eyes" && halfW > 10) {
      c0x = 10 - halfW;
      c1x = halfW - 10;
      twoCenters = true;
    } else if (isSafehouse) {
      c1x = -shiftX;
      c1y = -shiftY;
      twoCenters = true;
    } else if (van) {
      c0y = -shiftY;
    }
    const proximityWeight = van ? 120 : kind ? 32 : 16;
    let best = Infinity;
    let choice: Footprint | undefined;
    const pool = isSafehouse ? housePool : parkingPool;
    const candidates = pool.list;
    const margin = van ? 4 : isSafehouse ? 2 : 0;
    const prefDx = preferred[0], prefDy = preferred[1];
    const prefDist = Math.hypot(prefDx, prefDy);

    // Pre-filter obstacles and edge crossings to the city's candidate bounding region.
    const minX = at.x + Math.min(prefDx, pool.minX);
    const maxX = at.x + Math.max(prefDx, pool.maxX);
    const minY = at.y + Math.min(prefDy, pool.minY);
    const maxY = at.y + Math.max(prefDy, pool.maxY);

    const localCrossings: Crossing[] = [];
    for (let i = 0; i < crossings.length; i++) {
      const c = crossings[i]!;
      if (c.mx + c.halfSpanX + halfW > minX && c.mx - c.halfSpanX - halfW < maxX &&
          c.my + c.halfSpanY + halfH > minY && c.my - c.halfSpanY - halfH < maxY) {
        localCrossings.push(c);
      }
    }

    const maxCenterOffset = Math.max(
      Math.hypot(c0x, c0y),
      twoCenters ? Math.hypot(c1x, c1y) : 0,
      isSafehouse ? Math.hypot(shiftX, shiftY) + 80 : 0,
    );
    const maxReach = 2 * (Math.max(prefDist, pool.maxDist) + maxCenterOffset) + Math.max(margin, 16) + CITY_RIM + Math.max(halfW, halfH) + 4;
    const maxReachSq = maxReach * maxReach;
    const houseVanPadX = isSafehouse && clearObstacles ? Math.abs(shiftX) + 20 * size : 0;
    const houseVanPadY = isSafehouse && clearObstacles ? Math.abs(shiftY) + Math.abs(vanShift) + 18 * size : 0;
    const boxMinX = minX - Math.max(halfW, houseVanPadX);
    const boxMaxX = maxX + Math.max(halfW, houseVanPadX);
    const boxMinY = minY - Math.max(halfH, houseVanPadY);
    const boxMaxY = maxY + Math.max(halfH, houseVanPadY);

    const localTaken: Footprint[] = [];
    for (let i = 0; i < taken.length; i++) {
      const other = taken[i]!;
      if (other.city) {
        const odx = other.x - at.x, ody = other.y - at.y;
        if (odx * odx + ody * ody <= maxReachSq) localTaken.push(other);
      } else if (other.x + other.halfW > boxMinX && other.x - other.halfW < boxMaxX &&
                 other.y + other.halfH > boxMinY && other.y - other.halfH < boxMaxY) {
        localTaken.push(other);
      }
    }

    const houses = van && reservedHouses.size > 0 ? Array.from(reservedHouses.values()) : undefined;
    const frameRight = MAP_FRAME.x + MAP_FRAME.width;
    const frameBottom = MAP_FRAME.y + MAP_FRAME.height;
    const ridge = isSafehouse ? ridgeHeight * size : 0;
    const localCrossingCount = localCrossings.length;
    const localTakenCount = localTaken.length;

    candidate: for (let ci = -1; ci < candidates.length; ci++) {
      let dx: number, dy: number, distanceToCity: number;
      if (ci === -1) {
        dx = prefDx;
        dy = prefDy;
        distanceToCity = prefDist;
      } else {
        const cand = candidates[ci]!;
        dx = cand.dx;
        dy = cand.dy;
        distanceToCity = cand.dist;
      }
      const x = at.x + dx, y = at.y + dy;
      if (x - halfW < MAP_FRAME.x || x + halfW > frameRight ||
          y - halfH < MAP_FRAME.y || y + halfH > frameBottom) continue;
      // Prefer a compact group. Penalize overlap and crossing the midpoint to a different city.
      if (distanceToCity >= best) continue;
      const dpx = dx - prefDx, dpy = dy - prefDy;
      let score = Math.sqrt(dpx * dpx + dpy * dpy) + distanceToCity;
      // If forced beyond the name, leave room beside the threat for a surveillance row.
      if (label && Math.abs(x - label.x) < labelSpan && (y - label.y) * labelDir > 0) {
        score += distanceToCity * 1.5 + Math.max(0, 32 - Math.abs(dx)) * 4;
      }
      if (score >= best) continue;
      for (let i = 0; i < localCrossingCount; i++) {
        if (crosses(localCrossings[i]!, x, y, halfW, halfH)) continue candidate;
      }
      if (isSafehouse) {
        const bx = x - shiftX, by = y - shiftY;
        foldPoint.x = bx;
        foldPoint.y = by;
        const scale = ridge / (CAMERA.home.y - foldHeight(foldPoint) - ridge);
        c0x = (bx - camera.x) * scale - shiftX;
        c0y = (by - camera.y) * scale - shiftY;
      }
      if (houses) {
        for (let i = 0; i < houses.length; i++) {
          const house = houses[i]!;
          if (Math.abs(x - house.x) < halfW + 20 * house.size &&
              Math.abs(y - vanShift - house.y) < halfH + 18 * house.size) continue candidate;
        }
      }
      const cdx0 = dx + c0x, cdy0 = dy + c0y;
      const d0 = Math.sqrt(cdx0 * cdx0 + cdy0 * cdy0);
      const d0MarginSq = (d0 + margin) * (d0 + margin);
      const d0Clear = d0 + 16;
      const d0ClearSq = d0Clear * d0Clear;
      let d1 = 0, d1MarginSq = 0, d1Clear = 0, d1ClearSq = 0;
      if (twoCenters) {
        const cdx1 = dx + c1x, cdy1 = dy + c1y;
        d1 = Math.sqrt(cdx1 * cdx1 + cdy1 * cdy1);
        d1MarginSq = (d1 + margin) * (d1 + margin);
        d1Clear = d1 + 16;
        d1ClearSq = d1Clear * d1Clear;
      }
      const rimLimitSq = (CITY_RIM - 1e-6) * (CITY_RIM - 1e-6);
      for (let i = 0; i < localTakenCount; i++) {
        const other = localTaken[i]!;
        if (isSafehouse && clearObstacles && other.van &&
          Math.abs(other.x - x + shiftX) < other.halfW + 20 * size &&
          Math.abs(other.y - vanShift - y + shiftY) < other.halfH + 18 * size) continue candidate;
        const w = halfW + other.halfW - Math.abs(other.x - x);
        const h = halfH + other.halfH - Math.abs(other.y - y);
        if (w > 0 && h > 0) {
          if (other.printed || (clearObstacles && (other.tag || (isSafehouse && other.stand)))) continue candidate;
          if (other.city) {
            // A token can use the corners of the rim's bounding box.
            const nearestX = Math.max(0, Math.abs(other.x - x) - halfW);
            const nearestY = Math.max(0, Math.abs(other.y - y) - halfH);
            if (nearestX * nearestX + nearestY * nearestY < rimLimitSq) continue candidate;
          } else score += w * h * (other.weight ?? 1);
        }
        if (other.city && other.city !== city) {
          const ux0 = other.x - x - c0x;
          const uy0 = other.y - y - c0y;
          const distSq0 = ux0 * ux0 + uy0 * uy0;
          if (distSq0 < d0MarginSq) continue candidate;
          if (distSq0 < d0ClearSq) score += proximityWeight * (d0Clear - Math.sqrt(distSq0));
          if (twoCenters) {
            const ux1 = other.x - x - c1x;
            const uy1 = other.y - y - c1y;
            const distSq1 = ux1 * ux1 + uy1 * uy1;
            if (distSq1 < d1MarginSq) continue candidate;
            if (distSq1 < d1ClearSq) score += proximityWeight * (d1Clear - Math.sqrt(distSq1));
          }
        }
        if (score >= best) break;
      }
      if (score < best) {
        choice = { x, y, halfW, halfH, van, weight: van ? 10 : 3 };
        best = score;
        if (score === distanceToCity) break;
      }
    }
    if (!choice) return;
    taken.push(choice);
    return { x: choice.x - shiftX, y: choice.y - shiftY };
  }

  function slot(city: CityId, preferred: Offset, halfW: number, halfH: number, shiftX = 0, shiftY = 0, kind?: Kind) {
    const choice = reserve(city, preferred, halfW, halfH, shiftX, shiftY, kind)
      ?? reserve(city, preferred, halfW, halfH, shiftX, shiftY, kind, 1, false);
    if (!choice) throw new Error("No space on the map for a token at " + city);
    return choice;
  }

  function placeEyes(city: CityId, count: number, y: number) {
    const row = reserve(city, [0, y], count * 10, 10, 0, 0, "eyes");
    return Array.from({ length: count }, (_, i) => {
      const dx = (i - (count - 1) / 2) * 20;
      return row ? { x: row.x + dx, y: row.y } : slot(city, [dx, y], 10, 10, 0, 0, "eyes");
    });
  }

  function parkVans(city: CityId, count: number) {
    const halfHeight = 15;
    const pair = count > 1 && reserve(city, [-49, -15], 25, halfHeight * 2, 0, vanShift, "pair");
    function park() {
      for (const size of [1, 0.9, 0.8, 0.7, 0.6]) {
        const spot = reserve(city, [54, -8], 25 * size, halfHeight * size, 0, vanShift * size, "van");
        if (spot) return { ...spot, size };
      }
      return { ...slot(city, [54, -8], 15, 9, 0, vanShift * 0.6, "van"), size: 0.6 };
    }
    const hasHouse = pieces.some(item => item.city === city && item.safehouse);
    return Array.from({ length: count }, (_, i) => {
      if (pair && i < 2) return { x: pair.x, y: pair.y + (i === 0 ? -halfHeight : halfHeight) };
      const van = park();
      if (!hasHouse || i < 4 || reservedHouses.has(city)) return van;

      // A fifth or later van can take the last house slot. Only repark the van that closes it.
      if (fitHouse(city, 0.5)) {
        taken.pop();
        return van;
      }
      taken.pop();
      const house = fitHouse(city, 0.5);
      if (house) reservedHouses.set(city, house);
      return park();
    });
  }

  function fitHouse(city: CityId, size: number, clearObstacles = true) {
    const height = houseHeight * size;
    const scale = height / (CAMERA.home.y - height);
    const dx = (CITY_POS[city].x - camera.x) * scale / 2;
    const dy = (CITY_POS[city].y - camera.y) * scale / 2;
    const halfW = 20 * size + Math.abs(dx);
    const spot = reserve(city, [-CITY_RIM - halfW, 0], halfW, 18 * size + Math.abs(dy), dx, dy, "safehouse", size, clearObstacles);
    if (spot) return { ...spot, size };
  }

  function safehouse(city: CityId) {
    const reserved = reservedHouses.get(city);
    if (reserved) return reserved;
    for (const size of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) {
      const spot = fitHouse(city, size);
      if (spot) return spot;
    }
    // A crowded city can leave even the smallest house needing the least-overlap slot.
    const crowded = fitHouse(city, 0.5, false);
    if (!crowded) throw new Error("No space on the map for a safehouse at " + city);
    return crowded;
  }

  function placeAgents(city: CityId, count: number) {
    const at = CITY_POS[city];
    const spokes = citySpokes.get(city) ?? [];
    const halfW = 8;
    const halfH = 9;
    const shiftY = -2;
    const patterns = count === 1 ? AGENT_PATTERNS_1 : count === 2 ? AGENT_PATTERNS_2 : AGENT_PATTERNS_3;

    const maxR = CITY_RIM + 29;
    const minX = at.x - maxR - halfW;
    const maxX = at.x + maxR + halfW;
    const minY = at.y - maxR + shiftY - halfH;
    const maxY = at.y + maxR + shiftY + halfH;
    const localCrossings: Crossing[] = [];
    for (let i = 0; i < crossings.length; i++) {
      const c = crossings[i]!;
      if (c.mx + c.halfSpanX > minX && c.mx - c.halfSpanX < maxX &&
          c.my + c.halfSpanY > minY && c.my - c.halfSpanY < maxY) {
        localCrossings.push(c);
      }
    }
    const cityBound = maxR + Math.max(80, maxR + 14, CITY_RIM + halfW + 5) + 2;
    const localTaken: Footprint[] = [];
    for (let i = 0; i < taken.length; i++) {
      const other = taken[i]!;
      if (other.city === city) continue;
      if (other.city) {
        if (Math.abs(other.x - at.x) <= cityBound && Math.abs(other.y - at.y) <= cityBound) {
          localTaken.push(other);
        }
      } else if (other.x + other.halfW > minX && other.x - other.halfW < maxX &&
                 other.y + other.halfH > minY && other.y - other.halfH < maxY) {
        localTaken.push(other);
      }
    }

    const frameRight = MAP_FRAME.x + MAP_FRAME.width;
    const frameBottom = MAP_FRAME.y + MAP_FRAME.height;
    const localCrossingCount = localCrossings.length;
    const localTakenCount = localTaken.length;
    const spokeCount = spokes.length;
    const scratchX = [0, 0, 0];
    const scratchY = [0, 0, 0];

    let bestScore = Infinity;
    let bestPawns: { x: number; y: number; rot: number }[] | undefined;

    for (const pattern of patterns) {
      if (pattern.penalty >= bestScore) continue;
      const items = pattern.offsets;
      const itemCount = items.length;
      for (let deg = 0; deg < 360; deg += 5) {
        const theta = (deg * Math.PI) / 180;
        let score = pattern.penalty;
        let blocked = false;

        for (let k = 0; k < itemCount; k++) {
          const item = items[k]!;
          const a = theta + item.da * 0.7;
          const radius = CITY_RIM + item.r;
          const cosA = Math.cos(a), sinA = Math.sin(a);
          const px = at.x + cosA * radius;
          const py = at.y + sinA * radius;
          const fy = py + shiftY;
          const nx = Math.max(0, Math.abs(px - at.x) - halfW);
          const ny = Math.max(0, Math.abs(fy - at.y) - halfH);
          if (nx * nx + ny * ny < CITY_RIM * CITY_RIM) {
            blocked = true;
            break;
          }
          if (px - halfW < MAP_FRAME.x || px + halfW > frameRight ||
              fy - halfH < MAP_FRAME.y || fy + halfH > frameBottom) {
            blocked = true;
            break;
          }
          for (let i = 0; i < localCrossingCount; i++) {
            if (crosses(localCrossings[i]!, px, fy, halfW, halfH)) {
              blocked = true;
              break;
            }
          }
          if (blocked) break;

          const cityMinDistSq = (CITY_RIM + halfW + 5) * (CITY_RIM + halfW + 5);
          const radMinDistSq = (radius + 14) * (radius + 14);
          for (let i = 0; i < localTakenCount; i++) {
            const other = localTaken[i]!;
            const ow = halfW + other.halfW - Math.abs(other.x - px);
            const oh = halfH + other.halfH - Math.abs(other.y - fy);
            if (ow > 0 && oh > 0) {
              if (other.printed || other.tag) {
                blocked = true;
                break;
              }
              if (other.city) {
                const odx = other.x - px, ody = other.y - py;
                if (odx * odx + ody * ody < cityMinDistSq) {
                  blocked = true;
                  break;
                }
              }
              score += ow * oh * (other.weight ?? 2) * 10;
            }
            if (other.city) {
              const odx = other.x - px, ody = other.y - py;
              const dSq = odx * odx + ody * ody;
              if (dSq < radMinDistSq) {
                blocked = true;
                break;
              }
              if (dSq < 6400) {
                const d = Math.sqrt(dSq);
                score += (80 - d) * (80 - d) * 0.16;
              }
            }
            if (score >= bestScore) {
              blocked = true;
              break;
            }
          }
          if (blocked) break;

          // Gently prefer sitting in open wedges between outgoing route spokes.
          for (let i = 0; i < spokeCount; i++) {
            let diff = Math.abs(a - spokes[i]!) % (Math.PI * 2);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff < 0.22) score += (0.22 - diff) * 60;
          }
          // Slightly prefer lateral arcs over sitting dead-north where standees rise.
          score += Math.max(0, -sinA - 0.55) * 18;
          if (score >= bestScore) {
            blocked = true;
            break;
          }
          scratchX[k] = px;
          scratchY[k] = py;
        }

        if (!blocked && score < bestScore) {
          bestScore = score;
          bestPawns = items.map((item, k) => ({ x: scratchX[k]!, y: scratchY[k]!, rot: item.rot }));
        }
      }
    }

    if (!bestPawns) {
      return Array.from({ length: count }, (_, i) => ({
        ...slot(city, [-CITY_RIM - halfW, (i - 1) * 18], halfW, halfH, 0, shiftY, "agent"),
        rot: (i - (count - 1) / 2) * 0.2,
      }));
    }

    for (const p of bestPawns) {
      taken.push({ x: p.x, y: p.y + shiftY, halfW, halfH, weight: 4 });
    }
    return bestPawns;
  }

  return { slot, reserve, placeEyes, placeAgents, parkVans, safehouse };
}
