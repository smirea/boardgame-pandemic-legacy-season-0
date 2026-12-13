import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import { geoPath } from "d3-geo";
import type { GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import landTopology from "world-atlas/land-110m.json";
import measured from "./board-layout.json";
import { boardProjection, SCAN_CROP_TOP } from "./projection.ts";
import { COASTAL_CITIES, computeSeaRoute, isCoastalCity } from "./seaRoutes.ts";

export { COASTAL_CITIES, computeSeaRoute, isCoastalCity };

type PxBox = { x: number; y: number; w: number; h: number };
type PxCircle = { x: number; y: number; r: number };
type PxLine = number[][];

/**
 * `board-layout.json` is the printed board, measured in pixels of the 2000 px scan. We crop the top
 * `SCAN_CROP_TOP` px (where the removed Operations, Game End and printed deck boxes sat) into a 16:9 digital
 * sheet (`SHEET_W × SHEET_H`), shifting every city, route and border in lockstep with `world-map-base.jpg`.
 */
type BoardLayout = {
  image: { width: number; height: number };
  cities: { name: string; tile: PxBox; namePlate: PxBox; affiliationIcon: PxCircle; slots: PxCircle[] }[];
  routes: { from: string; to: string; points: PxLine }[];
  edgeRoutes: { city: string; to: string; points: PxLine; label: { text: string; x: number; y: number; angle: number } }[];
  regionLabels: { text: string; lines: string[]; box: PxBox; capHeight: number }[];
  regionBorders: { between: string; points: PxLine }[];
};
const board = measured as unknown as BoardLayout;

/** The 16:9 digital map sheet in sheet units; the 3D scene scales these to metres. */
export const SHEET_W = 1600;
export const SHEET_H = 900;
const UNIT = SHEET_W / board.image.width;

/** Inner map neatline inside `world-map-base.jpg`'s 1962 degree border. */
export const MAP_FRAME: Box = { x: 21, y: 21, width: SHEET_W - 42, height: SHEET_H - 42 };

export type SheetPoint = { x: number; y: number };
export type Box = { x: number; y: number; width: number; height: number };

const unit = (px: number) => Math.round(px * UNIT * 10) / 10;
const yUnit = (px: number) => unit(px - SCAN_CROP_TOP);
const clampX = (x: number) => Math.max(MAP_FRAME.x, Math.min(MAP_FRAME.x + MAP_FRAME.width, x));
const point = (pair: number[]): SheetPoint => ({ x: unit(pair[0]!), y: yUnit(pair[1]!) });
const box = (px: PxBox): Box => ({ x: unit(px.x), y: yUnit(px.y), width: unit(px.w), height: unit(px.h) });
const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]!;

const idByName = new Map(pack.cities.map((city) => [city.name, city.id]));
function cityId(name: string): CityId {
  const id = idByName.get(name);
  if (!id) throw new Error(`The measured board names "${name}", which is not a city in the pack.`);
  return id;
}

export type CityTile = {
  /** The whole tile, name plate included. */
  box: Box;
  /** Where the name plate begins, down the tile. */
  plateTop: number;
  badge: SheetPoint;
  /** The three places a surveillance sticker can go. */
  slots: SheetPoint[];
};

export const CITY_TILES = Object.fromEntries(
  board.cities.map((city) => {
    const tile = box(city.tile);
    const plate = box(city.namePlate);
    const bottom = Math.max(tile.y + tile.height, plate.y + plate.height);
    return [
      cityId(city.name),
      {
        box: { ...tile, height: bottom - tile.y },
        plateTop: plate.y,
        badge: { x: unit(city.affiliationIcon.x), y: yUnit(city.affiliationIcon.y) },
        slots: city.slots.map((slot) => ({ x: unit(slot.x), y: yUnit(slot.y) })).toSorted((a, b) => a.x - b.x),
      } satisfies CityTile,
    ];
  }),
) as Record<CityId, CityTile>;

const missing = pack.cities.filter((city) => !CITY_TILES[city.id]);
if (missing.length > 0) {
  throw new Error(`The measured board has no tile for: ${missing.map((city) => city.id).join(", ")}`);
}

/** Every tile on the printed board is the same size; the median irons out the measuring. */
export const CITY_TILE = {
  width: median(Object.values(CITY_TILES).map((tile) => tile.box.width)),
  height: median(Object.values(CITY_TILES).map((tile) => tile.box.height)),
  radius: 7,
};
export const SLOT_RADIUS = unit(median(board.cities.flatMap((city) => city.slots.map((slot) => slot.r))));

/** The middle of each city's tile. */
export const CITY_POS = Object.fromEntries(
  pack.cities.map((city) => {
    const tile = CITY_TILES[city.id].box;
    return [city.id, { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 }];
  }),
) as Record<CityId, SheetPoint>;

