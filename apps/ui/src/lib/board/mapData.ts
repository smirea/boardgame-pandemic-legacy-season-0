import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import type { GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import landTopology from "world-atlas/land-110m.json";

/** The sheet is laid out in these units; the scene scales them to metres. */
export const SHEET_W = 1600;
export const SHEET_H = 940;

export type SheetPoint = { x: number; y: number };

/**
 * Where each city sits on the sheet. Hand-placed rather than projected: real coordinates crowd Europe into
 * a few centimetres, and a board needs every city to have room for its name and the pieces standing on it.
 */
export const CITY_POS: Record<CityId, SheetPoint> = {
  "san-francisco": { x: 100, y: 356 },
  "los-angeles": { x: 96, y: 452 },
  toronto: { x: 264, y: 336 },
  "new-york": { x: 406, y: 324 },
  atlanta: { x: 268, y: 444 },
  washington: { x: 404, y: 422 },
  "mexico-city": { x: 214, y: 542 },
  havana: { x: 352, y: 534 },
  bogota: { x: 368, y: 638 },
  lima: { x: 346, y: 746 },
  "sao-paulo": { x: 492, y: 766 },
  santiago: { x: 336, y: 866 },
  "buenos-aires": { x: 452, y: 862 },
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
  algiers: { x: 764, y: 520 },
  cairo: { x: 892, y: 520 },
  lagos: { x: 696, y: 626 },
  khartoum: { x: 944, y: 626 },
  leopoldville: { x: 814, y: 712 },
  johannesburg: { x: 874, y: 816 },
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
  tokyo: { x: 1512, y: 392 },
  osaka: { x: 1508, y: 478 },
  manila: { x: 1404, y: 678 },
  jakarta: { x: 1286, y: 724 },
  sydney: { x: 1514, y: 858 },
};

export const REGION_LABELS: Record<RegionId, { x: number; y: number; lines: string[] }> = {
  "north-america": { x: 190, y: 246, lines: ["NORTH", "AMERICA"] },
  "south-america": { x: 600, y: 850, lines: ["SOUTH", "AMERICA"] },
  europe: { x: 660, y: 196, lines: ["EUROPE"] },
  africa: { x: 700, y: 760, lines: ["AFRICA"] },
  asia: { x: 1290, y: 236, lines: ["ASIA"] },
  "pacific-rim": { x: 1470, y: 600, lines: ["PACIFIC", "RIM"] },
};

const key = (a: CityId, b: CityId) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Routes that leave one side of the sheet and come back on the other. */
const WRAPS = new Set([key("san-francisco", "tokyo"), key("san-francisco", "saigon"), key("los-angeles", "sydney")]);

export type Route = { a: CityId; b: CityId; wrap: boolean };

export const ROUTES: readonly Route[] = (() => {
  const seen = new Set<string>();
  const routes: Route[] = [];
  for (const city of pack.cities) {
    for (const neighbor of city.connections) {
      const id = key(city.id, neighbor);
      if (seen.has(id)) continue;
      seen.add(id);
      const [a, b] = id.split("|") as [CityId, CityId];
      routes.push({ a, b, wrap: WRAPS.has(id) });
    }
  }
  return routes;
})();

const missing = pack.cities.filter((city) => !CITY_POS[city.id]);
if (missing.length > 0) {
  throw new Error(`No sheet position for: ${missing.map((city) => city.id).join(", ")}`);
}

export type RouteLine = { a: CityId; b: CityId; points: readonly SheetPoint[] };

/** Every route as the line that is actually drawn. A route that wraps is two lines, each running off its own side. */
export const ROUTE_LINES: readonly RouteLine[] = ROUTES.flatMap(({ a, b, wrap }) => {
  const from = CITY_POS[a];
  const to = CITY_POS[b];
  if (!wrap) return [{ a, b, points: [from, to] }];
  const [west, east] = from.x < to.x ? [from, to] : [to, from];
  return [
    { a, b, points: [west, { x: east.x - SHEET_W, y: east.y }] },
    { a, b, points: [east, { x: west.x + SHEET_W, y: west.y }] },
  ];
});

export function nearestCity(point: SheetPoint, within: number): CityId | null {
  let best: CityId | null = null;
  let bestDistance = within;
  for (const city of pack.cities) {
    const at = CITY_POS[city.id];
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    if (distance < bestDistance) {
      best = city.id;
      bestDistance = distance;
    }
  }
  return best;
}

export const MAP_FRAME = { left: 36, top: 92, right: SHEET_W - 30, bottom: SHEET_H - 28 };

const projection = geoNaturalEarth1()
  .rotate([-12, 0])
  .fitExtent(
    [
      [MAP_FRAME.left, MAP_FRAME.top + 4],
      [MAP_FRAME.right, MAP_FRAME.bottom - 4],
    ],
    { type: "Sphere" },
  );

type LandTopology = Parameters<typeof feature>[0];
const topology = landTopology as unknown as LandTopology;
const land = feature(topology, topology.objects.land!) as GeoPermissibleObjects;

export function drawLand(context: CanvasRenderingContext2D) {
  geoPath(projection, context)(land);
}

export function drawGraticule(context: CanvasRenderingContext2D) {
  geoPath(projection, context)(geoGraticule10());
}
