import { pack, type CityId } from "@repo/game";
import { CITY_POS, cityLabel, cityStickers, EDGE_SIGNS, MAP_FRAME, type SheetPoint } from "#lib/board/mapData.ts";
import { CAMPAIGN_MONTHS, MONTH_TRACK, monthTileCenter, standOffset, THREAT_RATES, THREAT_TRACK } from "./layout.ts";
import type { BoardCityPieces } from "./parts/BoardPieces.svelte";

type Footprint = SheetPoint & { halfW: number; halfH: number; city?: CityId; weight?: number; printed?: boolean };
type Offset = readonly [x: number, y: number];

const print: Footprint[] = pack.cities.flatMap(({ id, name }) => [
  { ...CITY_POS[id], city: id, halfW: 19, halfH: 19, weight: 5, printed: true },
  { ...cityLabel(id), halfW: name.length * 5 + 4, halfH: 12, weight: 5, printed: true },
]);

for (const { text, at, align, angle } of EDGE_SIGNS) {
  const halfW = text.length * 3.25;
  const radians = angle * Math.PI / 180;
  const offset = align === "left" ? halfW : align === "right" ? -halfW : 0;
  print.push({
    x: at.x + offset * Math.cos(radians), y: at.y + offset * Math.sin(radians),
    halfW: halfW + 2, halfH: 9 + Math.abs(Math.sin(radians)) * halfW, printed: true, weight: 5,
  });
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
const slots: Offset[] = [[0, -34], [-12, -30], [12, -30], [0, 58], [0, -56], [0, -68], [0, 70]];
for (const [x, y] of offsets) slots.push([-x, y], [x, y]);
for (const x of [-56, -48, -44, -40, -24, 0, 24, 40, 44, 48, 56]) {
  for (const y of [-64, -54, -42, -32, -16, -8, 0, 8, 16, 32, 42, 54, 64]) slots.push([x, y]);
}

const parking = [...slots];
for (let x = -64; x <= 64; x += 4) {
  for (let y = -64; y <= 64; y += 4) {
    if (Math.abs(x) >= 44 || Math.abs(y) >= 34) parking.push([x, y]);
  }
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
  function reserve(city: CityId, preferred: Offset, halfW: number, halfH: number, shiftX: number, shiftY: number, kind?: "agent" | "pursuit" | "van" | "pair") {
    const at = CITY_POS[city];
    const label = cityLabel(city);
    // A count badge and agent share one visual center. Vans need separate checks even when parked together.
    const van = kind === "van" || kind === "pair";
    const centers = kind === "pair" ? [-halfH / 2 - shiftY, halfH / 2 - shiftY] : [van ? -shiftY : 0];
    const proximityWeight = van ? 120 : kind ? 32 : 16;
    let best = Infinity;
    let choice: Footprint | undefined;
    const candidates = van ? parking : slots;
    candidate: for (const [dx, dy] of [preferred, ...candidates]) {
      const x = at.x + dx, y = at.y + dy;
      if (x - halfW < MAP_FRAME.x || x + halfW > MAP_FRAME.x + MAP_FRAME.width ||
          y - halfH < MAP_FRAME.y || y + halfH > MAP_FRAME.y + MAP_FRAME.height) continue;
      const distanceToCity = Math.hypot(dx, dy);
      // Prefer a compact group. Penalize overlap and crossing the midpoint to a different city.
      let score = Math.hypot(dx - preferred[0], dy - preferred[1]) + distanceToCity;
      // Reserve the clearest side of the nameplate for threats, even when a safehouse parks first.
      if ((kind === "agent" || kind === "pursuit") && Math.abs(x - label.x) < halfW + pack.cityById[city].name.length * 5 &&
          (y - label.y) * (label.y - at.y) > 0) score += distanceToCity * 1.5;
      if (score >= best) continue;
      const distances = centers.map(row => Math.hypot(dx, dy + row));
      for (const other of taken) {
        const w = halfW + other.halfW - Math.abs(other.x - x);
        const h = halfH + other.halfH - Math.abs(other.y - y);
        if (w > 0 && h > 0) {
          if (other.printed && kind) continue candidate;
          score += w * h * (other.weight ?? 1);
        }
        if (other.city && other.city !== city) {
          for (let i = 0; i < centers.length; i++) {
            const distSq = (other.x - x) ** 2 + (other.y - y - centers[i]!) ** 2;
            const distance = distances[i]!;
            if (van && distSq < (distance + 4) ** 2) continue candidate;
            const clearance = distance + 16;
            if (distSq < clearance ** 2) score += proximityWeight * (clearance - Math.sqrt(distSq));
          }
        }
        if (score >= best) break;
      }
      if (score < best) {
        choice = { x, y, halfW, halfH, weight: van ? 10 : 3 };
        best = score;
        if (score === distanceToCity) break;
      }
    }
    if (!choice) return;
    taken.push(choice);
    return { x: choice.x - shiftX, y: choice.y - shiftY };
  }

  function slot(city: CityId, preferred: Offset, halfW: number, halfH: number, shiftX = 0, shiftY = 0, kind?: "agent" | "pursuit" | "van") {
    const choice = reserve(city, preferred, halfW, halfH, shiftX, shiftY, kind);
    if (!choice) throw new Error("No space on the map for a token at " + city);
    return choice;
  }

  function parkVans(city: CityId, count: number) {
    const halfHeight = 15;
    const pair = count > 1 && reserve(city, [-49, -15], 25, halfHeight * 2, 0, -5, "pair");
    return Array.from({ length: count }, (_, i) => pair && i < 2
      ? { x: pair.x, y: pair.y + (i === 0 ? -halfHeight : halfHeight) }
      : slot(city, [48, -8], 25, halfHeight, 0, -5, "van"));
  }

  return { slot, parkVans };
}