export function cityStickers(id: CityId, state?: { exposedIntensity?: number | null; controlCenter?: boolean; trial?: boolean }) {
  const tile = CITY_TILES[id].box;
  const y = tile.y - 0.5;
  const intensity = state?.exposedIntensity;
  const halfW = intensity ? 16 : 10.5;
  const exposed = intensity == null ? undefined : { x: tile.x + tile.width - 11 + halfW, y, halfW, halfH: 10.5 };
  const center = state?.controlCenter ? {
    x: exposed ? exposed.x + exposed.halfW + 13 : CITY_POS[id].x + 30, y, halfW: 10, halfH: 10,
  } : undefined;
  const trial = state?.trial ? { x: tile.x + 14, y: tile.y - 2.5, halfW: 16, halfH: 7.5 } : undefined;
  return { exposed, center, trial };
}

export type RouteLine = { a: CityId; b: CityId; edge?: boolean; points: readonly SheetPoint[] };

/** Every route as the line that is drawn. A route that leaves the sheet is two stubs, one from each end. */
export const ROUTE_LINES: readonly RouteLine[] = [
  ...board.routes.map((route) => ({ a: cityId(route.from), b: cityId(route.to), points: route.points.map(point) })),
  ...board.edgeRoutes.map((stub) => ({
    a: cityId(stub.city),
    b: cityId(stub.to), edge: true,
    points: stub.points.map((pair, index) => {
      const at = point(pair);
      return index === stub.points.length - 1 ? { x: clampX(at.x), y: at.y } : at;
    }),
  })),
];

const key = (a: CityId, b: CityId) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const drawn = new Set(ROUTE_LINES.map((route) => key(route.a, route.b)));
const undrawn = pack.cities.flatMap((city) => city.connections.filter((other) => !drawn.has(key(city.id, other))).map((other) => key(city.id, other)));
if (undrawn.length > 0) {
  throw new Error(`The measured board draws no route for: ${[...new Set(undrawn)].join(", ")}`);
}

export const CITY_RADIUS = 19;
export const CITY_HEAVY_STROKE = 4;
export const CITY_RIM = CITY_RADIUS + CITY_HEAVY_STROKE / 2;
export const SIGN_FACE = { size: 20, stroke: 3.6, spacing: 0.15 };

export type EdgeSign = {
  width: number;
  city: CityId;
  to: CityId;
  text: string;
  at: SheetPoint;
  angle: number;
  align: CanvasTextAlign;
};

const EDGE_INSET = 3;
const leftAnchor = MAP_FRAME.x + EDGE_INSET;
const rightAnchor = MAP_FRAME.x + MAP_FRAME.width - EDGE_INSET;

// A fully opened stand spans the paper edge at San Francisco, Los Angeles and
// Tokyo. Name both endpoints where the sign has to clear the stand and its callout.
export const EDGE_SIGNS: readonly EdgeSign[] = board.edgeRoutes.map((stub) => {
  const city = cityId(stub.city);
  const to = cityId(stub.to);
  const routeKey = `${city}|${to}`;
  const layout: Record<string, Pick<EdgeSign, "at" | "angle" | "align" | "width"> & { paired?: boolean }> = {
    "san-francisco|tokyo": { width: 190, at: { x: leftAnchor, y: 86 }, angle: 0, align: "left", paired: true },
    "san-francisco|saigon": { width: 197, at: { x: leftAnchor, y: 108 }, angle: 0, align: "left", paired: true },
    "los-angeles|sydney": { width: 72, at: { x: leftAnchor + 3, y: 446 }, angle: 0, align: "left" },
    "tokyo|san-francisco": { width: 190, at: { x: rightAnchor - 4, y: 78 }, angle: 0, align: "right", paired: true },
    "saigon|san-francisco": { width: 127, at: { x: 1513, y: 412 }, angle: stub.label.angle, align: "center" },
    "sydney|los-angeles": { width: 181, at: { x: rightAnchor - 36, y: 838 }, angle: 0, align: "right", paired: true },
  };
  const placed = layout[routeKey];
  if (!placed) throw new Error("Missing Pacific route sign for " + routeKey);
  const { paired, ...pose } = placed;
  const from = pack.cityById[city].name.toUpperCase();
  const destination = pack.cityById[to].name.toUpperCase();
  const text = !paired ? stub.label.text : pose.align === "left" ? destination + " ← " + from : from + " → " + destination;
  return { city, to, text, ...pose };
});

export const REGION_LABELS = board.regionLabels.map((label) => ({
  id: label.text.toLowerCase().replaceAll(" ", "-") as RegionId,
  lines: label.lines,
  box: box(label.box),
  capHeight: unit(label.capHeight),
}));

const bottomEdge = MAP_FRAME.y + MAP_FRAME.height;
const rightEdge = MAP_FRAME.x + MAP_FRAME.width;

/**
 * Region sector borders shifted into the 16:9 sheet and cleanly extended to the neatline where removed panels
 * (Game End Area, Cities Legend, Player Deck) used to clip them short.
 */
