#!/usr/bin/env bun
/**
 * Parses docs/game/ once into two canonical structured artifacts:
 *   1. docs/game/parsed.json — complete, language-agnostic structured game archive
 *      (board, cities, incident effects, 27 rule stickers, 150 legacy cards + edges,
 *      153 debrief entries + edges, 42 operations cards + edges, 8 boxes, 43 doors,
 *      12 passport tracks, 12 symptoms, 6 satellites, 4 temporary aliases, 14 PEARL doors,
 *      30 security tokens, 3 dossier layouts, and supply counts).
 *   2. packages/game/src/content/archive.generated.ts — typed TypeScript projection
 *      consumed directly by @repo/game without runtime parsing or filesystem reads.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  type ArchiveClarification,
  parseRulebookClarifications,
  stripClarificationBlocks,
} from "../packages/archive/src/clarifications.ts";

const repoRoot = dirname(dirname(import.meta.path));
const archiveRoot = join(repoRoot, "docs/game");
const parsedJsonPath = join(archiveRoot, "parsed.json");
const outTsPath = join(repoRoot, "packages/game/src/content/archive.generated.ts");

type Face = {
  id: string;
  role: string;
  transcription: string;
  flavor: string;
  image?: string | null;
};

type Edge = { type: string; targetId: string; label: string };

type RecordJson = {
  id: string;
  printedCode: string | null;
  kind: string;
  censusKey: string;
  count: number;
  faces: Face[];
  edges: Edge[];
  marker: "STOP" | "PAUSE" | "continue" | null;
  clarifications?: ArchiveClarification[];
};

const index = JSON.parse(readFileSync(join(archiveRoot, "index.json"), "utf8")) as {
  records: { id: string; file: string }[];
};
const deckOrder = JSON.parse(readFileSync(join(archiveRoot, "deck-order.json"), "utf8")) as {
  drawOrder: string[];
};
const boardMd = readFileSync(join(archiveRoot, "board.md"), "utf8");
const rulebookMd = readFileSync(join(archiveRoot, "rules/rulebook.md"), "utf8");

const byId = new Map<string, RecordJson>();
for (const entry of index.records) {
  const rec = JSON.parse(readFileSync(join(archiveRoot, entry.file), "utf8")) as RecordJson;
  byId.set(rec.id, rec);
}

function slugCity(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function cleanText(text: string): string {
  return text.replace(/\r\n/g, "\n").trim();
}

// Visually verified overrides for OCR noise on decorative stamps/mini-icons
const CLEAN_TRANSCRIPTION_OVERRIDES: Record<string, string> = {
  "tile/28311e": "VISA\nAs an action, you may move to the city named on this visa.\nCITY: ____",
  "tile/c8161d": "VISA\nAs an action, you may move to the city named on this visa.\nCITY: ____",
  "tile/505211": "VISA\nAs an action, you may move to the city named on this visa.\nCITY: ____",
  "tile/b88207": "VISA\nAs an action, you may move to the city named on this visa.\nCITY: ____",
  "tile/331f2c": "CODE BOOK\nYou need 1 fewer card to do the Identify Target City action.",
  "tile/7843b9":
    "FORGED PAPERS\nYou can fly to Soviet cities using the Commercial Flight action if you discard the matching City card.",
  "tile/b943e7":
    "DISEASE CUBES\nRULE H\nWhen you enter a city containing one or more Disease cubes, take 1 Symptom card into your hand.\n(After the game, during step 6, return all Symptom cards to the reserve.)",
  "tile/70aec0":
    "CONTAMINATION STICKERS\nRULE J\nWhen you enter a city with a Contamination sticker, take 1 Symptom card, in addition to the Symptom card you take due to any Disease cubes in that city.",
  "legacy/06-14": "EVENT\n\nTRIAL VACCINE\n\nRemove 2 disease cubes from the board.\n\nPlay any time. Not an action.",
};

function cleanRecordText(recId: string, text: string): string {
  if (recId in CLEAN_TRANSCRIPTION_OVERRIDES) {
    return CLEAN_TRANSCRIPTION_OVERRIDES[recId]!;
  }
  return cleanText(text);
}

function faceText(rec: RecordJson, id: string): { rules: string; flavor: string } {
  const f = rec.faces.find((x) => x.id === id);
  if (!f) return { rules: "", flavor: "" };
  const rules = id === "front" ? cleanRecordText(rec.id, f.transcription) : cleanText(f.transcription);
  return { rules, flavor: cleanText(f.flavor) };
}

type RegionKey =
  | "north-america"
  | "south-america"
  | "europe"
  | "africa"
  | "asia"
  | "pacific-rim";
type AffiliationKey = "allied" | "neutral" | "soviet";

const REGION_BY_TEXT: Record<string, RegionKey> = {
  "North America": "north-america",
  "South America": "south-america",
  Europe: "europe",
  Africa: "africa",
  Asia: "asia",
  "Pacific Rim": "pacific-rim",
  "the Pacific Rim": "pacific-rim",
};

const AFFILIATION_BY_TEXT: Record<string, AffiliationKey> = {
  Allied: "allied",
  Neutral: "neutral",
  Soviet: "soviet",
};

function parseRegionName(raw: string): RegionKey {
  const region = REGION_BY_TEXT[raw.trim()];
  if (!region) throw new Error(`Unknown region "${raw}"`);
  return region;
}

type ParsedIncidentEffect =
  | { kind: "sleeper-cells"; region: RegionKey }
  | { kind: "safehouse-compromised"; region: RegionKey }
  | { kind: "recognized"; regions: readonly [RegionKey, RegionKey] }
  | { kind: "teams-compromised" };

function parseIncidentEffect(title: string, text: string): ParsedIncidentEffect {
  if (title === "TEAMS COMPROMISED") return { kind: "teams-compromised" };
  if (title === "SLEEPER CELLS ACTIVATE") {
    const m = text.match(/tokens in ([^.]+)\./);
    if (!m) throw new Error(`Could not parse Sleeper Cells region from: ${text}`);
    return { kind: "sleeper-cells", region: parseRegionName(m[1]!) };
  }
  if (title === "SAFEHOUSE COMPROMISED") {
    const m = text.match(/in ([^.]+?) and return/);
    if (!m) throw new Error(`Could not parse Safehouse Compromised region from: ${text}`);
    return { kind: "safehouse-compromised", region: parseRegionName(m[1]!) };
  }
  if (title === "RECOGNIZED") {
    const m = text.match(/Players in (.+?) or (.+?) \(/);
    if (!m) throw new Error(`Could not parse Recognized regions from: ${text}`);
    return {
      kind: "recognized",
      regions: [parseRegionName(m[1]!), parseRegionName(m[2]!)],
    };
  }
  throw new Error(`Unknown incident effect "${title}": ${text}`);
}

// Visually verified printed starting surveillance icons on board scan (42ce80cb...jpg)
const STARTING_SURVEILLANCE: Partial<Record<string, number>> = {
  havana: 1,
  "east-berlin": 1,
  kiev: 1,
  leningrad: 2,
  moscow: 3,
  paris: 1,
  warsaw: 1,
  cairo: 1,
  peking: 1,
  shanghai: 1,
};

// 1. Parse all 48 board cities from board.md + player/<city> + threat/<city>
type ParsedCity = {
  id: string;
  name: string;
  country: string;
  region: RegionKey;
  affiliation: AffiliationKey;
  connections: string[];
  keypad: number;
  printedSafehouse: boolean;
  startingSurveillance: number;
  incidentTitle: string;
  incidentText: string;
  incidentEffect: ParsedIncidentEffect;
};

type CityArchiveMeta = {
  keypad: number;
  country: string;
  incidentTitle: string;
  incidentText: string;
};

const cityArchive: Record<string, CityArchiveMeta> = {};
for (const rec of byId.values()) {
  if (!rec.id.startsWith("player/") || !rec.printedCode || rec.printedCode === "Escalation") {
    continue;
  }
  const cityId = slugCity(rec.printedCode);
  const front = faceText(rec, "front").rules;
  const match = front.match(/(\d)\s*$/);
  if (!match) {
    throw new Error(`Could not parse keypad number for ${rec.id}: ${front}`);
  }
  const keypad = Number(match[1]);

  const threat = byId.get(`threat/${cityId}`);
  if (!threat) throw new Error(`Missing threat card for ${cityId}`);
  const threatLines = faceText(threat, "front")
    .rules.split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const country = threatLines[1] ?? "";
  const incIdx = threatLines.findIndex((l) => l === "INCIDENT");
  const incidentTitle = threatLines[incIdx + 1] ?? "";
  const incidentText = threatLines.slice(incIdx + 2).join(" ");

  cityArchive[cityId] = { keypad, country, incidentTitle, incidentText };
}

const boardBlockMatch = boardMd.match(/```\n([\s\S]*?)\n```/);
if (!boardBlockMatch) throw new Error("Could not find board city block in docs/game/board.md");

const cityRows = boardBlockMatch[1]!;
const boardText = byId.get("board")?.faces[0]?.transcription;
if (!boardText?.startsWith(`${cityRows}\n`)) {
  throw new Error("Board cities differ between docs/game/records/board.json and docs/game/board.md");
}
if (!readFileSync(join(archiveRoot, "records/board.md"), "utf8").includes(boardText)) {
  throw new Error("Board transcription differs between board.json and board.md in docs/game/records");
}

const parsedCities: ParsedCity[] = [];
for (const rawLine of cityRows.split("\n")) {
  const line = rawLine.trim();
  if (!line) continue;
  const parts = line.split("|").map((p) => p.trim());
  if (parts.length !== 5) throw new Error(`Unexpected board.md row: ${line}`);
  const [name, regionRaw, affRaw, connRaw, safehouseRaw] = parts as [
    string,
    string,
    string,
    string,
    string,
  ];
  const id = slugCity(name);
  const meta = cityArchive[id];
  if (!meta) throw new Error(`Missing city metadata for board city "${id}"`);
  const affiliation = AFFILIATION_BY_TEXT[affRaw];
  if (!affiliation) throw new Error(`Unknown affiliation "${affRaw}" for ${id}`);
  const connections = connRaw
    .split(",")
    .map((c) => slugCity(c.trim()))
    .filter(Boolean);
  parsedCities.push({
    id,
    name,
    country: meta.country,
    region: parseRegionName(regionRaw),
    affiliation,
    connections,
    keypad: meta.keypad,
    printedSafehouse: safehouseRaw.toLowerCase() === "yes",
    startingSurveillance: STARTING_SURVEILLANCE[id] ?? 0,
    incidentTitle: meta.incidentTitle,
    incidentText: meta.incidentText,
    incidentEffect: parseIncidentEffect(meta.incidentTitle, meta.incidentText),
  });
}
if (parsedCities.length !== 48) {
  throw new Error(`Expected 48 cities from board.md, got ${parsedCities.length}`);
}

// 2. Parse all Rulebook Clarifications and 27 Rule Stickers from docs/game/rules/rulebook.md
const { clarifications: rulebookClarifications, errors: rulebookClarificationErrors } =
  parseRulebookClarifications(rulebookMd);
if (rulebookClarificationErrors.length > 0) {
  throw new Error(
    `Invalid rulebook clarification markers in docs/game/rules/rulebook.md:\n${rulebookClarificationErrors.join("\n")}`,
  );
}

const clarificationsBySticker = new Map<string, ArchiveClarification[]>();
for (const c of rulebookClarifications) {
  if (!c.sticker) continue;
  const list = clarificationsBySticker.get(c.sticker) ?? [];
  list.push({
    authority: c.authority,
    attribution: c.attribution,
    source: c.source,
    text: c.text,
  });
  clarificationsBySticker.set(c.sticker, list);
}

type RuleStickerArchive = {
  letter: string;
  title: string;
  page: number;
  unlockedBy: string;
  text: string;
  clarifications?: ArchiveClarification[];
};

const ruleStickers: Record<string, RuleStickerArchive> = {};
{
  const pagePositions: { pos: number; page: number }[] = [];
  const pageRx = /<!-- page: (\d+) -->/g;
  let pm: RegExpExecArray | null;
  while ((pm = pageRx.exec(rulebookMd)) !== null) {
    pagePositions.push({ pos: pm.index, page: Number(pm[1]) });
  }
  const pageAt = (pos: number): number => {
    let page = 1;
    for (const p of pagePositions) {
      if (p.pos <= pos) page = p.page;
      else break;
    }
    return page;
  };
  const stickerRx = /<!-- sticker ([A-Z]+): ([^>]+) -->\s*([\s\S]*?)<!-- \/sticker \1 -->/g;
  let sm: RegExpExecArray | null;
  while ((sm = stickerRx.exec(rulebookMd)) !== null) {
    const letter = sm[1]!;
    const unlockedBy = sm[2]!.trim();
    const body = stripClarificationBlocks(sm[3]!);
    const lines = body.split("\n");
    const first = lines[0]!.trim();
    let title: string;
    let text: string;
    if (first.startsWith("#")) {
      title = first
        .replace(/^#+\s*/, "")
        .replace(/\s*\([A-Z]+\)\s*$/, "")
        .trim();
      text = lines.slice(1).join("\n").trim();
    } else {
      title = letter === "X" ? "Pursuit (Escalation Step 4)" : letter === "AA" ? "Disease & Outbreak Game End" : `Rule ${letter}`;
      text = body;
    }
    const stickerClarifications = clarificationsBySticker.get(letter);
    ruleStickers[letter] = {
      letter,
      title,
      page: pageAt(sm.index),
      unlockedBy,
      text,
      ...(stickerClarifications?.length ? { clarifications: stickerClarifications } : {}),
    };
  }
}
if (Object.keys(ruleStickers).length !== 27) {
  throw new Error(`Expected 27 rule stickers from rulebook.md, got ${Object.keys(ruleStickers).length}`);
}

