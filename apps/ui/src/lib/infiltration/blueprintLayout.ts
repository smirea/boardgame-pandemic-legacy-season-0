import {
  canSatisfySecurityTokens,
  createMilestoneScenario,
  pack,
  reject,
  type Affiliation,
  type CardId,
  type CityId,
  type InfiltrationSiteId,
  type PearlDoorNumber,
  type PlayerId,
  type RegionId,
  type RoomId,
  type SeatId,
  type SecuritySymbol,
  type World,
} from "@repo/game";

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

export type PearlDoorGroup = {
  door: PearlDoorNumber;
  rooms: readonly RoomBox[];
  box: { x: number; y: number; w: number; h: number };
  barbedWall?: { x1: number; y1: number; x2: number; y2: number };
};

export const SITE_LAYOUTS: Record<InfiltrationSiteId, SiteBlueprintLayout> = {
  "sabik-safehouse": {
    siteId: "sabik-safehouse",
    viewW: 980,
    viewH: 460,
    sheetCode: "OPS 70–71 · MEXICO CITY",
    compass: { x: 64, y: 404 },
    rooms: [
      { id: "ss-entrance", x: 54, y: 126, w: 204, h: 196 },
      { id: "ss-front-room", x: 388, y: 126, w: 204, h: 196, mopUp: true },
      { id: "ss-basement", x: 722, y: 126, w: 204, h: 196, objective: true },
    ],
  },
  "sabik-hq": {
    siteId: "sabik-hq",
    viewW: 1040,
    viewH: 520,
    sheetCode: "OPS 72–73 · LENINGRAD",
    compass: { x: 64, y: 464 },
    rooms: [
      { id: "hq-entrance", x: 46, y: 176, w: 208, h: 174 },
      { id: "hq-office", x: 412, y: 80, w: 216, h: 154 },
      { id: "hq-security", x: 412, y: 298, w: 216, h: 154 },
      { id: "hq-secret-annex", x: 786, y: 176, w: 208, h: 174, objective: true },
    ],
  },
  langley: {
    siteId: "langley",
    viewW: 1040,
    viewH: 520,
    sheetCode: "OPS 74–75 · WASHINGTON D.C.",
    compass: { x: 64, y: 464 },
    rooms: [
      { id: "lg-entrance", x: 46, y: 176, w: 208, h: 174 },
      { id: "lg-briefing-room", x: 412, y: 80, w: 216, h: 154 },
      { id: "lg-armory", x: 412, y: 298, w: 216, h: 154 },
      { id: "lg-cold-storage", x: 786, y: 176, w: 208, h: 174, objective: true },
    ],
  },
  pearl: {
    siteId: "pearl",
    viewW: 1296,
    viewH: 640,
    sheetCode: "BOX 0003 · NOVOSIBIRSK",
    // Open upper-left corner clear of all 14 areas and every corridor.
    compass: { x: 116, y: 128 },
    // Planar 14-door blueprint matching printed PEARL Compound topology:
    // Areas 8 (Records+Archives), 10 (Medical Ward+Director's Office), and 11 (Access Panel+Manufacturing Facility)
    // sit as directly adjacent room pairs under ONE unified sealed door flap separated by a barbed non-connecting wall.
    rooms: [
      // Col 0: Gatehouse (D2), Entrance (D1), Courtyard (D6)
      { id: "pearl-gatehouse", x: 28, y: 214, w: 178, h: 100, mopUp: true },
      { id: "pearl-entrance", x: 28, y: 362, w: 178, h: 100 },
      { id: "pearl-courtyard", x: 28, y: 510, w: 178, h: 100 },

      // Col 1: Loading Dock (D3), Monitoring Room (D7)
      { id: "pearl-loading-dock", x: 272, y: 74, w: 180, h: 100 },
      { id: "pearl-monitoring-room", x: 272, y: 292, w: 180, h: 104 },

      // Area 11 (unified horizontal door): Access Panel (left) + Manufacturing Facility (right)
      { id: "pearl-access-panel", x: 272, y: 510, w: 192, h: 100 },
      { id: "pearl-manufacturing-facility", x: 480, y: 510, w: 196, h: 100 },

      // Col 2: Barracks (D4) + Area 8 (unified vertical door: Records Room top + Archives bottom)
      { id: "pearl-barracks", x: 516, y: 74, w: 186, h: 100, mopUp: true },
      { id: "pearl-records-room", x: 516, y: 212, w: 186, h: 100 },
      { id: "pearl-archives", x: 516, y: 328, w: 186, h: 100 },

      // Col 3: Control Room (D5), Holding Cells (D9), Greenhouse (D13), Clinical Trial Room (D12)
      { id: "pearl-control-room", x: 768, y: 74, w: 188, h: 100 },
      { id: "pearl-holding-cells", x: 768, y: 218, w: 188, h: 100 },
      { id: "pearl-greenhouse", x: 768, y: 364, w: 188, h: 100, mopUp: true },
      { id: "pearl-clinical-trial-room", x: 768, y: 510, w: 188, h: 100 },

      // Col 4: Area 10 (unified vertical door: Medical Ward top + Director's Office bottom) + Laboratory (D14)
      { id: "pearl-medical-ward", x: 1016, y: 74, w: 186, h: 100 },
      { id: "pearl-directors-office", x: 1016, y: 190, w: 186, h: 100 },
      { id: "pearl-laboratory", x: 1016, y: 364, w: 186, h: 110, objective: true },
    ],
  },
};

