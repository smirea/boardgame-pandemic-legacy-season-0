import type { CityId } from "@repo/game";
import type { SheetPoint } from "./mapData.ts";

/**
 * Cities situated directly on navigable ocean/sea coastlines on the 1962 world map.
 * Traveling between ANY two coastal cities morphs the agent into a 1962 Coastal Spy Launch
 * that navigates strictly along open-water shipping lanes avoiding all land masses.
 */
export const COASTAL_CITIES = new Set<CityId>([
  "san-francisco",
  "los-angeles",
  "new-york",
  "washington",
  "havana",
  "lima",
  "santiago",
  "buenos-aires",
  "sao-paulo",
  "london",
  "madrid",
  "rome",
  "istanbul",
  "leningrad",
  "algiers",
  "cairo",
  "lagos",
  "leopoldville",
  "bombay",
  "calcutta",
  "bangkok",
  "saigon",
  "shanghai",
  "osaka",
  "tokyo",
  "manila",
  "jakarta",
  "sydney",
]);

export function isCoastalCity(city: CityId): boolean {
  return COASTAL_CITIES.has(city);
}

/** Open-ocean shipping-lane waypoints plotted strictly over painted blue water in 1600×900 sheet space. */
export const SEA_WAYPOINTS: Record<string, SheetPoint> = {
  // Eastern Pacific (Americas West Coast)
  "epac-sf": { x: 66, y: 282 },
  "epac-la": { x: 60, y: 362 },
  "epac-mex": { x: 138, y: 492 },
  "epac-panama": { x: 278, y: 530 },
  "epac-peru": { x: 292, y: 658 },
  "epac-chile": { x: 288, y: 794 },
  "cape-horn-w": { x: 296, y: 868 },
  "cape-horn-e": { x: 424, y: 868 },

  // Panama Canal + Caribbean + Western Atlantic
  "panama-canal": { x: 306, y: 504 },
  "carib-panama": { x: 336, y: 484 },
  "carib-hav": { x: 364, y: 416 },
  "florida-strait": { x: 412, y: 404 },
  "carib-windward": { x: 408, y: 458 },
  "watl-dc": { x: 448, y: 332 },
  "watl-ny": { x: 468, y: 248 },
  "mid-natl": { x: 556, y: 264 },
  "watl-sargasso": { x: 492, y: 422 },
  "satl-recife": { x: 578, y: 576 },
  "satl-sp": { x: 540, y: 714 },
  "satl-ba": { x: 492, y: 804 },
  "mid-satl": { x: 636, y: 726 },

  // Eastern Atlantic, North Sea & Baltic Sea (clears Scotland, Norway, Denmark, and West Africa bulge)
  "eatl-uk-w": { x: 630, y: 224 },
  "scottish-n": { x: 678, y: 158 },
  "north-sea": { x: 748, y: 174 },
  "skagerrak": { x: 794, y: 148 },
  "kattegat": { x: 822, y: 158 },
  "baltic-s": { x: 848, y: 176 },
  "baltic-mid": { x: 876, y: 148 },
  "baltic-fin": { x: 924, y: 102 },
  "eatl-biscay": { x: 622, y: 284 },
  "eatl-gib-w": { x: 612, y: 358 },
  "eatl-canary": { x: 584, y: 454 },
  "eatl-dakar": { x: 590, y: 528 },
  "eatl-guinea": { x: 680, y: 562 },
  "eatl-angola": { x: 756, y: 612 },
  "cape-good-hope-w": { x: 760, y: 768 },
  "cape-good-hope-s": { x: 846, y: 818 },
  "cape-good-hope-e": { x: 954, y: 782 },

  // Mediterranean, Aegean & Suez / Red Sea
  "gibraltar": { x: 676, y: 358 },
  "med-west": { x: 756, y: 358 },
  "med-tyrr": { x: 806, y: 340 },
  "med-central": { x: 832, y: 368 },
  "med-aegean": { x: 886, y: 344 },
  "med-east": { x: 898, y: 368 },
  "suez": { x: 926, y: 392 },
  "red-sea-n": { x: 944, y: 434 },
  "red-sea-s": { x: 976, y: 488 },
  "aden": { x: 1018, y: 504 },

  // Indian Ocean, Strait of Malacca, Sunda Strait & Australia (clears Madagascar, Sumatra, Papua, Australia)
  "somalia-e": { x: 1048, y: 562 },
  "madagascar-e": { x: 1038, y: 670 },
  "arabian-w": { x: 1066, y: 488 },
  "arabian-bom": { x: 1102, y: 506 },
  "ind-srilanka": { x: 1152, y: 580 },
  "bay-bengal-s": { x: 1200, y: 520 },
  "bay-bengal-n": { x: 1196, y: 452 },
  "andaman": { x: 1240, y: 524 },
  "malacca-n": { x: 1266, y: 558 },
  "singapore": { x: 1314, y: 588 },
  "java-w": { x: 1248, y: 632 },
  "sunda": { x: 1306, y: 620 },
  "java-e": { x: 1340, y: 626 },
  "banda": { x: 1412, y: 616 },
  "new-guinea-n": { x: 1518, y: 608 },
  "ind-central": { x: 1094, y: 688 },
  "aus-w": { x: 1266, y: 768 },
  "aus-s": { x: 1418, y: 846 },
  "tasman": { x: 1540, y: 786 },

  // South China Sea & Western Pacific (clears Taiwan & Japan)
  "scs-s": { x: 1334, y: 558 },
  "scs-saigon": { x: 1364, y: 466 },
  "scs-manila": { x: 1378, y: 564 },
  "phil-sea": { x: 1466, y: 512 },
  "coral-sea": { x: 1556, y: 672 },
  "ecs-taiwan": { x: 1416, y: 404 },
  "ecs-shanghai": { x: 1402, y: 346 },
  "ryukyu": { x: 1448, y: 376 },
  "wpac-osaka": { x: 1506, y: 370 },
  "wpac-tokyo": { x: 1536, y: 296 },
};

