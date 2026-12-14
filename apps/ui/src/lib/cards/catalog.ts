import { SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
import {
  activeEventsInReserve,
  AFFILIATIONS,
  pack,
  PASSPORT_COLORS,
  REGIONS,
  type World,
  type Affiliation,
  type BoxId,
  type CityId,
  type DoorId,
  type EventId,
  type OccupationId,
  type PassportColor,
  type PlayerCard,
  type PlayerView,
  type RegionId,
  type ThreatCard,
} from "@repo/game";
import { printedSide as print, type PrintRecord } from "#lib/archive.ts";
import { intelligencePrint } from "./intelligence.ts";
import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";

const entries = Object.values(
  import.meta.glob<PrintRecord>(
    [
      "../../../../../docs/game/records/{alias,deck,event,legacy,operations,player,reference,threat}/*.json",
      "../../../../../docs/game/records/sheet/**/*.json",
      "../../../../../docs/game/records/mod/*.json",
    ],
    { eager: true, import: "default" },
  ),
).filter((entry) => ["card", "deck", "reference"].includes(entry.kind));
const records = new Map(entries.map((entry) => [entry.id, entry]));

function record(id: string) {
  const entry = records.get(id);
  if (!entry) throw new Error(`Missing card record ${id}`);
  return entry;
}

type Face =
  | { kind: "city" | "threat"; city: CityId }
  | { kind: "infection"; city: CityId | null; intensity: number }
  | { kind: "escalation"; art: string }
  | { kind: "event" | "symptom" | "relapse"; art: string; effect: string }
  | { kind: "satellite"; region: RegionId; art: string; effect: string }
  | { kind: "alias"; affiliation: Affiliation; ability: string; cover: string }
  | { kind: "reference"; seat: PassportColor; stickers: readonly ReferenceSticker[] }
  | { kind: "legacy" | "operations" | "extra" };

export type Card = {
  id: string;
  title: string;
  text: string;
  face: Face;
  back: "player" | { text: string } | null;
  source: string;
  copies: number;
};

export type CardGroup = { id: string; name: string; cards: readonly Card[] };

export function backingFor(card: Card | null, reverse: boolean) {
  if (!reverse) return;
  if (!card || card.back === "player") return "Player";
  if (!card.back) throw new Error(`No back for ${card.id}`);
  if (card.face.kind === "alias") return "Temporary alias";
  if (card.face.kind === "threat" || card.face.kind === "infection") return "Threat";
  if (card.back.text) return;
  return "Legacy";
}

export function inspectionCopy(card: Card, reverse: boolean, issued = false) {
  if (reverse) return card.back && card.back !== "player" ? card.back.text : "";
  if (card.face.kind === "city" && issued) return `${card.text}\nKeypad ${pack.cityById[card.face.city].keypad}`;
  if (card.face.kind === "operations") {
    const number = record(card.source).printedCode;
    if (number) return intelligencePrint(`operations/${number}`, card.text);
  }
  if (card.face.kind === "infection") {
    return [card.text, pack.ruleByLetter.Y!.text, pack.ruleByLetter.Z!.text].join("\n\n");
  }
  return card.text;
}

function card(
  id: string,
  entry: PrintRecord,
  title: string,
  face: Face,
  back: Card["back"] = "player",
  text = print(entry, "front").text,
): Card {
  return { id, title, face, back, text, source: entry.id, copies: entry.count };
}

const cities = pack.cities.map(({ id, name, country, region }) =>
  card(`player/${id}`, record(`player/${id}`), name, { kind: "city", city: id }, "player",
    [name, country, pack.regionNames[region]].join("\n")),
);
const threats = pack.cities.map(({ id, name, incidentTitle, incidentText }) => {
  const entry = record(`threat/${id}`);
  return card(
    entry.id,
    entry,
    name,
    { kind: "threat", city: id },
    print(entry, "back"),
    `${incidentTitle}\n${incidentText}`,
  );
});

const legacyRecords = Object.values(pack.legacyArchive);
const blanks = pack.legacyDrawOrder.flatMap(id => {
  const { front, code } = pack.legacyArchive[id]!;
  if (!/^(?:INFECTION|STARTING INTENSITY)\b/.test(front)) return [];
  const intensity = Number(/STARTING INTENSITY\s+(\d+)/.exec(front)?.[1] ?? 0);
  return [{ id, intensity, month: Number(code.slice(0, 2)) }];
});
export const intensities = [...new Set(blanks.map(b => b.intensity))].sort((a, b) => a - b);

// The campaign tracks the batch, not which interchangeable copy received each name.
export function infectionSource(intensity: number, trialMonth?: number) {
  const blank = blanks.find(b => b.intensity === intensity && (trialMonth === undefined || b.month === trialMonth));
  if (!blank) throw new Error(`Missing Infection print for intensity ${intensity}, trial ${trialMonth ?? "unspecified"}`);
  return blank.id;
}

export function infection(city: CityId | null, intensity: number): Card {
  const trialMonth = city && intensity === 0 ? (pack.cityById[city].region === "south-america" ? 4 : 2) : undefined;
  const blank = record(infectionSource(intensity, trialMonth));
  const name = city ? pack.cityById[city].name : "Blank Infection card";
  return {
    id: city ? `infection/${city}` : `infection/blank/${intensity}`,
    title: name,
    face: { kind: "infection", city, intensity },
    text: [intensity ? print(blank, "front").text.split("\n").at(-1) : "No starting intensity.",
      city ? `Add one disease cube to ${name} when drawn.` : "Write in an exposed city name when issued."].join(" "),
    source: blank.id,
    copies: 1,
    back: print(record(`threat/${city ?? "paris"}`), "back"),
  };
}

const eventEffects: Record<EventId, string> = {
  "a-holdover-from-the-war": "Place a safehouse in any city.",
  airlift: "Move a pawn or team to any city.",
  "counter-intelligence": "Remove 1 discarded Threat for the rest of this game.",
  "cover-of-darkness": "This turn, driving or ferrying removes 1 agent on arrival.",
  forecast: "Look at the next 6 Threats and reorder them.",
  "bureaucratic-entanglements": "Remove 1 or 2 agents from the board.",
  "encoded-messages": "Choose 2 players. Each picks 1 card to swap.",
  "weekend-rendezvous": "Gather any pawns in one city that already has a pawn.",
  "scramble-teams": "Move each team up to 3 cities.",
  diversion: "Move up to 3 incident tokens to a single city.",
  "one-quiet-night": "Skip this turn’s Threat draw.",
  "undocumented-actions": "Cancel one Restriction for the rest of this game.",
  "extended-time": "Give the active player 2 action tokens.",
  "border-security": "Each player may add up to 2 checkpoints next to their city.",
  "trial-vaccine": "Remove 2 disease cubes from the board.",
  "spectrum-interference": "Remove up to 2 satellites from play.",
  "decryption-book": "Reveal 4 security tokens in the PEARL Compound.",
};

const events = pack.events.map(({ id, name, unlockedBy, text }) => {
  const entry = record(unlockedBy === "start" ? `event/${id}` : unlockedBy);
  return card(
    `event/${id}`,
    entry,
    name,
    { kind: "event", art: getCardArtUrl("event", id), effect: eventEffects[id] },
    "player",
    text,
  );
});

const escalation = record("player/escalation");
const escalations = [
  card(escalation.id, escalation, "Escalation", {
    kind: "escalation",
    art: getCardArtUrl("special", "escalation"),
  }),
];
export function satelliteEffect(region: RegionId) {
  return `Each city in ${pack.regionNames[region]} gains 1 surveillance (up to 3).`;
}

const satellites = pack.satellites.map(({ id, region, text }) =>
  card(
    id,
    record(id),
    pack.regionNames[region],
    { kind: "satellite", region, art: getCardArtUrl("special", "satellite"), effect: satelliteEffect(region) },
    "player",
    text,
  ),
);

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const symptoms = pack.symptomNames.map((name) => {
  const source = legacyRecords.find((item) => item.front.startsWith(`SYMPTOM\n${name}\n`));
  if (!source) throw new Error(`Missing symptom rules for ${name}`);
  const key = slug(name);
  const entry = record(source.id);
  return card(
    `symptom/${key}`,
    entry,
    name,
    { kind: "symptom", art: getCardArtUrl("symptom", key), effect: "Counts towards your hand limit. Cannot be discarded." },
    print(entry, "back"),
    source.front.split("\n").slice(2).join("\n"),
  );
});
const relapse = legacyRecords
  .filter((item) => item.front.startsWith("RELAPSE\n"))
  .map((item) =>
    card(
      "player/relapse",
      record(item.id),
      "Relapse",
      { kind: "relapse", art: getCardArtUrl("symptom", "relapse"), effect: "Players with chronic infections gain Symptoms." },
      "player",
      item.front.slice("RELAPSE\n".length),
    ),
  );

function archived(id: string, kind: "legacy" | "operations", title: string): Card {
  const entry = record(id);
  return card(id, entry, title, { kind }, print(entry, "back"));
}

function legacy(id: string) {
  const blank = blanks.find(entry => entry.id === id);
  if (blank) return { ...infection(null, blank.intensity), id, source: id };
  const insert = [...events, ...relapse, ...symptoms].find(entry => entry.source === id);
  if (insert) return { ...insert, id };
  const item = pack.legacyArchive[id]!;
  const code = id.startsWith("legacy/sealed-") && !item.code.startsWith("sealed-")
    ? `0005 · ${item.code}` : item.code;
  const label = item.marker === "continue" ? code : `${code} · ${item.marker}`;
  return archived(id, "legacy", label);
}

const operations = entries
  .filter((r) => r.id.startsWith("operations/"))
  .map((entry) => {
    if (entry.printedCode) {
      const op = pack.operationsArchive[Number(entry.printedCode)];
      if (op?.id !== entry.id) throw new Error(`Mismatched operations card ${entry.id}`);
      return {
        order: op.number,
        card: archived(entry.id, "operations", `Operations ${op.number}`),
      };
    }
    const text = print(entry, "front").text;
    const first = text.startsWith("THIS IS THE OPERATIONS DECK");
    if (!first && !text.includes("BOTTOM OF THE OPERATIONS DECK"))
      throw new Error(`Unknown operations divider ${entry.id}`);
    return {
      order: first ? -Infinity : Infinity,
      card: archived(entry.id, "operations", first ? "Instructions" : "End of deck"),
    };
  })
  .sort((a, b) => a.order - b.order)
  .map((item) => item.card);

export function temporaryCard(occupation: OccupationId) {
  const card = temporaryAliases.find(item => item.occupation === occupation)?.card;
  if (card?.face.kind !== "alias") throw new Error(`Missing temporary alias for ${occupation}`);
  return { card, name: card.title, label: SYMBOL_BY_ID[card.face.affiliation].label, ...card.face };
}

export const temporaryAliases = entries
  .filter((entry) => entry.id.startsWith("alias/"))
  .map((entry) => {
    const text = print(entry, "front").text;
    const match = /^TEMPORARY ALIAS\s+([^:]+):\s*([\s\S]+?)\s+Cover\s+([\s\S]+)$/i.exec(text);
    if (!match) throw new Error(`Unrecognized temporary alias ${entry.id}`);
    const [, title, ability, cover] = match;
    const job = pack.occupations.find((occupation) => occupation.name === title);
    if (!job) throw new Error(`No occupation for ${title}`);
    const printed = card(
      entry.id,
      entry,
      job.name,
      {
        kind: "alias",
        affiliation: job.affiliation,
        ability: ability!,
        cover: cover!,
      },
      print(entry, "back"),
    );
    return { occupation: job.id, card: printed };
  });

type ReferenceSource = { kind: "door"; id: DoorId } | { kind: "box"; id: BoxId };

function sticker(title: string, source: ReferenceSource) {
  const contents = source.kind === "door" ? pack.doorArchive[source.id] : pack.boxArchive[source.id];
  const text = contents?.find(line => line.startsWith(title) && !line.includes("\nRULE "));
  if (!text) throw new Error(`Missing reference sticker: ${title}`);
  return { title, text: text.slice(title.length).trim(), source };
}

export const referenceStickers = [
  sticker("DISRUPT TRIAL", { kind: "door", id: "35" }),
  sticker("CHANGE ALIAS", { kind: "box", id: "0007" }),
  sticker("CREATE CHECKPOINT", { kind: "box", id: "0004" }),
  sticker("ENTER/EXIT INFILTRATION SITE", { kind: "box", id: "0006" }),
  sticker("INFILTRATE", { kind: "box", id: "0006" }),
  sticker("GET TREATMENT", { kind: "door", id: "36" }),
  sticker("DISABLE SATELLITE", { kind: "door", id: "37" }),
  sticker("UNLOCK HATCHWAY", { kind: "door", id: "39" }),
];
export type ReferenceSticker = typeof referenceStickers[number];

export function markReference(card: Card, stickers: readonly ReferenceSticker[]): Card {
  if (card.face.kind !== "reference") throw new Error(`Cannot add reference stickers to ${card.id}`);
  return {
    ...card, face: { ...card.face, stickers },
    text: [card.text, ...stickers.map(s => `${s.title}\n${s.text}`)].join("\n\n"),
  };
}

const references = entries
  .filter((entry) => entry.id.startsWith("reference/"))
  .map((entry) => {
    const printed = /(\w+) pawn printed/i.exec(entry.provenance.note)?.[1]?.toLowerCase();
    // The blue print belongs to the teal pawn, named green by the engine.
    const seat = PASSPORT_COLORS.find(
      (color) => color === (printed === "blue" ? "green" : printed),
    );
    if (!seat) throw new Error(`Missing seat for ${entry.id}`);
    return card(
      entry.id,
      entry,
      `${seat[0]!.toUpperCase()}${seat.slice(1)} · Actions`,
      { kind: "reference", seat, stickers: [] },
      null,
    );
  });

export function referenceForSeat(
  color: PassportColor,
  campaign: Pick<PlayerView["campaign"], "openedBoxes" | "openedDoors">,
): Card {
  const card = references.find(({ face }) => face.kind === "reference" && face.seat === color);
  if (!card) throw new Error(`Missing reference for ${color}`);
  return markReference(card, referenceStickers.filter(({ source }) => source.kind === "door"
    ? campaign.openedDoors.includes(source.id)
    : campaign.openedBoxes.includes(source.id)));
}

const extras = entries
  .filter((entry) => entry.id.startsWith("mod/") || entry.id.startsWith("sheet/"))
  .map((entry) => {
    const title = entry.id.startsWith("mod/")
      ? "Mod introduction"
      : `Escalation · cell ${entry.id.split("/").at(-1)}`;
    const back = entry.faces.some((side) => side.id === "back") ? print(entry, "back") : null;
    return card(entry.id, entry, title, { kind: "extra" }, back);
  });

const legacyGroups: CardGroup[] = [];
for (const stack of entries.filter((entry) => entry.id.startsWith("deck/legacy-"))) {
  const ids = new Set(stack.edges.map((edge) => edge.targetId));
  const order = [...pack.legacyDrawOrder, ...pack.sealedLegacyOrder].filter((id) => ids.has(id));
  if (order.length !== ids.size) throw new Error(`Missing draw order for ${stack.id}`);
  const sealed = stack.id === "deck/legacy-sealed";
  const part = stack.id.split("-").at(-1);
  legacyGroups.push({
    id: stack.id.slice(5),
    name: sealed ? "Legacy · Box 0005" : `Legacy · Part ${part}`,
    cards: order.map(legacy),
  });
}

export const groups: readonly CardGroup[] = [
  { id: "cities", name: "Cities", cards: cities },
  { id: "events", name: "Events", cards: events },
  { id: "escalation", name: "Escalation", cards: escalations },
  { id: "satellites", name: "Satellites", cards: satellites },
  { id: "relapse", name: "Relapse", cards: relapse },
  { id: "threat", name: "Threats", cards: threats },
  { id: "infection", name: "Infections", cards: pack.cities.map((city) => infection(city.id, 0)) },
  { id: "symptoms", name: "Symptoms", cards: symptoms },
  { id: "aliases", name: "Temporary aliases", cards: temporaryAliases.map(({ card }) => card) },
  { id: "references", name: "References", cards: references },
  { id: "operations", name: "Operations", cards: operations },
  ...legacyGroups,
  { id: "extras", name: "Archive extras", cards: extras },
];

const index = new Map<string, Card>();
const sources = new Set<string>();
for (const group of groups) {
  if (!group.cards.length) throw new Error(`Empty card group ${group.name}`);
  for (const item of group.cards) {
    if (index.has(item.id)) throw new Error(`Duplicate card ${item.id}`);
    index.set(item.id, item);
    print(record(item.source), "front");
    if (item.back) print(record(item.source), "back");
    if (item.id === item.source) sources.add(item.source);
  }
}
for (const entry of entries) {
  if (entry.kind !== "deck" && !sources.has(entry.id))
    throw new Error(`Uncatalogued card ${entry.id}`);
}

export function getCard(id: string): Card {
  const entry = index.get(id);
  if (!entry) throw new Error(`Unknown card ${id}`);
  return entry;
}

const HAND_KINDS: PlayerCard["kind"][] = ["city", "event", "relapse", "symptom", "satellite", "escalation"];

export function sortHand<T extends { id: string; card: PlayerCard }>(hand: readonly T[]): T[] {
  const place = ({ card }: T) => {
    if (card.kind !== "city") return [HAND_KINDS.indexOf(card.kind), 0, 0];
    const { affiliation, region } = pack.cityById[card.city];
    return [0, AFFILIATIONS.indexOf(affiliation), REGIONS.indexOf(region)];
  };
  return hand.toSorted((a, b) => {
    const [x, y] = [place(a), place(b)];
    return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]! ||
      playerCard(a.card).title.localeCompare(playerCard(b.card).title) || a.id.localeCompare(b.id);
  });
}