// 3. Legacy cards (all 150) + parsed edges
type LegacyArchiveCard = {
  id: string;
  code: string;
  marker: "STOP" | "PAUSE" | "continue";
  front: string;
  back: string;
  frontFlavor: string;
  backFlavor: string;
  edges: Edge[];
  clarifications?: ArchiveClarification[];
};

const recordClarifications: Record<string, ArchiveClarification[]> = {};
for (const rec of byId.values()) {
  if (rec.clarifications && rec.clarifications.length > 0) {
    recordClarifications[rec.id] = rec.clarifications;
  }
}

const legacyCards: Record<string, LegacyArchiveCard> = {};
for (const rec of byId.values()) {
  if (!rec.id.startsWith("legacy/")) continue;
  const front = faceText(rec, "front");
  const back = faceText(rec, "back");
  legacyCards[rec.id] = {
    id: rec.id,
    code: rec.printedCode ?? rec.id.replace("legacy/", ""),
    marker: rec.marker ?? "continue",
    front: front.rules,
    back: back.rules,
    frontFlavor: front.flavor,
    backFlavor: back.flavor,
    edges: rec.edges,
    ...(rec.clarifications?.length ? { clarifications: rec.clarifications } : {}),
  };
}

const sealedLegacyOrder = [
  "legacy/sealed-11-01",
  "legacy/sealed-11-02",
  "legacy/sealed-11-03",
  "legacy/sealed-11-04",
  "legacy/sealed-11-05",
  "legacy/sealed-11-06",
  "legacy/sealed-11-07",
  "legacy/sealed-12-01",
  "legacy/sealed-12-02",
  "legacy/sealed-12-03",
  "legacy/sealed-12-04",
  "legacy/sealed-12-05",
  "legacy/sealed-12-06",
  "legacy/sealed-12-07",
  "legacy/sealed-12-08",
  "legacy/sealed-end-of-legacy-deck",
];