/** Groups PEARL Compound rooms into their 14 physical dossier doors (Areas 8, 10, 11 span two adjacent rooms each). */
export function buildPearlDoorGroups(layout: SiteBlueprintLayout): readonly PearlDoorGroup[] {
  const byDoor = new Map<PearlDoorNumber, RoomBox[]>();
  for (const box of layout.rooms) {
    const door = pack.roomById[box.id]?.pearlDoor;
    if (!door) continue;
    const list = byDoor.get(door) ?? [];
    list.push(box);
    byDoor.set(door, list);
  }
  const groups: PearlDoorGroup[] = [];
  for (const [door, rooms] of [...byDoor.entries()].toSorted(([a], [b]) => a - b)) {
    const minX = Math.min(...rooms.map((r) => r.x));
    const minY = Math.min(...rooms.map((r) => r.y));
    const maxX = Math.max(...rooms.map((r) => r.x + r.w));
    const maxY = Math.max(...rooms.map((r) => r.y + r.h));
    let barbedWall: PearlDoorGroup["barbedWall"];
    if (rooms.length === 2) {
      const [a, b] = rooms;
      if (Math.abs(a!.x - b!.x) < 12) {
        const midY = (Math.min(a!.y + a!.h, b!.y + b!.h) + Math.max(a!.y, b!.y)) / 2;
        barbedWall = { x1: minX + 4, y1: midY, x2: maxX - 4, y2: midY };
      } else {
        const midX = (Math.min(a!.x + a!.w, b!.x + b!.w) + Math.max(a!.x, b!.x)) / 2;
        barbedWall = { x1: midX, y1: minY + 4, x2: midX, y2: maxY - 4 };
      }
    }
    groups.push({
      door,
      rooms,
      box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
      barbedWall,
    });
  }
  return groups;
}

export type SampleHandCard = {
  cityId: CityId;
  cardId: CardId;
  name: string;
  keypad: number;
  region: RegionId;
  affiliation: Affiliation;
};

// Covers Asia, Europe, Africa, South America + Allied/Neutral/Soviet + keypads 1,3,5,7,8 so every site & PEARL preset is playable.
const SAMPLE_HAND_IDS: readonly CityId[] = ["hanoi", "moscow", "cairo", "bogota", "paris"];