export function playerCard(piece: PlayerCard): Card {
  switch (piece.kind) {
    case "city":
      return getCard(`player/${piece.city}`);
    case "event":
      return getCard(`event/${piece.event}`);
    case "satellite": {
      const source = pack.satellites.find(({ region }) => region === piece.region);
      if (!source) throw new Error(`Unknown satellite ${piece.region}`);
      return getCard(source.id);
    }
    case "escalation":
      return getCard("player/escalation");
    case "relapse":
      return getCard("player/relapse");
    case "symptom":
      return getCard(`symptom/${slug(piece.name)}`);
  }
}

export function threatResult(effect: string): string {
  switch (effect) {
    case "INCIDENT (4th agent)": return "4th agent triggered an incident";
    case "INFECTION -> OUTBREAK": return "Infection triggered an outbreak";
    case "INFECTION (+1 Disease cube)": return "+1 disease cube";
    case "FAILED (Incident supply empty)": return "No Incident tokens left";
    case "FAILED (Incident/Outbreak supply empty)": return "Infection · no outbreak tokens left";
    case "FAILED (Disease cube supply empty)": return "Infection · no disease cubes left";
    case "FAILED (agent supply empty)": return "No agents left";
    default: return effect.replace("opening setup: ", "").replace("1 agent(s)", "1 agent").replace("agent(s)", "agents");
  }
}