// 4. Debrief entries (100..252) + edges
type DebriefArchiveEntry = {
  number: number;
  flavor: string;
  rules: string;
  fullText: string;
  edges: Edge[];
  clarifications?: ArchiveClarification[];
};

const debriefs: Record<number, DebriefArchiveEntry> = {};
for (const rec of byId.values()) {
  if (!rec.id.startsWith("debrief/") || !rec.printedCode) continue;
  const num = Number(rec.printedCode);
  if (!Number.isInteger(num) || num < 100) continue;
  const front = faceText(rec, "front");
  const parts: string[] = [];
  if (front.flavor) parts.push(front.flavor);
  if (front.rules && front.rules !== front.flavor) parts.push(front.rules);
  debriefs[num] = {
    number: num,
    flavor: front.flavor,
    rules: front.rules,
    fullText: parts.join("\n\n"),
    edges: rec.edges,
    ...(rec.clarifications?.length ? { clarifications: rec.clarifications } : {}),
  };
}

// 5. Operations cards (50..89 + unnumbered ends)
type OperationsArchiveCard = {
  number: number;
  id: string;
  text: string;
  flavor: string;
  edges: Edge[];
  clarifications?: ArchiveClarification[];
};

const operationsCards: Record<number, OperationsArchiveCard> = {};
for (const rec of byId.values()) {
  if (!rec.id.startsWith("operations/") || !rec.printedCode) continue;
  const num = Number(rec.printedCode);
  if (!Number.isInteger(num) || num < 50) continue;
  const front = faceText(rec, "front");
  operationsCards[num] = {
    number: num,
    id: rec.id,
    text: front.rules,
    flavor: front.flavor,
    edges: rec.edges,
    ...(rec.clarifications?.length ? { clarifications: rec.clarifications } : {}),
  };
}