/** Harbor gate node(s) connecting each coastal city directly into the open-water lane network. */
export const CITY_HARBOR_GATE: Partial<Record<CityId, readonly string[]>> = {
  "san-francisco": ["epac-sf"],
  "los-angeles": ["epac-la"],
  "new-york": ["watl-ny"],
  washington: ["watl-dc"],
  havana: ["carib-hav"],
  lima: ["epac-peru"],
  santiago: ["epac-chile"],
  "buenos-aires": ["satl-ba"],
  "sao-paulo": ["satl-sp"],
  london: ["eatl-uk-w", "north-sea"],
  madrid: ["eatl-biscay", "eatl-gib-w"],
  rome: ["med-tyrr"],
  istanbul: ["med-aegean"],
  leningrad: ["baltic-fin"],
  algiers: ["med-west"],
  cairo: ["med-east", "suez"],
  lagos: ["eatl-guinea"],
  leopoldville: ["eatl-angola"],
  bombay: ["arabian-bom"],
  calcutta: ["bay-bengal-n"],
  bangkok: ["andaman"],
  saigon: ["scs-saigon"],
  shanghai: ["ecs-shanghai"],
  osaka: ["wpac-osaka"],
  tokyo: ["wpac-tokyo"],
  manila: ["scs-manila"],
  jakarta: ["java-w", "sunda"],
  sydney: ["tasman"],
};

