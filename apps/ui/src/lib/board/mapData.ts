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

export const objectiveMarks = [
  { key: "target", label: "TARGET", tone: "red", width: 41 },
  { key: "infiltration", label: "INFILTRATE", tone: "red", width: 56 },
  { key: "quarantine", label: "QUARANTINE", tone: "red", width: 62 },
  { key: "bugCenter", label: "BUG CC", tone: "red", width: 37 },
  { key: "trial", label: "TRIAL", tone: "yellow", width: 33 },
  { key: "pursuit", label: "PURSUIT", tone: "yellow", width: 45 },
] as const;

export type CityStickerState = Partial<Record<(typeof objectiveMarks)[number]["key"], boolean>> & {
  permanentSafehouse?: boolean;
  exposedIntensity?: number | null;
  contaminated?: boolean;
  controlCenter?: boolean;
  bugged?: boolean;
  counterSurveillance?: boolean;
  eliminated?: boolean;
};

export type MapStickerState = Partial<Record<CityId, CityStickerState>>;

export function cityObjectiveMarks(state?: CityStickerState) {
  return objectiveMarks.filter(mark => state?.[mark.key]);
}

const tagShifts: Partial<Record<CityId, number>> = {
  atlanta: 7, warsaw: -48, havana: 11, "east-berlin": 27, london: -22, riyadh: -12,
};
const stackedTagCities = new Set<CityId>(["london", "delhi", "calcutta", "madrid", "santiago", "atlanta", "hanoi"]);