// 6. Boxes & Doors verbatim contents + structured manifests
type ContainerItem = {
  id: string;
  kind: string;
  count: number;
  text: string;
  image: string | null;
};

type ContainerManifest = {
  id: string;
  code: string;
  texts: string[];
  items: ContainerItem[];
  edges: Edge[];
};

function buildContainerManifest(containerId: string, code: string): ContainerManifest {
  const rec = byId.get(containerId);
  if (!rec) return { id: containerId, code, texts: [], items: [], edges: [] };
  const seen = new Set<string>();
  const texts: string[] = [];
  const items: ContainerItem[] = [];

  for (const edge of rec.edges) {
    const child = byId.get(edge.targetId);
    if (!child) continue;
    const faceTexts: string[] = [];
    for (const face of child.faces) {
      const t = face.id === "front" ? cleanRecordText(child.id, face.transcription) : cleanText(face.transcription);
      if (!t || t === "??" || /^\d$/.test(t) || /^000\d$/.test(t) || /^DOOR \d+$/.test(t)) {
        continue;
      }
      faceTexts.push(t);
      if (!seen.has(t)) {
        seen.add(t);
        texts.push(t);
      }
    }
    items.push({
      id: child.id,
      kind: child.kind,
      count: child.count,
      text: faceTexts.join("\n\n"),
      image: child.faces[0]?.image ?? null,
    });
  }

  // Enrich containers whose physical contents are deck/door placeholders without flat tile text
  if (containerId === "box/0005" && texts.length === 0) {
    texts.push(
      "SAFE DEPOSIT BOX 0005\nContains the 16 sealed Legacy cards for November and December (Sabik's counter-operation, replacing the CIA Legacy deck).",
    );
  }
  if (containerId === "door/47" && texts.length === 0) {
    const pearl1 = byId.get("pearl/1-800bd2");
    if (pearl1) {
      const t = cleanText(pearl1.faces[0]?.transcription ?? "");
      if (t) texts.push(t);
    }
  }

  return { id: containerId, code, texts, items, edges: rec.edges };
}

