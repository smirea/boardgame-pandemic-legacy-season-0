import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import { geoGraticule10, geoPath } from "d3-geo";
import type { GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import landTopology from "world-atlas/land-110m.json";
import measured from "./board-layout.json";
import { boardProjection } from "./projection.ts";

type PxBox = { x: number; y: number; w: number; h: number };
type PxCircle = { x: number; y: number; r: number };
type PxLine = number[][];

/**
 * `board-layout.json` is the printed board, measured: where every tile, route, label and panel sits, in pixels
 * of the 2000 px scan. Only the positions come from the scan. Everything drawn at them is our own, and so is
 * the wording: the `text` and `title` the file records for each panel are a transcription kept for reference.
 */
type BoardLayout = {
  image: { width: number; height: number };
  cities: { name: string; tile: PxBox; namePlate: PxBox; affiliationIcon: PxCircle; slots: PxCircle[] }[];
  routes: { from: string; to: string; points: PxLine }[];
  edgeRoutes: { city: string; to: string; points: PxLine; label: { text: string; x: number; y: number; angle: number } }[];
  regionLabels: { text: string; lines: string[]; box: PxBox; capHeight: number }[];
  regionBorders: { points: PxLine }[];
  zones: { id: string; box: PxBox; cornerRadius: number; parts?: { what: string; box: PxBox; circle?: PxCircle; stars?: PxCircle[] }[] }[];
  mapFrame: PxBox;
};
const board = measured as unknown as BoardLayout;

/** The sheet is laid out in these units; the scene scales them to metres. */
export const SHEET_W = 1600;
const UNIT = SHEET_W / board.image.width;
export const SHEET_H = Math.round(board.image.height * UNIT);

export type SheetPoint = { x: number; y: number };
export type Box = { x: number; y: number; width: number; height: number };

const unit = (px: number) => Math.round(px * UNIT * 10) / 10;
const point = (pair: number[]): SheetPoint => ({ x: unit(pair[0]!), y: unit(pair[1]!) });
const box = (px: PxBox): Box => ({ x: unit(px.x), y: unit(px.y), width: unit(px.w), height: unit(px.h) });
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
        badge: { x: unit(city.affiliationIcon.x), y: unit(city.affiliationIcon.y) },
        slots: city.slots.map((slot) => ({ x: unit(slot.x), y: unit(slot.y) })).toSorted((a, b) => a.x - b.x),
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

export type RouteLine = { a: CityId; b: CityId; points: readonly SheetPoint[] };

/** Every route as the line that is drawn. A route that leaves the sheet is two stubs, one from each end. */
export const ROUTE_LINES: readonly RouteLine[] = [
  ...board.routes.map((route) => ({ a: cityId(route.from), b: cityId(route.to), points: route.points.map(point) })),
  ...board.edgeRoutes.map((stub) => ({ a: cityId(stub.city), b: cityId(stub.to), points: stub.points.map(point) })),
];

const key = (a: CityId, b: CityId) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const drawn = new Set(ROUTE_LINES.map((route) => key(route.a, route.b)));
const undrawn = pack.cities.flatMap((city) => city.connections.filter((other) => !drawn.has(key(city.id, other))).map((other) => key(city.id, other)));
if (undrawn.length > 0) {
  throw new Error(`The measured board draws no route for: ${[...new Set(undrawn)].join(", ")}`);
}

/** The small signs that say where a route goes once it has run off the edge of the sheet. */
export const EDGE_SIGNS = board.edgeRoutes.map((stub) => ({
  text: stub.label.text,
  at: point([stub.label.x, stub.label.y]),
  angle: stub.label.angle,
}));

export const REGION_LABELS = board.regionLabels.map((label) => ({
  id: label.text.toLowerCase().replaceAll(" ", "-") as RegionId,
  lines: label.lines,
  box: box(label.box),
  capHeight: unit(label.capHeight),
}));

export const REGION_BORDERS: readonly (readonly SheetPoint[])[] = board.regionBorders.map((border) => border.points.map(point));

export type ZonePart = { what: string; box: Box; circle?: SheetPoint & { radius: number }; stars: readonly SheetPoint[] };
export type Zone = { id: string; box: Box; radius: number; parts: readonly ZonePart[] };

const ZONES: readonly Zone[] = board.zones.map((zone) => ({
  id: zone.id,
  box: box(zone.box),
  radius: unit(zone.cornerRadius),
  parts: (zone.parts ?? []).map((part) => ({
    what: part.what,
    box: box(part.box),
    circle: part.circle && { x: unit(part.circle.x), y: unit(part.circle.y), radius: unit(part.circle.r) },
    stars: (part.stars ?? []).map((star) => ({ x: unit(star.x), y: unit(star.y) })),
  })),
}));

export type ZoneId =
  | "operations"
  | "gameEnd"
  | "gameEndArea"
  | "cardSpaceTopLeft"
  | "cardSpaceTopRight"
  | "threatTrack"
  | "monthTrack"
  | "objectives"
  | "incidents"
  | "protocolRabbit"
  | "legend"
  | "playerTurn"
  | "cardSpaceBottomLeft"
  | "cardSpaceBottomRight";

export function zone(id: ZoneId): Zone {
  const found = ZONES.find((entry) => entry.id === id);
  if (!found) throw new Error(`The measured board has no zone "${id}". It has: ${ZONES.map((entry) => entry.id).join(", ")}`);
  return found;
}

/** Every part of a zone whose description starts with `what`, in the order they were measured. */
export function zoneParts(id: ZoneId, what: string): readonly ZonePart[] {
  const parts = zone(id).parts.filter((part) => part.what.startsWith(what));
  if (parts.length === 0) throw new Error(`Zone "${id}" of the measured board has no part "${what}".`);
  return parts;
}

/** The line round the map itself. The panels and tracks sit on it and outside it. */
export const MAP_FRAME = box(board.mapFrame);

/** The city whose tile is under a point on the sheet, with a little slack round the tile so its edge is not a miss. */
export function cityAt(at: SheetPoint, slack: number): CityId | null {
  let best: CityId | null = null;
  let bestDistance = Infinity;
  for (const city of pack.cities) {
    const tile = CITY_TILES[city.id].box;
    const dx = Math.max(tile.x - at.x, 0, at.x - (tile.x + tile.width));
    const dy = Math.max(tile.y - at.y, 0, at.y - (tile.y + tile.height));
    const distance = Math.hypot(dx, dy);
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

export function drawGraticule(context: CanvasRenderingContext2D) {
  geoPath(projection, context)(geoGraticule10());
}