function cityPlate(id: CityId, state?: CityStickerState) {
  const marks = cityObjectiveMarks(state);
  const label = labelBox(id, marks.length > 0);
  const gap = 2;
  const tagY = id === "toronto" || id === "prague" ? CITY_POS[id].y - CITY_RIM - 9 : label.y + label.halfH + 7.5;
  const tags = marks.length > 1 && stackedTagCities.has(id)
    ? marks.map((mark, i) => ({
        ...mark, x: label.x + (tagShifts[id] ?? 0), y: tagY + i * (13 + gap), halfW: mark.width / 2, halfH: 6.5,
      }))
    : (() => {
        const width = marks.reduce((sum, mark) => sum + mark.width + gap, -gap);
        const shift = tagShifts[id] ?? 0;
        let left = label.x - width / 2 + shift;
        return marks.map(mark => {
          const x = left + mark.width / 2;
          left += mark.width + gap;
          return { ...mark, x, y: tagY, halfW: mark.width / 2, halfH: 6.5 };
        });
      })();
  return { label, tags };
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

/** The drawn line from one city to a neighbor, city to city. A route off the edge of the sheet comes back as two pieces. */
export function routeBetween(from: CityId, to: CityId): SheetPoint[][] {
  return ROUTE_LINES.flatMap(({ a, b, edge, points }) => {
    const outward = a === from && b === to;
    if (!outward && !(a === to && b === from)) return [];
    const line = [CITY_POS[a], ...points, ...(edge ? [] : [CITY_POS[b]])];
    return [outward ? line : line.reverse()];
  });
}

const key = (a: CityId, b: CityId) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const drawn = new Set(ROUTE_LINES.map((route) => key(route.a, route.b)));
const undrawn = pack.cities.flatMap((city) => city.connections.filter((other) => !drawn.has(key(city.id, other))).map((other) => key(city.id, other)));
if (undrawn.length > 0) {
  throw new Error(`The measured board draws no route for: ${[...new Set(undrawn)].join(", ")}`);
}

export const CITY_RADIUS = 26;
export const CITY_HEAVY_STROKE = 5;
export const CITY_RIM = CITY_RADIUS + CITY_HEAVY_STROKE / 2;
export const SIGN_FACE = { size: 15, leading: 15, stroke: 3.4, spacing: 0.2 };

export type EdgeSign = {
  width: number;
  city: CityId;
  to: CityId;
  lines: readonly string[];
  at: SheetPoint;
  angle: number;
  align: CanvasTextAlign;
};

const EDGE_INSET = 3;
const leftAnchor = MAP_FRAME.x + EDGE_INSET;
const rightAnchor = MAP_FRAME.x + MAP_FRAME.width - EDGE_INSET;

export const EDGE_SIGNS: readonly EdgeSign[] = board.edgeRoutes.map((stub) => {
  const city = cityId(stub.city);
  const to = cityId(stub.to);
  const routeKey = `${city}|${to}`;
  const layout: Record<string, Pick<EdgeSign, "at" | "angle" | "align" | "width" | "lines">> = {
    "san-francisco|tokyo": { width: 38, at: { x: leftAnchor, y: 275 }, angle: 0, align: "left", lines: ["← TOKYO"] },
    "san-francisco|saigon": { width: 60, at: { x: leftAnchor, y: 306 }, angle: 0, align: "left", lines: ["← SAIGON"] },
    "los-angeles|sydney": { width: 62, at: { x: leftAnchor, y: 443 }, angle: 0, align: "left", lines: ["← SYDNEY"] },
    "tokyo|san-francisco": { width: 42, at: { x: rightAnchor - 1, y: 314 }, angle: 0, align: "right", lines: ["SAN", "FRANCISCO →"] },
    "saigon|san-francisco": { width: 100, at: { x: 1516, y: 424 }, angle: stub.label.angle, align: "center", lines: ["SAN FRANCISCO →"] },
    "sydney|los-angeles": { width: 60, at: { x: rightAnchor - 2, y: 724 }, angle: 0, align: "right", lines: ["LOS", "ANGELES →"] },
  };
  const placed = layout[routeKey];
  if (!placed) throw new Error("Missing Pacific route sign for " + routeKey);
  return { city, to, ...placed };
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
    case "san-francisco":
    case "new-york":
    case "pyongyang":
    case "tokyo":
    case "baghdad": return -(CITY_RADIUS + 15);
    default: return CITY_RADIUS + 15;
  }
}

const labelShifts: Partial<Record<CityId, number>> = {
  "san-francisco": 10,
  "los-angeles": 7,
  "mexico-city": 24,
  santiago: -6,
};

export function cityLabel(id: CityId, state?: CityStickerState) {
  return labelBox(id, cityObjectiveMarks(state).length > 0);
}

function labelBox(id: CityId, marked: boolean) {
  const { x, y } = CITY_POS[id];
  const shiftX = labelShifts[id] ?? 0;
  const offset = labelOffset(id);
  // Leave the Istanbul rim below Prague and the tags on north-facing plates clear.
  const lift = offset < 0 ? 16 : id === "prague" ? 1.5 : 1;
  const halfW = pack.cityById[id].name.length * 5 + (id === "warsaw" ? 11 : 4);
  return { x: x + shiftX, y: y + offset - (marked ? lift : 0), halfW, halfH: 11 };
}

type PrintBox = SheetPoint & { halfW: number; halfH: number };
type CityPrint = ReturnType<typeof cityPlate> & {
  house?: PrintBox; counter?: PrintBox; exposed?: PrintBox; center?: PrintBox;
};

const signs = EDGE_SIGNS.map(({ at, width, align, lines }) => ({
  x: at.x + (align === "left" ? width / 2 : align === "right" ? -width / 2 : 0),
  y: at.y, halfW: width / 2, halfH: (SIGN_FACE.size + SIGN_FACE.leading * (lines.length - 1) + SIGN_FACE.stroke) / 2,
}));

const badgeOffsets: { dx: number; dy: number; distance: number }[] = [];
for (let dx = -112; dx <= 112; dx += 4) {
  for (let dy = -112; dy <= 112; dy += 4) {
    const distance = Math.hypot(dx, dy);
    if (distance >= CITY_RIM + 8) badgeOffsets.push({ dx, dy, distance });
  }
}
badgeOffsets.sort((a, b) => a.distance - b.distance);

// Every painter and the 3D pieces share the same clearances, including adjoining cities' objectives.
export function mapPrints(stickers?: MapStickerState) {
  const blocked: PrintBox[] = [...signs];
  const prints = {} as Record<CityId, CityPrint>;
  for (const { id } of pack.cities) {
    const plate = cityPlate(id, stickers?.[id]);
    prints[id] = plate;
    blocked.push(plate.label, ...plate.tags);
  }
  for (const { id, printedSafehouse } of pack.cities) {
    const state = stickers?.[id];
    if (!printedSafehouse && !state) continue;
    const at = CITY_POS[id];
    const print = prints[id];
    function badge(halfW: number, halfH: number, preferredX: number, preferredY: number) {
      const nearby = blocked.filter(b => Math.abs(b.x - at.x) < 120 + b.halfW && Math.abs(b.y - at.y) < 120 + b.halfH);
      const cities = Object.values(CITY_POS).filter(c => Math.hypot(c.x - at.x, c.y - at.y) < 210);
      let best = Infinity;
      let spot: PrintBox | undefined;
      for (const { dx, dy, distance } of badgeOffsets) {
        if (distance >= best) break;
        const x = at.x + dx, y = at.y + dy;
        let score = distance + Math.hypot(dx - preferredX, dy - preferredY) / 2;
        if (score >= best || x - halfW < MAP_FRAME.x || x + halfW > MAP_FRAME.x + MAP_FRAME.width ||
          y - halfH < MAP_FRAME.y || y + halfH > MAP_FRAME.y + MAP_FRAME.height) continue;
        // Leave the right flank of north-facing cities available for a safehouse.
        if (preferredY && labelOffset(id) < 0 && dx > 0 && dx < 60 && Math.abs(dy) < 26) continue;
        if (nearby.some(b => Math.abs(b.x - x) < b.halfW + halfW + 2 && Math.abs(b.y - y) < b.halfH + halfH + 2)) continue;
        for (const city of cities) {
          const u = Math.abs(city.x - x), v = Math.abs(city.y - y);
          if (Math.hypot(Math.max(0, u - halfW), Math.max(0, v - halfH)) < CITY_RIM + 1) {
            score = Infinity;
            break;
          }
          if (city !== at) score += Math.max(0, distance + 5 - Math.hypot(u, v)) * 4;
        }
        if (score < best) {
          best = score;
          spot = { x, y, halfW, halfH };
        }
      }
      if (!spot) throw new Error("No space for a city sticker at " + id);
      blocked.push(spot);
      return spot;
    }
    if (printedSafehouse || state?.permanentSafehouse) print.house = badge(11, 14, 44, 0);
    if (state?.counterSurveillance) print.counter = badge(11, 8, -44, 0);
    const side = -Math.sign(labelOffset(id));
    if (state?.exposedIntensity != null) {
      // The shared Washington stand occupies the gap west of the two East Coast cities.
      const halfW = state.exposedIntensity ? 16 : 10.5;
      print.exposed = id === "new-york" ? badge(halfW, 10.5, 60, -24)
        : badge(halfW, 10.5, id === "washington" ? 40 : 0, side * 40);
    }
    if (state?.controlCenter) print.center = badge(10.5, 10.5, 32, side * 32);
  }
  return prints;
}

export function cityStickers(id: CityId, state?: CityStickerState) {
  return mapPrints({ [id]: state })[id];
}

/** The city whose tile is under a point on the sheet, with a little slack round the tile so its edge is not a miss. */
export function cityAt(at: SheetPoint, slack: number, stickers?: MapStickerState): CityId | null {
  let best: CityId | null = null;
  let bestDistance = Infinity;
  for (const city of pack.cities) {
    const tile = CITY_TILES[city.id].box;
    const dx = Math.max(tile.x - at.x, 0, at.x - (tile.x + tile.width));
    const dy = Math.max(tile.y - at.y, 0, at.y - (tile.y + tile.height));
    const state = stickers?.[city.id];
    const { label, tags } = cityPlate(city.id, state);
    const center = CITY_POS[city.id];
    const rim = Math.hypot(at.x - center.x, at.y - center.y) - CITY_RIM;
    if (rim <= 0) return city.id;
    let distance = Math.min(rim, Math.hypot(dx, dy));
    for (const box of [label, ...tags]) {
      const d = Math.hypot(Math.max(0, Math.abs(at.x - box.x) - box.halfW), Math.max(0, Math.abs(at.y - box.y) - box.halfH));
      if (d === 0) return city.id;
      distance = Math.min(distance, d);
    }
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