/** Undirected open-water shipping lanes — every segment stays strictly over painted ocean/canal water. */
export const SEA_LANES: readonly [string, string][] = [
  // Eastern Pacific chain + Panama Canal
  ["epac-sf", "epac-la"],
  ["epac-la", "epac-mex"],
  ["epac-mex", "epac-panama"],
  ["epac-panama", "panama-canal"],
  ["panama-canal", "carib-panama"],
  ["epac-panama", "epac-peru"],
  ["epac-peru", "epac-chile"],
  ["epac-chile", "cape-horn-w"],
  ["cape-horn-w", "cape-horn-e"],
  ["cape-horn-e", "satl-ba"],

  // Caribbean & North/South Atlantic
  ["carib-panama", "carib-hav"],
  ["carib-panama", "carib-windward"],
  ["carib-hav", "florida-strait"],
  ["florida-strait", "watl-dc"],
  ["florida-strait", "watl-sargasso"],
  ["carib-windward", "watl-sargasso"],
  ["watl-dc", "watl-ny"],
  ["watl-dc", "watl-sargasso"],
  ["watl-ny", "mid-natl"],
  ["watl-ny", "watl-sargasso"],
  ["mid-natl", "eatl-uk-w"],
  ["mid-natl", "eatl-biscay"],
  ["mid-natl", "watl-sargasso"],
  ["watl-sargasso", "eatl-biscay"],
  ["watl-sargasso", "eatl-gib-w"],
  ["watl-sargasso", "eatl-canary"],
  ["watl-sargasso", "satl-recife"],
  ["satl-recife", "satl-sp"],
  ["satl-recife", "eatl-canary"],
  ["satl-recife", "eatl-dakar"],
  ["satl-recife", "eatl-guinea"],
  ["satl-sp", "satl-ba"],
  ["satl-sp", "mid-satl"],
  ["satl-ba", "mid-satl"],
  ["mid-satl", "eatl-guinea"],
  ["mid-satl", "eatl-angola"],
  ["mid-satl", "cape-good-hope-w"],

  // Eastern Atlantic, North Sea & Baltic Sea
  ["eatl-uk-w", "eatl-biscay"],
  ["eatl-uk-w", "scottish-n"],
  ["scottish-n", "north-sea"],
  ["north-sea", "skagerrak"],
  ["skagerrak", "kattegat"],
  ["kattegat", "baltic-s"],
  ["baltic-s", "baltic-mid"],
  ["baltic-mid", "baltic-fin"],
  ["eatl-biscay", "eatl-gib-w"],
  ["eatl-gib-w", "gibraltar"],
  ["eatl-gib-w", "eatl-canary"],
  ["eatl-canary", "eatl-dakar"],
  ["eatl-dakar", "eatl-guinea"],
  ["eatl-guinea", "eatl-angola"],
  ["eatl-angola", "cape-good-hope-w"],
  ["cape-good-hope-w", "cape-good-hope-s"],
  ["cape-good-hope-s", "cape-good-hope-e"],

  // Mediterranean & Suez Canal / Red Sea
  ["gibraltar", "med-west"],
  ["med-west", "med-tyrr"],
  ["med-west", "med-central"],
  ["med-tyrr", "med-central"],
  ["med-central", "med-aegean"],
  ["med-central", "med-east"],
  ["med-aegean", "med-east"],
  ["med-east", "suez"],
  ["suez", "red-sea-n"],
  ["red-sea-n", "red-sea-s"],
  ["red-sea-s", "aden"],

  // Indian Ocean, Strait of Malacca, Sunda Strait & Australia
  ["aden", "arabian-w"],
  ["aden", "somalia-e"],
  ["somalia-e", "madagascar-e"],
  ["madagascar-e", "cape-good-hope-e"],
  ["madagascar-e", "ind-central"],
  ["somalia-e", "ind-central"],
  ["arabian-w", "arabian-bom"],
  ["arabian-w", "ind-central"],
  ["arabian-bom", "ind-srilanka"],
  ["arabian-bom", "ind-central"],
  ["ind-srilanka", "bay-bengal-s"],
  ["ind-srilanka", "ind-central"],
  ["ind-srilanka", "java-w"],
  ["bay-bengal-s", "bay-bengal-n"],
  ["bay-bengal-s", "andaman"],
  ["andaman", "malacca-n"],
  ["malacca-n", "singapore"],
  ["singapore", "scs-s"],
  ["singapore", "sunda"],
  ["java-w", "sunda"],
  ["sunda", "java-e"],
  ["java-w", "aus-w"],
  ["java-w", "ind-central"],
  ["cape-good-hope-e", "ind-central"],
  ["ind-central", "aus-w"],
  ["aus-w", "aus-s"],
  ["aus-s", "tasman"],

  // South China Sea & Western Pacific
  ["java-e", "scs-s"],
  ["java-e", "banda"],
  ["banda", "scs-manila"],
  ["banda", "new-guinea-n"],
  ["new-guinea-n", "coral-sea"],
  ["new-guinea-n", "phil-sea"],
  ["scs-s", "scs-saigon"],
  ["scs-s", "scs-manila"],
  ["scs-saigon", "scs-manila"],
  ["scs-saigon", "ecs-taiwan"],
  ["scs-manila", "phil-sea"],
  ["scs-manila", "ecs-taiwan"],
  ["phil-sea", "coral-sea"],
  ["phil-sea", "wpac-osaka"],
  ["phil-sea", "wpac-tokyo"],
  ["phil-sea", "ryukyu"],
  ["coral-sea", "tasman"],
  ["ecs-taiwan", "ecs-shanghai"],
  ["ecs-taiwan", "ryukyu"],
  ["ecs-shanghai", "ryukyu"],
  ["ryukyu", "wpac-osaka"],
  ["wpac-osaka", "wpac-tokyo"],
];