const boxes: Record<string, string[]> = {};
const boxManifests: Record<string, ContainerManifest> = {};
for (const code of ["0001", "0002", "0003", "0004", "0005", "0006", "0007", "0008"]) {
  const m = buildContainerManifest(`box/${code}`, code);
  boxManifests[code] = m;
  boxes[code] = m.texts;
}

const doors: Record<string, string[]> = {};
const doorManifests: Record<string, ContainerManifest> = {};
for (const rec of byId.values()) {
  if (!rec.id.startsWith("door/") || !rec.printedCode) continue;
  const m = buildContainerManifest(rec.id, rec.printedCode);
  doorManifests[rec.printedCode] = m;
  doors[rec.printedCode] = m.texts;
}

// 7. Passport cover tracks (all 12 pages)
type CoverPip = "empty" | "discard" | "liability" | "burned";
const passportTracks: Record<string, CoverPip[]> = {};
for (const rec of byId.values()) {
  if (!rec.id.startsWith("passport/")) continue;
  const key = rec.id.replace("passport/", "");
  const lastFace = rec.faces[rec.faces.length - 1]!;
  const pips: CoverPip[] = [];
  for (const line of lastFace.transcription.split("\n")) {
    const m = line.match(/^\d+\.\s*scratched,\s*(.+)$/);
    if (!m) continue;
    const raw = m[1]!.trim();
    if (raw === "empty") pips.push("empty");
    else if (raw === "crossed card") pips.push("discard");
    else if (raw === "handcuffs") pips.push("liability");
    else if (raw === "flame") pips.push("burned");
    else throw new Error(`Unknown cover pip "${raw}" in ${rec.id}`);
  }
  if (pips.length !== 10) {
    throw new Error(`Expected 10 cover pips for ${rec.id}, got ${pips.length}`);
  }
  passportTracks[key] = pips;
}

// 8. Symptom card names (legacy/04-04..04-15)
const symptomNames: string[] = [];
for (let i = 4; i <= 15; i++) {
  const id = `legacy/04-${String(i).padStart(2, "0")}`;
  const rec = byId.get(id)!;
  const lines = faceText(rec, "front")
    .rules.split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  symptomNames.push(lines[1] ?? `Symptom ${i - 3}`);
}

// 9. Satellite cards (player/1800..1805)
type SatelliteArchiveCard = { id: string; region: RegionKey; text: string };
const satelliteCards: SatelliteArchiveCard[] = [];
for (const rec of byId.values()) {
  if (!rec.id.startsWith("player/")) continue;
  const t = faceText(rec, "front").rules;
  if (!t.startsWith("SATELLITE LAUNCH")) continue;
  const m = t.match(/OVER (?:THE )?([A-Z ]+)/);
  if (!m) throw new Error(`Could not parse Satellite region from ${rec.id}: ${t}`);
  const regionTitle = m[1]!
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  satelliteCards.push({
    id: rec.id,
    region: parseRegionName(regionTitle),
    text: t,
  });
}