export function threatCard(piece: ThreatCard): Card {
  return piece.kind === "infection"
    ? infection(piece.city, piece.startingIntensity)
    : getCard(`threat/${piece.city}`);
}

export const stacks: CardGroup[] = entries
  .filter((entry) => entry.kind === "deck")
  .map((entry) => {
    const cards = entry.edges.map((edge) => getCard(edge.targetId));
    const group = groups.find((candidate) =>
      cards.every((piece) => candidate.cards.includes(piece)),
    );
    if (!group || !cards.length) throw new Error(`Unknown card deck ${entry.id}`);
    if (group.id === "operations" || group.id.startsWith("legacy-")) {
      if (cards.length !== group.cards.length || new Set(cards).size !== cards.length)
        throw new Error(`Incomplete or duplicate deck membership for ${entry.id}`);
      return group;
    }
    return {
      ...group,
      id: entry.id,
      name: group.id === "events" ? "Starting events" : group.name,
      cards,
    };
  });

export function drawPiles(world: World): CardGroup[] {
  const { game, campaign } = world;
  const events = activeEventsInReserve(world);
  const threats = game?.threatDeck.map(threatCard) ?? [];
  return [
    {
      id: "player",
      name: "Player",
      cards: game?.playerDeck.map((id) => playerCard(game.playerCards[id]!)) ?? [],
    },
    { id: "threat", name: "Threat · top", cards: threats },
    { id: "incident", name: "Incident · bottom", cards: threats.toReversed() },
    {
      id: "symptoms",
      name: "Symptoms",
      cards: game?.supplies.symptoms.map((name) => getCard("symptom/" + slug(name))) ?? [],
    },
    { id: "events", name: "Event reserve", cards: events.map((id) => getCard("event/" + id)) },
    {
      id: "legacy",
      name: "Legacy · remaining",
      cards: campaign.legacyOrder.slice(campaign.legacyIndex).map(getCard),
    },
  ];
}
