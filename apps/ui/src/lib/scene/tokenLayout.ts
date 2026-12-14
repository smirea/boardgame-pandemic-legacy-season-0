import { pack, type CityId } from "@repo/game";
import { CITY_POS, CITY_RIM, REGION_LABELS, ROUTE_LINES, SIGN_FACE, cityLabel, mapPrints, EDGE_SIGNS, MAP_FRAME, type SheetPoint } from "#lib/board/mapData.ts";
import type { MapStickerState } from "#lib/board/mapTexture.ts";
import { KREMLIN_TOWERS, type SupplyGroup } from "./supplyShelf.ts";
import { PILES, RESERVE, type BoardCityPieces } from "./board.ts";
import { CAMERA, deskToSheet, foldHeight, CAMPAIGN_MONTHS, MONTH_TRACK, monthTileCenter, standAnchor, THREAT_RATES, THREAT_TRACK } from "./layout.ts";

type Footprint = SheetPoint & { halfW: number; halfH: number; city?: CityId; van?: boolean; stand?: boolean; weight?: number; printed?: boolean; tag?: boolean };
type Kind = "agent" | "pursuit" | "van" | "eyes" | "safehouse";
type Offset = readonly [x: number, y: number];

const camera = deskToSheet(CAMERA.home.x, CAMERA.home.z);
const houseHeight = 0.024 * 1.07;
// RoofSlate peaks at 1.015 in the source model. Only the brass finial reaches 1.2.
const ridgeHeight = houseHeight * (1.015 / 1.2);
const vanShift = -5;

const print: Footprint[] = pack.cities.map(({ id }) => ({
  ...CITY_POS[id], city: id, halfW: CITY_RIM, halfH: CITY_RIM,
}));

// Project the token rectangle onto the normal of each printed run as well as the sheet axes.
function crossing(start: SheetPoint, end: SheetPoint, padding: number) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  return (x: number, y: number, halfW: number, halfH: number) =>
    Math.abs(x - (start.x + end.x) / 2) < halfW + Math.abs(dx) / 2 + padding &&
    Math.abs(y - (start.y + end.y) / 2) < halfH + Math.abs(dy) / 2 + padding &&
    Math.abs((x - start.x) * dy - (y - start.y) * dx) < halfW * Math.abs(dy) + halfH * Math.abs(dx) + length * padding;
}