// 10. Temporary Aliases (alias/temporary-1..4)
type TemporaryAliasArchive = { id: string; code: string; text: string };
const temporaryAliases: TemporaryAliasArchive[] = [1, 2, 3, 4].map((n) => {
  const rec = byId.get(`alias/temporary-${n}`);
  if (!rec) throw new Error(`Missing alias/temporary-${n}`);
  return {
    id: rec.id,
    code: rec.printedCode ?? `Temporary ${n}`,
    text: faceText(rec, "front").rules,
  };
});

// 11. PEARL doors (1..14) parsed from box/0003 pearl/* records
type PearlDoorArchive = { door: number; recordId: string; text: string; image: string | null };
const pearlDoors: Record<number, PearlDoorArchive> = {};
for (const rec of byId.values()) {
  const m = rec.id.match(/^pearl\/(\d+)-/);
  if (!m) continue;
  const doorNum = Number(m[1]);
  const text = cleanText(rec.faces[0]?.transcription ?? "");
  if (!text || text === "??") continue;
  pearlDoors[doorNum] = {
    door: doorNum,
    recordId: rec.id,
    text,
    image: rec.faces[0]?.image ?? null,
  };
}

// 12. Security tokens parsed directly from Box 0006 (9 keypad) + Box 0003 (21 visually verified image hashes)
type ParsedSecuritySymbol =
  | { kind: "keypad"; value: number }
  | { kind: "region"; region: RegionKey }
  | { kind: "affiliation"; affiliation: AffiliationKey };

const BOX_0003_IMAGE_TO_SYMBOL: Record<string, ParsedSecuritySymbol> = {
  "media/original/34b8b86b9258aabb3a95b349c26b235bf4c2eb71.jpg": { kind: "region", region: "north-america" },
  "media/original/8f19eafecbcc9a217dc7d635c1430260ed51ce57.jpg": { kind: "region", region: "south-america" },
  "media/original/954f1615458fd375bf85afe01996aa6b263ae88b.jpg": { kind: "region", region: "europe" },
  "media/original/ed912249b05a14935859e1b483948768e8b1552c.jpg": { kind: "region", region: "africa" },
  "media/original/dc538935caa17d4d94922379d5a7c22fdefa0f24.jpg": { kind: "region", region: "asia" },
  "media/original/3a3985c1f8500c17f6cafaa910136d4227fe425a.jpg": { kind: "region", region: "pacific-rim" },
  "media/original/4c11ed65eeaab60ffd8ad91d5719cec838978612.jpg": { kind: "affiliation", affiliation: "allied" },
  "media/original/46e9ea051042554b337bd1513d1520d0a744285d.jpg": { kind: "affiliation", affiliation: "neutral" },
  "media/original/bd8e2bfaeb37910bee66ec89ea32d68fbdce0f6a.jpg": { kind: "affiliation", affiliation: "soviet" },
};

const box0006Tokens: ParsedSecuritySymbol[] = [];
{
  const b6 = byId.get("box/0006")!;
  for (const edge of b6.edges) {
    const child = byId.get(edge.targetId);
    const t = cleanText(child?.faces[0]?.transcription ?? "");
    if (/^[1-9]$/.test(t)) {
      box0006Tokens.push({ kind: "keypad", value: Number(t) });
    }
  }
  box0006Tokens.sort((a, b) => (a.kind === "keypad" && b.kind === "keypad" ? a.value - b.value : 0));
}
if (box0006Tokens.length !== 9) {
  throw new Error(`Expected 9 keypad security tokens in box/0006, got ${box0006Tokens.length}`);
}

const box0003Tokens: ParsedSecuritySymbol[] = [];
{
  const b3 = byId.get("box/0003")!;
  for (const edge of b3.edges) {
    if (!edge.targetId.startsWith("pearl/piece-")) continue;
    const child = byId.get(edge.targetId);
    const img = child?.faces[0]?.image ?? "";
    const sym = BOX_0003_IMAGE_TO_SYMBOL[img];
    if (sym) box0003Tokens.push(sym);
  }
}
if (box0003Tokens.length !== 21) {
  throw new Error(`Expected 21 region/affiliation security tokens in box/0003, got ${box0003Tokens.length}`);
}

// 13. Dossiers (1..3)
const dossiers = [1, 2, 3].map((n) => {
  const rec = byId.get(`dossier/${n}`)!;
  return { id: rec.id, number: n, text: faceText(rec, "front").rules };
});