export const REGION_BORDERS: readonly (readonly SheetPoint[])[] = board.regionBorders.map((border) => {
  const pts = border.points.map(point);
  if (border.between.startsWith("North America | Europe")) {
    pts[0] = { x: pts[0]!.x, y: MAP_FRAME.y };
  } else if (border.between.startsWith("South America | Africa")) {
    pts.push({ x: 710, y: bottomEdge });
  } else if (border.between.startsWith("Europe | Asia")) {
    pts.push({ x: pts.at(-1)!.x, y: MAP_FRAME.y });
  } else if (border.between.startsWith("Africa | Pacific Rim")) {
    pts.push({ x: pts.at(-1)!.x, y: bottomEdge });
  } else if (border.between.startsWith("Asia | Pacific Rim")) {
    const last = pts.at(-1)!;
    pts[pts.length - 1] = { x: Math.min(last.x, rightEdge), y: last.y };
  }
  return pts;
});

export function labelOffset(id: CityId) {
  switch (id) {
    case "san-francisco": return -62;
    case "new-york":
    case "pyongyang":
    case "tokyo":
    case "baghdad": return -56;
    case "delhi": return -33;
    default: return CITY_RADIUS + 15;
  }
}

export function cityLabel(id: CityId): SheetPoint {
  const { x, y } = CITY_POS[id];
  return { x: id === "delhi" ? x - 58 : x, y: y + labelOffset(id) };
}

/** The city whose tile is under a point on the sheet, with a little slack round the tile so its edge is not a miss. */
export function cityAt(at: SheetPoint, slack: number): CityId | null {
  let best: CityId | null = null;
  let bestDistance = Infinity;
  for (const city of pack.cities) {
    const tile = CITY_TILES[city.id].box;
    const dx = Math.max(tile.x - at.x, 0, at.x - (tile.x + tile.width));
    const dy = Math.max(tile.y - at.y, 0, at.y - (tile.y + tile.height));
    const { x, y } = cityLabel(city.id);
    const label = Math.hypot(Math.max(0, Math.abs(at.x - x) - city.name.length * 5.1), Math.max(0, Math.abs(at.y - y) - 11));
    const distance = Math.min(label, Math.hypot(dx, dy));
    if (distance <= slack && distance < bestDistance) {
      best = city.id;
      bestDistance = distance;
    }
  }
  return best;
}

type LandTopology = Parameters<typeof feature>[0];
const topology = landTopology as unknown as LandTopology;
const land = feature(topology, topology.objects.land!) as GeoPermissibleObjects;
const projection = boardProjection(UNIT);

export function drawLand(context: CanvasRenderingContext2D) {
  geoPath(projection, context)(land);
}

export type TravelMode = "land" | "sea" | "air";

const adjacentPairs = new Set<string>();
for (const city of pack.cities) {
  for (const neighbor of city.connections) {
    adjacentPairs.add(key(city.id, neighbor));
  }
}

/** Adjacent routes on the 1962 world map whose connections cross open water (ferry/launch voyages). */
const SEA_ROUTES = new Set<string>([
  "algiers|madrid",
  "algiers|rome",
  "bangkok|bombay",
  "bangkok|jakarta",
  "bangkok|manila",
  "bogota|havana",
  "bombay|jakarta",
  "cairo|istanbul",
  "hanoi|manila",
  "havana|mexico-city",
  "istanbul|kiev",
  "istanbul|rome",
  "jakarta|manila",
  "jakarta|sydney",
  "karachi|riyadh",
  "khartoum|riyadh",
  "lagos|sao-paulo",
  "lima|mexico-city",
  "london|madrid",
  "london|new-york",
  "london|paris",
  "los-angeles|sydney",
  "madrid|new-york",
  "madrid|sao-paulo",
  "manila|saigon",
  "manila|sydney",
  "osaka|shanghai",
  "saigon|san-francisco",
  "san-francisco|tokyo",
  "shanghai|tokyo",
]);

/**
 * Classifies how an agent travels between two cities on the 1962 world map:
 * - Any two coastal (water-edge) cities ALWAYS travel by 1962 Coastal Spy Launch along land-avoiding shipping lanes, regardless of distance.
 * - Adjacent routes crossing open water (even if one endpoint is inland, e.g. London ↔ Paris) also take the Coastal Spy Launch.
 * - Other adjacent overland routes take a 1962 Spy Roadster.
 * - Long-distance routes involving at least one inland city fly by Twin-Prop Covert Airliner.
 */
export function classifyTravelMode(from: CityId, to: CityId): TravelMode {
  if (isCoastalCity(from) && isCoastalCity(to)) return "sea";
  const pair = key(from, to);
  if (!adjacentPairs.has(pair)) return "air";
  return SEA_ROUTES.has(pair) ? "sea" : "land";
}
