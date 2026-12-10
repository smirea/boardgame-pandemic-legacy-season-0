import { pack } from "@repo/game";
import type { Affiliation, CityId, InfiltrationSiteId, RegionId, RoomId, SecuritySymbol } from "@repo/game";

export type RoomBox = {
  id: RoomId;
  x: number;
  y: number;
  w: number;
  h: number;
  mopUp?: boolean;
  objective?: boolean;
};

export type SiteBlueprintLayout = {
  siteId: InfiltrationSiteId;
  viewW: number;
  viewH: number;
  sheetCode: string;
  compass: { x: number; y: number };
  rooms: readonly RoomBox[];
};

export const SITE_LAYOUTS: Record<InfiltrationSiteId, SiteBlueprintLayout> = {
  "sabik-safehouse": {
    siteId: "sabik-safehouse",
    viewW: 980,
    viewH: 480,
    sheetCode: "OPS 70–71 · MEXICO CITY",
    compass: { x: 60, y: 428 },
    rooms: [
      { id: "ss-entrance", x: 54, y: 132, w: 204, h: 208 },
      { id: "ss-front-room", x: 388, y: 132, w: 204, h: 208, mopUp: true },
      { id: "ss-basement", x: 722, y: 132, w: 204, h: 208, objective: true },
    ],
  },
  "sabik-hq": {
    siteId: "sabik-hq",
    viewW: 1040,
    viewH: 540,
    sheetCode: "OPS 72–73 · LENINGRAD",
    compass: { x: 64, y: 486 },
    rooms: [
      { id: "hq-entrance", x: 46, y: 186, w: 208, h: 184 },
      { id: "hq-office", x: 412, y: 84, w: 216, h: 162 },
      { id: "hq-security", x: 412, y: 312, w: 216, h: 162 },
      { id: "hq-secret-annex", x: 786, y: 186, w: 208, h: 184, objective: true },
    ],
  },
  langley: {
    siteId: "langley",
    viewW: 1040,
    viewH: 540,
    sheetCode: "OPS 74–75 · WASHINGTON D.C.",
    compass: { x: 64, y: 486 },
    rooms: [
      { id: "lg-entrance", x: 46, y: 186, w: 208, h: 184 },
      { id: "lg-briefing-room", x: 412, y: 84, w: 216, h: 162 },
      { id: "lg-armory", x: 412, y: 312, w: 216, h: 162 },
      { id: "lg-cold-storage", x: 786, y: 186, w: 208, h: 184, objective: true },
    ],
  },
  pearl: {
    siteId: "pearl",
    viewW: 1240,
    viewH: 680,
    sheetCode: "BOX 0003 FALSE BOTTOM · NOVOSIBIRSK",
    // Open lower-center courtyard slot completely clear of all 17 rooms.
    compass: { x: 620, y: 608 },
    // Planar 5x4 grid with 84-unit horizontal and 52-unit vertical corridor gutters so zero tokens intersect rooms.
    rooms: [
      // Row 0 (starts at y=82 clear of top titleblock band)
      { id: "pearl-loading-dock", x: 38, y: 82, w: 166, h: 104 },
      { id: "pearl-barracks", x: 288, y: 82, w: 166, h: 104, mopUp: true },
      { id: "pearl-control-room", x: 538, y: 82, w: 166, h: 104 },
      { id: "pearl-medical-ward", x: 788, y: 82, w: 166, h: 104 },
      // Row 1
      { id: "pearl-gatehouse", x: 38, y: 238, w: 166, h: 104, mopUp: true },
      { id: "pearl-records-room", x: 288, y: 238, w: 166, h: 104 },
      { id: "pearl-holding-cells", x: 538, y: 238, w: 166, h: 104 },
      { id: "pearl-directors-office", x: 788, y: 238, w: 166, h: 104 },
      { id: "pearl-laboratory", x: 1038, y: 238, w: 166, h: 104, objective: true },
      // Row 2
      { id: "pearl-entrance", x: 38, y: 394, w: 166, h: 104 },
      { id: "pearl-monitoring-room", x: 288, y: 394, w: 166, h: 104 },
      { id: "pearl-archives", x: 538, y: 394, w: 166, h: 104 },
      { id: "pearl-greenhouse", x: 788, y: 394, w: 166, h: 104, mopUp: true },
      // Row 3
      { id: "pearl-courtyard", x: 38, y: 550, w: 166, h: 104 },
      { id: "pearl-access-panel", x: 288, y: 550, w: 166, h: 104 },
      { id: "pearl-clinical-trial-room", x: 788, y: 550, w: 166, h: 104 },
      { id: "pearl-manufacturing-facility", x: 1038, y: 550, w: 166, h: 104 },
    ],
  },
};