// 14. Write typed TypeScript module packages/game/src/content/archive.generated.ts first
const header = `// Generated by scripts/gen-content.ts from docs/game/. Do not edit by hand.\n\n`;
const body = [
  `export type CoverPip = "empty" | "discard" | "liability" | "burned";`,
  `export type ArchiveEdge = { type: string; targetId: string; label: string };`,
  `export type ClarificationAuthority = "official-errata" | "designer-ruling" | "relayed-designer-ruling" | "verified-print-typo" | "community-consensus" | "unresolved-edge-case";`,
  `export type ArchiveClarification = { authority: ClarificationAuthority; attribution: string; source: string; text: string };`,
  `export type RulebookClarification = ArchiveClarification & { id: string; page: number; section: string; sticker?: string; sources: readonly string[] };`,
  `export type ArchiveRegion = "north-america" | "south-america" | "europe" | "africa" | "asia" | "pacific-rim";`,
  `export type ArchiveAffiliation = "allied" | "neutral" | "soviet";`,
  `export type ArchiveIncidentEffect = { kind: "sleeper-cells"; region: ArchiveRegion } | { kind: "safehouse-compromised"; region: ArchiveRegion } | { kind: "recognized"; regions: readonly [ArchiveRegion, ArchiveRegion] } | { kind: "teams-compromised" };`,
  `export type ParsedCityArchive = { id: string; name: string; country: string; region: ArchiveRegion; affiliation: ArchiveAffiliation; connections: readonly string[]; keypad: number; printedSafehouse: boolean; startingSurveillance: number; incidentTitle: string; incidentText: string; incidentEffect: ArchiveIncidentEffect };`,
  `export type RuleStickerArchive = { letter: string; title: string; page: number; unlockedBy: string; text: string; clarifications?: readonly ArchiveClarification[] };`,
  `export type LegacyArchiveCard = { id: string; code: string; marker: "STOP" | "PAUSE" | "continue"; front: string; back: string; frontFlavor: string; backFlavor: string; edges: readonly ArchiveEdge[]; clarifications?: readonly ArchiveClarification[] };`,
  `export type DebriefArchiveEntry = { number: number; flavor: string; rules: string; fullText: string; edges: readonly ArchiveEdge[]; clarifications?: readonly ArchiveClarification[] };`,
  `export type OperationsArchiveCard = { number: number; id: string; text: string; flavor: string; edges: readonly ArchiveEdge[]; clarifications?: readonly ArchiveClarification[] };`,
  `export type CityArchiveMeta = { keypad: number; country: string; incidentTitle: string; incidentText: string };`,
  `export type SatelliteArchiveCard = { id: string; region: ArchiveRegion; text: string };`,
  `export type PearlDoorArchive = { door: number; recordId: string; text: string; image: string | null };`,
  `export type ArchiveSecuritySymbol = { kind: "keypad"; value: number } | { kind: "region"; region: ArchiveRegion } | { kind: "affiliation"; affiliation: ArchiveAffiliation };`,
  `export const PARSED_CITIES: readonly ParsedCityArchive[] = ${JSON.stringify(parsedCities, null, 2)};`,
  `export const RULE_STICKER_ARCHIVE: Record<string, RuleStickerArchive> = ${JSON.stringify(ruleStickers, null, 2)};`,
  `export const RULEBOOK_CLARIFICATIONS: readonly RulebookClarification[] = ${JSON.stringify(rulebookClarifications, null, 2)};`,
  `export const RECORD_CLARIFICATIONS: Record<string, readonly ArchiveClarification[]> = ${JSON.stringify(recordClarifications, null, 2)};`,
  `export const LEGACY_DRAW_ORDER: readonly string[] = ${JSON.stringify(deckOrder.drawOrder, null, 2)};`,
  `export const SEALED_LEGACY_ORDER: readonly string[] = ${JSON.stringify(sealedLegacyOrder, null, 2)};`,
  `export const LEGACY_ARCHIVE: Record<string, LegacyArchiveCard> = ${JSON.stringify(legacyCards, null, 2)};`,
  `export const DEBRIEF_ARCHIVE: Record<number, DebriefArchiveEntry> = ${JSON.stringify(debriefs, null, 2)};`,
  `export const OPERATIONS_ARCHIVE: Record<number, OperationsArchiveCard> = ${JSON.stringify(operationsCards, null, 2)};`,
  `export const BOX_ARCHIVE: Record<string, readonly string[]> = ${JSON.stringify(boxes, null, 2)};`,
  `export const DOOR_ARCHIVE: Record<string, readonly string[]> = ${JSON.stringify(doors, null, 2)};`,
  `export const CITY_ARCHIVE: Record<string, CityArchiveMeta> = ${JSON.stringify(cityArchive, null, 2)};`,
  `export const PASSPORT_TRACKS: Record<string, readonly CoverPip[]> = ${JSON.stringify(passportTracks, null, 2)};`,
  `export const SYMPTOM_NAMES: readonly string[] = ${JSON.stringify(symptomNames, null, 2)};`,
  `export const SATELLITE_ARCHIVE: readonly SatelliteArchiveCard[] = ${JSON.stringify(satelliteCards, null, 2)};`,
  `export const PEARL_DOOR_ARCHIVE: Record<number, PearlDoorArchive> = ${JSON.stringify(pearlDoors, null, 2)};`,
  `export const BOX_0006_ARCHIVE_TOKENS: readonly ArchiveSecuritySymbol[] = ${JSON.stringify(box0006Tokens, null, 2)};`,
  `export const BOX_0003_ARCHIVE_TOKENS: readonly ArchiveSecuritySymbol[] = ${JSON.stringify(box0003Tokens, null, 2)};`,
].join("\n\n");

