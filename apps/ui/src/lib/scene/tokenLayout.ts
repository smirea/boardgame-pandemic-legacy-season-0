import { pack, type CityId } from "@repo/game";
import { CITY_POS, cityLabel, cityStickers, EDGE_SIGNS, MAP_FRAME, type SheetPoint } from "#lib/board/mapData.ts";
import { CAMPAIGN_MONTHS, MONTH_TRACK, monthTileCenter, standOffset, THREAT_RATES, THREAT_TRACK } from "./layout.ts";
import type { BoardCityPieces } from "./parts/BoardPieces.svelte";

type Footprint = SheetPoint & { halfW: number; halfH: number; city?: CityId; weight?: number };
type Offset = readonly [x: number, y: number];

const print: Footprint[] = pack.cities.flatMap(({ id, name }) => [
  { ...CITY_POS[id], city: id, halfW: 19, halfH: 19, weight: 5 },
  { ...cityLabel(id), halfW: name.length * 5 + 4, halfH: 12, weight: 5 },
]);

for (const { text, at, align } of EDGE_SIGNS) {
  const halfW = text.length * 3;
  print.push({ x: at.x + (align === "left" ? halfW : align === "right" ? -halfW : 0), y: at.y, halfW, halfH: 9 });
}
const months = (CAMPAIGN_MONTHS.length - 1) / 2;
const threatSpan = (THREAT_RATES.length - 1) * THREAT_TRACK.pitch;
print.push(
  { ...monthTileCenter(months), halfW: (MONTH_TRACK.cellW + MONTH_TRACK.gap) * CAMPAIGN_MONTHS.length / 2, halfH: MONTH_TRACK.cellH / 2 },
  { x: THREAT_TRACK.firstSlotX + threatSpan / 2, y: THREAT_TRACK.slotY, halfW: threatSpan / 2 + THREAT_TRACK.radius, halfH: THREAT_TRACK.radius },
);

const offsets: Offset[] = [
  [38, 0], [46, 0], [51, -6], [48, 4], [54, 1], [59, 1], [75, -4],
  [30, -26], [49, -25], [41, -35], [53, -34], [33, -49], [57, -48],
  [55, 22], [52, 51], [32, 61], [43, -70],
];
const slots: Offset[] = [[0, -34], [-12, -30], [12, -30], [0, 58], [0, -68], [0, 70]];
for (const [x, y] of offsets) slots.push([-x, y], [x, y]);
for (const x of [-56, -48, -44, -40, -24, 0, 24, 40, 44, 48, 56]) {
  for (const y of [-64, -54, -42, -32, -16, -8, 0, 8, 16, 32, 42, 54, 64]) slots.push([x, y]);
}

export function tokenLayout(pieces: readonly BoardCityPieces[]) {
  const taken: Footprint[] = [...print];
  for (const item of pieces) {
    const { city, pawns, safehouse } = item;
    for (const mark of Object.values(cityStickers(city, item))) {
      if (mark) taken.push(mark);
    }
    const { x, y } = CITY_POS[city];
    if (pawns) {
      taken.push({ x, y: y + standOffset(city) - 24, halfW: 26 + (pawns - 1) * 15, halfH: 28, weight: 2 });
    }
    if (safehouse === "permanent" || pack.cityById[city].printedSafehouse) {
      taken.push({ x: x + 33, y, halfW: 11, halfH: 14 });
    }
  }

  // Work in sheet coordinates so a camera move never changes a token's destination.
  return (city: CityId, preferred: Offset, halfW: number, halfH: number, shiftX = 0, shiftY = 0, rows?: 1 | 2) => {
    const at = CITY_POS[city];
    // Use the actual van and agent anchors for ownership. A pair's midpoint can be in the
    // right city even when one of its vans is closer to a neighbouring medallion.
    const centers = rows === 2 ? [-halfH / 2 - shiftY, halfH / 2 - shiftY] : [rows ? -shiftY : 0];
    const proximityWeight = rows ? 120 : 16;
    let best = Infinity;
    let choice: Footprint | undefined;
    for (const [dx, dy] of [preferred, ...slots]) {
      const x = at.x + dx, y = at.y + dy;
      if (x - halfW < MAP_FRAME.x || x + halfW > MAP_FRAME.x + MAP_FRAME.width ||
          y - halfH < MAP_FRAME.y || y + halfH > MAP_FRAME.y + MAP_FRAME.height) continue;
      const distanceToCity = Math.hypot(dx, dy);
      // Prefer a compact group. Penalize overlap and crossing the midpoint to a different city.
      let score = Math.hypot(dx - preferred[0], dy - preferred[1]) + distanceToCity;
      if (score >= best) continue;
      const clearances = centers.map(row => Math.hypot(dx - shiftX, dy + row) + 16);
      for (const other of taken) {
        const w = halfW + other.halfW - Math.abs(other.x - x);
        const h = halfH + other.halfH - Math.abs(other.y - y);
        if (w > 0 && h > 0) score += w * h * (other.weight ?? 1);
        if (other.city && other.city !== city) {
          for (let i = 0; i < centers.length; i++) {
            const distSq = (other.x - x + shiftX) ** 2 + (other.y - y - centers[i]!) ** 2;
            const clearance = clearances[i]!;
            if (distSq < clearance ** 2) score += proximityWeight * (clearance - Math.sqrt(distSq));
          }
        }
        if (score >= best) break;
      }
      if (score < best) {
        choice = { x, y, halfW, halfH, weight: 3 };
        best = score;
        if (score === distanceToCity) break;
      }
    }
    if (!choice) throw new Error("No space on the map for a token at " + city);
    taken.push(choice);
    return { x: choice.x - shiftX, y: choice.y - shiftY };
  };
}
