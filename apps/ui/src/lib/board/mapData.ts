import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import landTopology from "world-atlas/land-110m.json";

export const BOARD_W = 1600;
export const BOARD_H = 940;

export type MapPoint = { x: number; y: number };

/**
 * Spatial coordinates calibrated directly to the printed 1962 Season 0 board
 * so every city tile, pattern, medallion, and piece stack sits cleanly with zero overlap.
 */
export const CITY_POS: Record<CityId, MapPoint> = {
  // North America
  "san-francisco": { x: 100, y: 356 },
  "los-angeles": { x: 96, y: 452 },
  toronto: { x: 264, y: 336 },
  "new-york": { x: 406, y: 324 },
  atlanta: { x: 268, y: 444 },
  washington: { x: 404, y: 422 },
  "mexico-city": { x: 214, y: 542 },
  havana: { x: 352, y: 534 },
  // South America
  bogota: { x: 368, y: 638 },
  lima: { x: 346, y: 746 },
  "sao-paulo": { x: 492, y: 766 },
  santiago: { x: 336, y: 866 },
  "buenos-aires": { x: 452, y: 862 },
  // Europe
  london: { x: 688, y: 288 },
  madrid: { x: 626, y: 402 },
  paris: { x: 734, y: 398 },
  "east-berlin": { x: 794, y: 300 },
  rome: { x: 834, y: 412 },
  warsaw: { x: 836, y: 204 },
  prague: { x: 916, y: 300 },
  istanbul: { x: 932, y: 402 },
  leningrad: { x: 952, y: 174 },
  kiev: { x: 1018, y: 292 },
  moscow: { x: 1112, y: 212 },
  // Africa
  algiers: { x: 764, y: 520 },
  cairo: { x: 892, y: 520 },
  lagos: { x: 696, y: 626 },
  khartoum: { x: 944, y: 626 },
  leopoldville: { x: 814, y: 712 },
  johannesburg: { x: 874, y: 816 },
  // Asia
  novosibirsk: { x: 1196, y: 286 },
  peking: { x: 1304, y: 336 },
  pyongyang: { x: 1412, y: 348 },
  baghdad: { x: 1022, y: 426 },
  karachi: { x: 1112, y: 426 },
  delhi: { x: 1190, y: 374 },
  hanoi: { x: 1264, y: 446 },
  shanghai: { x: 1364, y: 438 },
  riyadh: { x: 1034, y: 528 },
  bombay: { x: 1116, y: 588 },
  calcutta: { x: 1194, y: 528 },
  bangkok: { x: 1258, y: 620 },
  saigon: { x: 1368, y: 544 },
  // Pacific Rim
  tokyo: { x: 1512, y: 392 },
  osaka: { x: 1508, y: 478 },
  manila: { x: 1404, y: 678 },
  jakarta: { x: 1286, y: 724 },
  sydney: { x: 1514, y: 858 },
};

export const REGION_LABELS: Record<RegionId, { x: number; y: number; lines: string[] }> = {
  "north-america": { x: 155, y: 274, lines: ["NORTH", "AMERICA"] },
  "south-america": { x: 590, y: 794, lines: ["SOUTH", "AMERICA"] },
  europe: { x: 692, y: 218, lines: ["EUROPE"] },
  africa: { x: 814, y: 584, lines: ["AFRICA"] },
  asia: { x: 1264, y: 394, lines: ["ASIA"] },
  "pacific-rim": { x: 1502, y: 572, lines: ["PACIFIC", "RIM"] },
};

export const SATELLITE_ANCHORS: Record<RegionId, MapPoint> = {
  "north-america": { x: 175, y: 215 },
  "south-america": { x: 560, y: 685 },
  europe: { x: 660, y: 162 },
  africa: { x: 750, y: 775 },
  asia: { x: 1340, y: 245 },
  "pacific-rim": { x: 1495, y: 690 },
};

export const WRAP_PAIRS = new Set<string>([
  "san-francisco|tokyo",
  "saigon|san-francisco",
  "los-angeles|sydney",
]);

export type BoardEdge = {
  key: string;
  a: CityId;
  b: CityId;
  wrap: boolean;
};

export const BOARD_EDGES: readonly BoardEdge[] = (() => {
  const seen = new Set<string>();
  const out: BoardEdge[] = [];
  for (const city of pack.cities) {
    for (const neighbor of city.connections) {
      const [a, b] = city.id < neighbor ? [city.id, neighbor] : [neighbor, city.id];
      const key = `${a}|${b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, a, b, wrap: WRAP_PAIRS.has(key) });
    }
  }
  return out;
})();

/** Precomputed world-atlas landmass SVG path aligned cleanly behind our 1962 city network. */
export const WORLD_LAND_PATH: string = (() => {
  const topo = landTopology as unknown as Topology;
  const landObj = topo.objects.land;
  if (!landObj) return "";
  const geo = feature(topo, landObj);
  const proj = geoNaturalEarth1()
    .rotate([-12, 0])
    .fitExtent(
      [
        [36, 95],
        [BOARD_W - 24, BOARD_H - 18],
      ],
      { type: "Sphere" },
    );
  const raw = geoPath(proj)(geo) ?? "";
  return raw.replace(/\d+\.\d+/g, (m) => Number(m).toFixed(1).replace(/\.0$/, ""));
})();

export function canonicalEdgeKey(a: CityId, b: CityId): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}