mkdirSync(dirname(outTsPath), { recursive: true });
writeFileSync(outTsPath, `${header}${body}\n`);

// 15. Write canonical self-contained docs/game/parsed.json (archive + structured catalog definitions)
const { pack } = await import("../packages/game/src/content/pack");
const parsedBundle = {
  schemaVersion: 1,
  source: "docs/game/",
  counts: {
    cities: parsedCities.length,
    rules: Object.keys(ruleStickers).length,
    rulebookClarifications: rulebookClarifications.length,
    recordClarifications: Object.keys(recordClarifications).length,
    legacyCards: Object.keys(legacyCards).length,
    legacyDrawOrder: deckOrder.drawOrder.length,
    sealedLegacyOrder: sealedLegacyOrder.length,
    debriefs: Object.keys(debriefs).length,
    operationsCards: Object.keys(operationsCards).length,
    boxes: Object.keys(boxManifests).length,
    doors: Object.keys(doorManifests).length,
    passports: Object.keys(passportTracks).length,
    symptoms: symptomNames.length,
    satellites: satelliteCards.length,
    temporaryAliases: temporaryAliases.length,
    pearlDoors: Object.keys(pearlDoors).length,
    box0006SecurityTokens: box0006Tokens.length,
    box0003SecurityTokens: box0003Tokens.length,
    occupations: pack.occupations.length,
    specializations: pack.specializations.length,
    assets: pack.assets.length,
    liabilities: pack.liabilities.length,
    events: pack.events.length,
    restrictions: pack.restrictions.length,
    infiltrationSites: Object.keys(pack.sites).length,
    infiltrationRooms: Object.keys(pack.roomById).length,
  },
  supplies: pack.supplies,
  threatTrack: pack.threatTrack,
  monthNames: pack.monthNames,
  cities: parsedCities,
  rules: ruleStickers,
  rulebookClarifications,
  recordClarifications,
  occupations: pack.occupations,
  specializations: pack.specializations,
  assets: pack.assets,
  liabilities: pack.liabilities,
  events: pack.events,
  restrictions: pack.restrictions,
  infiltrationSites: pack.sites,
  legacyDrawOrder: deckOrder.drawOrder,
  sealedLegacyOrder,
  legacyCards,
  debriefs,
  operationsCards,
  boxes: boxManifests,
  doors: doorManifests,
  passports: passportTracks,
  symptoms: symptomNames,
  satellites: satelliteCards,
  temporaryAliases,
  pearlDoors,
  securityTokens: {
    box0006: box0006Tokens,
    box0003: box0003Tokens,
  },
  dossiers,
};

writeFileSync(parsedJsonPath, JSON.stringify(parsedBundle, null, 2) + "\n");
console.log(
  `Generated ${parsedJsonPath} and ${outTsPath}: ${parsedCities.length} cities, ${Object.keys(ruleStickers).length} rule stickers, ${rulebookClarifications.length} rulebook clarifications, ${Object.keys(recordClarifications).length} clarified records, ${Object.keys(legacyCards).length} legacy cards, ${Object.keys(debriefs).length} debriefs, ${Object.keys(operationsCards).length} ops cards, ${Object.keys(boxes).length} boxes, ${Object.keys(doors).length} doors, ${Object.keys(passportTracks).length} passport tracks, ${symptomNames.length} symptoms, ${satelliteCards.length} satellites, ${Object.keys(pearlDoors).length} PEARL doors, ${box0006Tokens.length + box0003Tokens.length} security tokens, ${pack.occupations.length} occupations, ${pack.assets.length} assets, ${pack.liabilities.length} liabilities, ${pack.events.length} events, ${pack.restrictions.length} restrictions, ${Object.keys(pack.roomById).length} infiltration rooms.`,
);