export type SampleHandCard = {
  cityId: CityId;
  name: string;
  keypad: number;
  region: RegionId;
  affiliation: Affiliation;
};

const SAMPLE_HAND_IDS: readonly CityId[] = ["moscow", "paris", "cairo", "tokyo", "london"];

/** Derived directly from `@repo/game` `pack.cities` so keypad, region, and affiliation match printed CityCard faces 1:1. */
export const SAMPLE_INFILTRATION_HAND: readonly SampleHandCard[] = SAMPLE_HAND_IDS.map((cityId) => {
  const city = pack.cities.find((c) => c.id === cityId)!;
  return {
    cityId,
    name: city.name,
    keypad: city.keypad,
    region: city.region,
    affiliation: city.affiliation,
  };
});

/** Deterministic sample Security tokens assigned to each corridor slot for workbench inspection. */
export function securityTokensForEdge(edgeId: string, slots: number, siteId: InfiltrationSiteId): SecuritySymbol[] {
  const pool = siteId === "pearl" ? pack.box0003Tokens : pack.box0006Tokens;
  let hash = 0;
  for (let i = 0; i < edgeId.length; i++) hash = (hash * 31 + edgeId.charCodeAt(i)) >>> 0;
  const out: SecuritySymbol[] = [];
  for (let i = 0; i < slots; i++) {
    out.push(pool[(hash + i * 5) % pool.length]!);
  }
  return out;
}

/** Rule R + optional Portable Computing Device (+-1 keypad) single-card check. */
export function cardSatisfiesToken(card: SampleHandCard, token: SecuritySymbol, portableComputer: boolean): boolean {
  if (token.kind === "keypad") {
    return portableComputer ? Math.abs(card.keypad - token.value) <= 1 : card.keypad === token.value;
  }
  if (token.kind === "region") return card.region === token.region;
  return card.affiliation === token.affiliation;
}

/**
 * Exact `@repo/game` Rule R check: each selected City card may simultaneously satisfy up to ONE keypad token,
 * ONE region token, AND ONE affiliation token (never two tokens of the same kind from a single card).
 */
export function cardsSatisfyTokens(
  cards: readonly SampleHandCard[],
  tokens: readonly SecuritySymbol[],
  portableComputer: boolean,
): boolean {
  if (tokens.length === 0) return true;
  if (cards.length === 0) return false;
  const used = cards.map(() => ({ keypad: false, region: false, affiliation: false }));

  function assign(idx: number): boolean {
    if (idx === tokens.length) return true;
    const tok = tokens[idx]!;
    for (let c = 0; c < cards.length; c++) {
      if (used[c]![tok.kind]) continue;
      if (!cardSatisfiesToken(cards[c]!, tok, portableComputer)) continue;
      used[c]![tok.kind] = true;
      if (assign(idx + 1)) return true;
      used[c]![tok.kind] = false;
    }
    return false;
  }

  return assign(0);
}

/** Readable summary of a Security token symbol for non-blocking rule feedback. */
export function describeSecurityToken(token: SecuritySymbol): string {
  if (token.kind === "keypad") return `Keypad ${token.value}`;
  if (token.kind === "region") return pack.regionNames[token.region];
  return `${token.affiliation[0]!.toUpperCase()}${token.affiliation.slice(1)} City`;
}

/**
 * Computes exact doorway wall-to-wall segment endpoints and midpoint between two room boxes so corridor lines
 * terminate cleanly at drafted doorway jambs and security token clusters sit dead-center in open gutter space.
 */
export function corridorGeometry(a: RoomBox, b: RoomBox) {
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const bx = b.x + b.w / 2;
  const by = b.y + b.h / 2;
  const dx = bx - ax;
  const dy = by - ay;

  const clipFromCenter = (box: RoomBox, dirX: number, dirY: number) => {
    const hw = box.w / 2;
    const hh = box.h / 2;
    const tx = Math.abs(dirX) > 1e-4 ? hw / Math.abs(dirX) : Infinity;
    const ty = Math.abs(dirY) > 1e-4 ? hh / Math.abs(dirY) : Infinity;
    const t = Math.min(tx, ty);
    return { x: box.x + hw + dirX * t, y: box.y + hh + dirY * t };
  };

  const p1 = clipFromCenter(a, dx, dy);
  const p2 = clipFromCenter(b, -dx, -dy);
  return {
    x1: p1.x,
    y1: p1.y,
    x2: p2.x,
    y2: p2.y,
    mx: (p1.x + p2.x) / 2,
    my: (p1.y + p2.y) / 2,
    vertical: Math.abs(dy) > Math.abs(dx) * 1.4,
  };
}
