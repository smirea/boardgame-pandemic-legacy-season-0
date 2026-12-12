import { pack, type CityId } from "@repo/game";
import { CITY_POS, cityLabel, cityStickers, EDGE_SIGNS, MAP_FRAME, type SheetPoint } from "#lib/board/mapData.ts";
import { CAMPAIGN_MONTHS, MONTH_TRACK, monthTileCenter, standOffset, THREAT_RATES, THREAT_TRACK } from "./layout.ts";
import type { BoardCityPieces } from "./parts/BoardPieces.svelte";

type Footprint = SheetPoint & { halfW: number; halfH: number; city?: CityId };
type Offset = readonly [x: number, y: number];

const print: Footprint[] = pack.cities.flatMap(({ id, name }) => [
  { ...CITY_POS[id], city: id, halfW: 19, halfH: 19 },
  { ...cityLabel(id), halfW: name.length * 5 + 4, halfH: 12 },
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

export function tokenLayout(pieces: readonly BoardCityPieces[]) {
  const taken: Footprint[] = [...print];
  for (const item of pieces) {
    const { city, pawns, safehouse } = item;
    for (const mark of Object.values(cityStickers(city, item))) {
      if (mark) taken.push(mark);
    }
    const { x, y } = CITY_POS[city];
    if (pawns) {
      taken.push({ x, y: y + standOffset(city) - 24, halfW: 26 + (pawns - 1) * 15, halfH: 28 });
    }
    if (safehouse === "permanent" || pack.cityById[city].printedSafehouse) {
      taken.push({ x: x + 33, y, halfW: 11, halfH: 14 });
    }
  }

  // Work in sheet coordinates so a camera move never changes a token's destination.
  return (city: CityId, preferred: Offset, halfW: number, halfH: number, shiftX = 0, shiftY = 0) => {
    const at = CITY_POS[city];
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
      for (const other of taken) {
        const w = halfW + other.halfW - Math.abs(other.x - x);
        const h = halfH + other.halfH - Math.abs(other.y - y);
        if (w > 0 && h > 0) score += w * h;
        if (other.city && other.city !== city) {
          const distSq = (other.x - x) ** 2 + (other.y - y) ** 2;
          if (distSq < distanceToCity ** 2) score += 16 * (distanceToCity - Math.sqrt(distSq));
        }
        if (score >= best) break;
      }
      if (score < best) {
        choice = { x, y, halfW, halfH };
        best = score;
        if (score === distanceToCity) break;
      }
    }
    if (!choice) throw new Error("No space on the map for a token at " + city);
    taken.push(choice);
    return { x: choice.x - shiftX, y: choice.y - shiftY };
  };
}