const adjacency = new Map<string, { to: string; dist: number }[]>();

function addEdge(a: string, b: string) {
  const pa = SEA_WAYPOINTS[a];
  const pb = SEA_WAYPOINTS[b];
  if (!pa || !pb) throw new Error(`Unknown sea waypoint in lane ${a} <-> ${b}`);
  const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  let la = adjacency.get(a);
  if (!la) {
    la = [];
    adjacency.set(a, la);
  }
  let lb = adjacency.get(b);
  if (!lb) {
    lb = [];
    adjacency.set(b, lb);
  }
  la.push({ to: b, dist });
  lb.push({ to: a, dist });
}

for (const [a, b] of SEA_LANES) {
  addEdge(a, b);
}

/**
 * Computes the shortest open-water maritime waypoint path in 1600×900 sheet coordinates
 * between any two coastal cities using Dijkstra on the verified shipping-lane network,
 * lightly smoothing open-sea bends while keeping narrow strait passages exact.
 */
export function computeSeaRoute(
  from: CityId,
  to: CityId,
  cityPos: Record<CityId, SheetPoint>,
): SheetPoint[] | null {
  const startGates = CITY_HARBOR_GATE[from];
  const endGates = CITY_HARBOR_GATE[to];
  if (!startGates || !endGates) return null;

  const startPt = cityPos[from];
  const endPt = cityPos[to];
  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const visited = new Set<string>();

  for (const gate of startGates) {
    const gp = SEA_WAYPOINTS[gate]!;
    dist.set(gate, Math.hypot(gp.x - startPt.x, gp.y - startPt.y));
    prev.set(gate, null);
  }

  while (true) {
    let bestNode: string | null = null;
    let bestDist = Infinity;
    for (const [node, d] of dist) {
      if (!visited.has(node) && d < bestDist) {
        bestDist = d;
        bestNode = node;
      }
    }
    if (!bestNode) break;
    visited.add(bestNode);
    for (const edge of adjacency.get(bestNode) ?? []) {
      const alt = bestDist + edge.dist;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, bestNode);
      }
    }
  }

  let bestEnd: string | null = null;
  let bestTotal = Infinity;
  for (const gate of endGates) {
    const d = dist.get(gate);
    if (d === undefined) continue;
    const gp = SEA_WAYPOINTS[gate]!;
    const total = d + Math.hypot(endPt.x - gp.x, endPt.y - gp.y);
    if (total < bestTotal) {
      bestTotal = total;
      bestEnd = gate;
    }
  }
  if (!bestEnd) return null;

  const chain: SheetPoint[] = [];
  let cursor: string | null = bestEnd;
  while (cursor) {
    chain.push(SEA_WAYPOINTS[cursor]!);
    cursor = prev.get(cursor) ?? null;
  }
  chain.reverse();

  const raw: SheetPoint[] = [startPt, ...chain, endPt];
  const filtered: SheetPoint[] = [raw[0]!];
  for (let i = 1; i < raw.length; i++) {
    const prevPt = filtered.at(-1)!;
    const cur = raw[i]!;
    if (Math.hypot(cur.x - prevPt.x, cur.y - prevPt.y) > 10 || i === raw.length - 1) {
      filtered.push(cur);
    }
  }

  if (filtered.length <= 2) return filtered;
  const smooth: SheetPoint[] = [filtered[0]!];
  for (let i = 1; i < filtered.length - 1; i++) {
    const a = filtered[i - 1]!;
    const b = filtered[i]!;
    const c = filtered[i + 1]!;
    const d1 = Math.hypot(b.x - a.x, b.y - a.y);
    const d2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (d1 > 68 && d2 > 68) {
      const pull = 0.16;
      smooth.push(
        { x: b.x + (a.x - b.x) * pull, y: b.y + (a.y - b.y) * pull },
        { x: b.x + (c.x - b.x) * pull, y: b.y + (c.y - b.y) * pull },
      );
    } else {
      smooth.push(b);
    }
  }
  smooth.push(filtered.at(-1)!);
  return smooth;
}