const crossings = EDGE_SIGNS.map(({ width, lines, at, align, angle }) => {
  const radians = angle * Math.PI / 180;
  const start = align === "left" ? 0 : align === "right" ? -width : -width / 2;
  const along = (offset: number) => ({ x: at.x + offset * Math.cos(radians), y: at.y + offset * Math.sin(radians) });
  const height = SIGN_FACE.size + SIGN_FACE.leading * (lines.length - 1) + SIGN_FACE.stroke;
  return crossing(along(start), along(start + width), height / 2 + 3);
});
for (const { a, edge, points } of ROUTE_LINES) {
  if (!edge) continue;
  crossings.push(crossing(CITY_POS[a], points[0]!, 4));
  for (let i = 1; i < points.length; i++) crossings.push(crossing(points[i - 1]!, points[i]!, 4));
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
  { x: PILES.threat.x, y: PILES.threat.y, halfW: 46, halfH: 62, printed: true },
  { x: PILES.threatDiscard.x, y: PILES.threatDiscard.y, halfW: 46, halfH: 62, printed: true },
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

const parking = [...slots];
for (let x = -64; x <= 64; x += 4) {
  for (let y = -64; y <= 64; y += 2) {
    if (Math.abs(x) >= 44 || Math.abs(y) >= 34) parking.push([x, y]);
  }
}

// The gaps beside the print in Rome, Istanbul and Paris fall between parking grid points.
const houseSlots: Offset[] = [...parking, [-42, -19], [36, -12], [36, 6], [32, 6]];

export function tokenLayout(pieces: readonly BoardCityPieces[], stickers?: MapStickerState, shelf: readonly SupplyGroup[] = []) {
  const taken: Footprint[] = [...print, ...shelf.map(group => ({ ...group, printed: true }))];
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
        x: stand.x, y: stand.y - 24 * stand.scale,
        halfW: 26 * stand.scale + (pawns - 1) * 16 * stand.spread, halfH: 39 * stand.scale, stand: true, weight: 10,
      });
    }
  }

  // Work in sheet coordinates so a camera move never changes a token's destination.
  function reserve(city: CityId, preferred: Offset, halfW: number, halfH: number, shiftX: number, shiftY: number, kind?: Kind | "pair", size = 1, clearObstacles = true) {
    const at = CITY_POS[city];
    const label = cityLabel(city, stickers?.[city]);
    // Checking both ends keeps the whole row on its own side of every city bisector.
    const van = kind === "van" || kind === "pair";
    const centers: Offset[] = kind === "pair" ? [[0, -halfH / 2 - shiftY], [0, halfH / 2 - shiftY]]
      : kind === "eyes" && halfW > 10 ? [[10 - halfW, 0], [halfW - 10, 0]]
      : kind === "safehouse" ? [[0, 0], [-shiftX, -shiftY]]
      : [[0, van ? -shiftY : 0]];
    const proximityWeight = van ? 120 : kind ? 32 : 16;
    let best = Infinity;
    let choice: Footprint | undefined;
    const candidates = kind === "safehouse" ? houseSlots : parking;
    const margin = van ? 4 : kind === "safehouse" ? 2 : 0;
    candidate: for (const [dx, dy] of [preferred, ...candidates]) {
      const x = at.x + dx, y = at.y + dy;
      if (x - halfW < MAP_FRAME.x || x + halfW > MAP_FRAME.x + MAP_FRAME.width ||
          y - halfH < MAP_FRAME.y || y + halfH > MAP_FRAME.y + MAP_FRAME.height) continue;
      const distanceToCity = Math.hypot(dx, dy);
      // Prefer a compact group. Penalize overlap and crossing the midpoint to a different city.
      let score = Math.hypot(dx - preferred[0], dy - preferred[1]) + distanceToCity;
      // If forced beyond the name, leave room beside the threat for a surveillance row.
      if ((kind === "agent" || kind === "pursuit") && Math.abs(x - label.x) < halfW + pack.cityById[city].name.length * 5 &&
          (y - label.y) * (label.y - at.y) > 0) {
        score += distanceToCity * 1.5 + Math.max(0, 32 - Math.abs(dx)) * 4;
      }
      if (score >= best) continue;
      for (const overlaps of crossings) if (overlaps(x, y, halfW, halfH)) continue candidate;
      if (kind === "safehouse") {
        const base = { x: x - shiftX, y: y - shiftY };
        const ridge = ridgeHeight * size;
        const scale = ridge / (CAMERA.home.y - foldHeight(base) - ridge);
        centers[0] = [(base.x - camera.x) * scale - shiftX, (base.y - camera.y) * scale - shiftY];
      }
      if (van) {
        for (const house of reservedHouses.values()) {
          if (Math.abs(x - house.x) < halfW + 20 * house.size &&
              Math.abs(y - vanShift - house.y) < halfH + 18 * house.size) continue candidate;
        }
      }
      const distances = centers.map(([u, v]) => Math.hypot(dx + u, dy + v));
      for (const other of taken) {
        if (kind === "safehouse" && clearObstacles && other.van &&
          Math.abs(other.x - x + shiftX) < other.halfW + 20 * size &&
          Math.abs(other.y - vanShift - y + shiftY) < other.halfH + 18 * size) continue candidate;
        const w = halfW + other.halfW - Math.abs(other.x - x);
        const h = halfH + other.halfH - Math.abs(other.y - y);
        if (w > 0 && h > 0) {
          if (other.printed || (clearObstacles && (other.tag || (kind === "safehouse" && other.stand)))) continue candidate;
          if (other.city) {
            // A token can use the corners of the rim's bounding box.
            const nearestX = Math.max(0, Math.abs(other.x - x) - halfW);
            const nearestY = Math.max(0, Math.abs(other.y - y) - halfH);
            if (Math.hypot(nearestX, nearestY) < CITY_RIM - 1e-6) continue candidate;
          } else score += w * h * (other.weight ?? 1);
        }
        if (other.city && other.city !== city) {
          for (let i = 0; i < centers.length; i++) {
            const [u, v] = centers[i]!;
            const distSq = (other.x - x - u) ** 2 + (other.y - y - v) ** 2;
            const distance = distances[i]!;
            if (distSq < (distance + margin) ** 2) continue candidate;
            const clearance = distance + 16;
            if (distSq < clearance ** 2) score += proximityWeight * (clearance - Math.sqrt(distSq));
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
    type Pattern = { offsets: readonly { r: number; da: number; rot: number }[]; penalty: number };
    const patterns: Pattern[] = count === 1
      ? [
          { offsets: [{ r: 13.5, da: 0, rot: 0 }], penalty: 0 },
          { offsets: [{ r: 18, da: 0, rot: 0 }], penalty: 220 },
          { offsets: [{ r: 23, da: 0, rot: 0 }], penalty: 500 },
        ]
      : count === 2
        ? [
            { offsets: [{ r: 14.5, da: -0.34, rot: -0.18 }, { r: 14.5, da: 0.34, rot: 0.2 }], penalty: 0 },
            { offsets: [{ r: 18.5, da: -0.3, rot: -0.18 }, { r: 18.5, da: 0.3, rot: 0.2 }], penalty: 220 },
            { offsets: [{ r: 23.5, da: -0.27, rot: -0.18 }, { r: 23.5, da: 0.27, rot: 0.2 }], penalty: 500 },
          ]
        : [
            // Primary: smooth rim-hugging arc directly around the city circle.
            { offsets: [{ r: 15.5, da: -0.62, rot: -0.24 }, { r: 15.5, da: 0, rot: 0.04 }, { r: 15.5, da: 0.62, rot: 0.22 }], penalty: 0 },
            // Compact rim wedge: two inner pawns hug the rim, third nestles behind them for narrow side gaps.
            { offsets: [{ r: 14, da: -0.36, rot: -0.2 }, { r: 14, da: 0.36, rot: 0.2 }, { r: 24, da: 0, rot: 0.04 }], penalty: 18 },
            { offsets: [{ r: 19.5, da: -0.56, rot: -0.24 }, { r: 19.5, da: 0, rot: 0.04 }, { r: 19.5, da: 0.56, rot: 0.22 }], penalty: 240 },
            // Outer rim wedge for tight coastal gaps where an edge route clips the inner rim.
            { offsets: [{ r: 18.5, da: -0.3, rot: -0.2 }, { r: 18.5, da: 0.3, rot: 0.2 }, { r: 29, da: 0, rot: 0.04 }], penalty: 260 },
            { offsets: [{ r: 24.5, da: -0.5, rot: -0.24 }, { r: 24.5, da: 0, rot: 0.04 }, { r: 24.5, da: 0.5, rot: 0.22 }], penalty: 520 },
          ];

    let bestScore = Infinity;
    let bestPawns: { x: number; y: number; rot: number }[] | undefined;

    for (const pattern of patterns) {
      if (pattern.penalty >= bestScore) continue;
      for (let deg = 0; deg < 360; deg += 5) {
        const theta = (deg * Math.PI) / 180;
        const pawns: { x: number; y: number; rot: number }[] = [];
        let score = pattern.penalty;
        let blocked = false;

        for (const item of pattern.offsets) {
          const a = theta + item.da * 0.7;
          const radius = CITY_RIM + item.r;
          const px = at.x + Math.cos(a) * radius;
          const py = at.y + Math.sin(a) * radius;
          const fy = py + shiftY;
          if (Math.hypot(Math.max(0, Math.abs(px - at.x) - halfW), Math.max(0, Math.abs(fy - at.y) - halfH)) < CITY_RIM) {
            blocked = true;
            break;
          }
          if (px - halfW < MAP_FRAME.x || px + halfW > MAP_FRAME.x + MAP_FRAME.width ||
              fy - halfH < MAP_FRAME.y || fy + halfH > MAP_FRAME.y + MAP_FRAME.height) {
            blocked = true;
            break;
          }
          for (const overlaps of crossings) {
            if (overlaps(px, fy, halfW, halfH)) {
              blocked = true;
              break;
            }
          }
          if (blocked) break;

          for (const other of taken) {
            if (other.city === city) continue;
            const ow = halfW + other.halfW - Math.abs(other.x - px);
            const oh = halfH + other.halfH - Math.abs(other.y - fy);
            if (ow > 0 && oh > 0) {
              if (other.printed || other.tag) {
                blocked = true;
                break;
              }
              if (other.city) {
                const d = Math.hypot(other.x - px, other.y - py);
                if (d < CITY_RIM + halfW + 5) {
                  blocked = true;
                  break;
                }
              }
              score += ow * oh * (other.weight ?? 2) * 10;
            }
            if (other.city) {
              const d = Math.hypot(other.x - px, other.y - py);
              if (d < radius + 14) {
                blocked = true;
                break;
              }
              if (d < 80) score += (80 - d) ** 2 * 0.16;
            }
          }
          if (blocked) break;

          // Gently prefer sitting in open wedges between outgoing route spokes.
          for (const spoke of spokes) {
            let diff = Math.abs(a - spoke) % (Math.PI * 2);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff < 0.22) score += (0.22 - diff) * 60;
          }
          // Slightly prefer lateral arcs over sitting dead-north where standees rise.
          score += Math.max(0, -Math.sin(a) - 0.55) * 18;
          pawns.push({ x: px, y: py, rot: item.rot });
        }

        if (!blocked && score < bestScore) {
          bestScore = score;
          bestPawns = pawns;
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