/** Derived directly from `@repo/game` `pack.cities` so keypad, region, and affiliation match printed CityCard faces 1:1. */
export const SAMPLE_INFILTRATION_HAND: readonly SampleHandCard[] = SAMPLE_HAND_IDS.map((cityId) => {
  const city = pack.cities.find((c) => c.id === cityId)!;
  return {
    cityId,
    cardId: `sample-city-${cityId}` as CardId,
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

/** Readable summary of a Security token symbol for hover inspection slips. */
export function describeSecurityToken(token: SecuritySymbol): string {
  if (token.kind === "keypad") return `Keypad ${token.value}`;
  if (token.kind === "region") return pack.regionNames[token.region];
  return `${token.affiliation[0]!.toUpperCase()}${token.affiliation.slice(1)} City`;
}

// One cached clean `@repo/game` base World so the infiltration legality oracle queries `@repo/game` `reject()` directly.
let baseOracleWorld: World | null = null;
function getBaseOracleWorld(): World {
  if (!baseOracleWorld) {
    baseOracleWorld = createMilestoneScenario("prologue-play", { playerCount: 2, seed: 42 }).state.world;
  }
  return structuredClone(baseOracleWorld);
}

export type InfiltrationOracle = {
  checkInfiltrate: (to: RoomId, selectedIndices: readonly number[]) => string | null;
  checkUnlockHatchway: (edgeId: string, selectedIndices: readonly number[]) => string | null;
  matchesToken: (selectedIndices: readonly number[], token: SecuritySymbol) => boolean;
};

/**
 * Single legality oracle backed directly by `@repo/game`'s `reject()` and `canSatisfySecurityTokens()`.
 * Never duplicates Rule R, Rule S, Rule U, or Portable Computing Device checks in UI code.
 */
export function createInfiltrationOracle(params: {
  siteId: InfiltrationSiteId;
  pawnRoom: RoomId;
  revealedTokens: Record<string, boolean>;
  tokenOverrides: Record<string, SecuritySymbol>;
  tunnels: Record<string, boolean>;
  portableComputer: boolean;
}): InfiltrationOracle {
  const world = getBaseOracleWorld();
  const game = world.game!;
  const seat: SeatId = game.active;
  const player: PlayerId = world.table.seats.find((s) => s.seat === seat)!.player;
  const siteDef = pack.sites[params.siteId];

  // Enable printed infiltration rules (P, Q, R, S, U) and reserve Tunnel stickers.
  for (const rule of ["P", "Q", "R", "S", "U"] as const) {
    if (!world.campaign.rules.includes(rule)) world.campaign.rules.push(rule);
  }
  world.campaign.availableTunnels = 5;
  world.campaign.pearlTunnels = Object.entries(params.tunnels)
    .filter(([, open]) => open)
    .map(([key]) => key.split(":")[1]!);

  // Sync active player's hand, infiltration position, and optional Portable Computing Device gear.
  const playerState = game.players[seat];
  playerState.infiltration = { site: params.siteId, room: params.pawnRoom };
  playerState.hand = SAMPLE_INFILTRATION_HAND.map((c) => c.cardId);
  for (const c of SAMPLE_INFILTRATION_HAND) {
    game.playerCards[c.cardId] = { id: c.cardId, kind: "city", city: c.cityId };
  }
  const passportColor = playerState.passport ?? "green";
  const activeAff = siteDef.requiredAffiliation;
  playerState.passport = passportColor;
  playerState.activeAlias = activeAff;
  const aliasPage = world.campaign.passports[passportColor].aliases[activeAff];
  aliasPage.created = true;
  aliasPage.burned = false;
  aliasPage.assets = params.portableComputer
    ? [{ id: "portable-computing-device", city: null, dead: false, boxesChecked: 0 }]
    : [];

  // Populate active site tokens matching current revealed & swapped state.
  const tokens: { id: string; edgeId: string; slotIndex: number; symbol: SecuritySymbol; revealed: boolean }[] = [];
  for (const edge of siteDef.edges) {
    if (edge.hatchway) continue;
    const base = securityTokensForEdge(edge.id, edge.securitySlots, params.siteId);
    base.forEach((sym, idx) => {
      const key = `${params.siteId}:${edge.id}:${idx}`;
      tokens.push({
        id: key,
        edgeId: edge.id,
        slotIndex: idx,
        symbol: params.tokenOverrides[key] ?? sym,
        revealed: Boolean(params.revealedTokens[key]),
      });
    });
  }
  game.infiltrationSites[params.siteId] = { site: params.siteId, tokens };

  const cardsFromIndices = (indices: readonly number[]) =>
    indices.map((i) => SAMPLE_INFILTRATION_HAND[i]?.cardId).filter((id): id is CardId => Boolean(id));

  return {
    checkInfiltrate(to, selectedIndices) {
      return reject(world, {
        type: "ACTION",
        player,
        action: { a: "infiltrate", to, revealCards: cardsFromIndices(selectedIndices) },
      });
    },
    checkUnlockHatchway(edgeId, selectedIndices) {
      return reject(world, {
        type: "ACTION",
        player,
        action: { a: "unlock-hatchway", edgeId, cards: cardsFromIndices(selectedIndices) },
      });
    },
    matchesToken(selectedIndices, token) {
      const ids = cardsFromIndices(selectedIndices);
      return ids.some((cardId) => canSatisfySecurityTokens(world, seat, [token], [cardId]));
    },
  };
}

export type CorridorPath = {
  points: readonly [number, number][];
  mx: number;
  my: number;
};

/**
 * Computes exact doorway wall-to-wall polyline endpoints and midpoint between two room boxes so corridor lines
 * terminate cleanly at drafted doorway jambs and security token clusters sit dead-center in open gutter space.
 * Handles PEARL `p-e8` (Courtyard -> Monitoring Room) orthogonally clear of Entrance, and `p-h4` (Medical Ward -> Laboratory)
 * via a dedicated outer-right lane cleanly clear of Director's Office and the outer dashed border.
 */
export function corridorGeometry(edgeId: string, a: RoomBox, b: RoomBox): CorridorPath {
  if (edgeId === "p-e8") {
    const startX = a.x + a.w;
    const startY = a.y + 16;
    const gutterX = a.x + a.w + 32;
    const shelfY = Math.round((b.y + b.h + a.y) / 2);
    const endX = Math.round(b.x + b.w * 0.48);
    const endY = b.y + b.h;
    return {
      points: [
        [startX, startY],
        [gutterX, startY],
        [gutterX, shelfY],
        [endX, shelfY],
        [endX, endY],
      ],
      mx: Math.round((gutterX + endX) / 2 + 12),
      my: shelfY,
    };
  }

  if (edgeId === "p-h4") {
    const startX = a.x + a.w;
    const startY = a.y + a.h * 0.5;
    const endX = b.x + b.w;
    const endY = b.y + b.h * 0.5;
    const laneX = Math.max(startX, endX) + 42;
    return {
      points: [
        [startX, startY],
        [laneX, startY],
        [laneX, endY],
        [endX, endY],
      ],
      mx: laneX,
      my: (startY + endY) / 2,
    };
  }

  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const bx = b.x + b.w / 2;
  const by = b.y + b.h / 2;
  const dx = bx - ax;
  const dy = by - ay;

  const clipFromCenter = (box: RoomBox, dirX: number, dirY: number): [number, number] => {
    const hw = box.w / 2;
    const hh = box.h / 2;
    const tx = Math.abs(dirX) > 1e-4 ? hw / Math.abs(dirX) : Infinity;
    const ty = Math.abs(dirY) > 1e-4 ? hh / Math.abs(dirY) : Infinity;
    const t = Math.min(tx, ty);
    return [box.x + hw + dirX * t, box.y + hh + dirY * t];
  };

  const p1 = clipFromCenter(a, dx, dy);
  const p2 = clipFromCenter(b, -dx, -dy);
  return {
    points: [p1, p2],
    mx: (p1[0] + p2[0]) / 2,
    my: (p1[1] + p2[1]) / 2,
  };
}
