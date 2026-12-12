import {
  activeEventsInReserve,
  pack,
  PASSPORT_COLORS,
  type World,
  type Affiliation,
  type CityId,
  type PassportColor,
  type PlayerCard,
  type RegionId,
  type ThreatCard,
} from "@repo/game";
import { printedSide as print, type PrintRecord } from "#lib/archive.ts";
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
  | { kind: "infection"; city: CityId; intensity: number }
  | { kind: "event" | "symptom" | "relapse" | "escalation"; art: string }
  | { kind: "satellite"; region: RegionId; art: string }
  | { kind: "alias"; affiliation: Affiliation; ability: string; cover: string }
  | { kind: "reference"; seat: PassportColor }
  | { kind: "legacy" | "operations" | "extra"; url: string };

export type Card = {
  id: string;
  title: string;
  text: string;
  face: Face;
  back: "player" | { url: string; text: string } | null;
  source: string;
  copies: number;
};

export type CardGroup = { id: string; name: string; cards: readonly Card[] };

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

const cities = pack.cities.map(({ id, name }) =>
  card(`player/${id}`, record(`player/${id}`), name, { kind: "city", city: id }),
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

export function infection(city: CityId, intensity: number): Card {
  const { name } = pack.cityById[city];
  return {
    id: `infection/${city}`,
    title: name,
    face: { kind: "infection", city, intensity },
    text: `Starting intensity ${intensity}. Add one disease cube to ${name} when drawn.`,
    source: "Write-in infection card",
    copies: 1,
    back: print(record(`threat/${city}`), "back"),
  };
}

const events = pack.events.map(({ id, name, unlockedBy, text }) => {
  const entry = record(unlockedBy === "start" ? `event/${id}` : unlockedBy);
  return card(
    `event/${id}`,
    entry,
    name,
    { kind: "event", art: getCardArtUrl("event", id) },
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
const satellites = pack.satellites.map(({ id, region, text }) =>
  card(
    id,
    record(id),
    pack.regionNames[region],
    { kind: "satellite", region, art: getCardArtUrl("special", "satellite") },
    "player",
    text,
  ),
);

const legacyRecords = Object.values(pack.legacyArchive);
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
    { kind: "symptom", art: getCardArtUrl("symptom", key) },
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
      { kind: "relapse", art: getCardArtUrl("symptom", "relapse") },
      "player",
      item.front.slice("RELAPSE\n".length),
    ),
  );

function archived(id: string, kind: "legacy" | "operations", title: string): Card {
  const entry = record(id);
  return card(id, entry, title, { kind, url: print(entry, "front").url }, print(entry, "back"));
}

function legacy(id: string) {
  const item = pack.legacyArchive[id]!;
  const label = item.marker === "continue" ? item.code : `${item.code} · ${item.marker}`;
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

const aliases = entries
  .filter((entry) => entry.id.startsWith("alias/"))
  .map((entry) => {
    const text = print(entry, "front").text;
    const match = /^TEMPORARY ALIAS\s+([^:]+):\s*([\s\S]+?)\s+Cover\s+([\s\S]+)$/i.exec(text);
    if (!match) throw new Error(`Unrecognized temporary alias ${entry.id}`);
    const [, title, ability, cover] = match;
    const job = pack.occupations.find((occupation) => occupation.name === title);
    if (!job) throw new Error(`No occupation for ${title}`);
    return card(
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
  });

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
      { kind: "reference", seat },
      null,
    );
  });

const extras = entries
  .filter((entry) => entry.id.startsWith("mod/") || entry.id.startsWith("sheet/"))
  .map((entry) => {
    const title = entry.id.startsWith("mod/")
      ? "Mod introduction"
      : `Escalation · cell ${entry.id.split("/").at(-1)}`;
    const back = entry.faces.some((side) => side.id === "back") ? print(entry, "back") : null;
    return card(entry.id, entry, title, { kind: "extra", url: print(entry, "front").url }, back);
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
  { id: "aliases", name: "Temporary aliases", cards: aliases },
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
    sources.add(item.source);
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
    if (group.id === "operations" || group.id.startsWith("legacy-")) return group;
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
