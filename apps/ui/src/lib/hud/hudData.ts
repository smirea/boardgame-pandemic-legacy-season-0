import {
  pack,
  type Affiliation,
  type CityId,
  type Command,
  type EventId,
  type PassportColor,
  type RegionId,
} from "@repo/game";
import { REGION_TOKENS, type RegionPatternKind } from "#lib/design/tokens.ts";
import { burnPipIndex, getCoverTrack, PASSPORT_PRESETS } from "#lib/passports/passportData.ts";
import type { BoardCityPieces, BoardSatellite } from "#lib/scene/parts/BoardPieces.svelte";
import type { SymbolId } from "#lib/symbols/symbols.ts";

export type HudEra = "prologue" | "april" | "september";

export type HudCardSpec =
  | { kind: "city"; id: string; city: CityId }
  | { kind: "symptom"; id: string; title: string; rule: string; severity: number };

export type CardCopyPips = {
  inDeck: number;
  inHands: number;
  discarded: number;
};

export type PaintedHandCard = {
  id: string;
  cardId?: string;
  kind: "city" | "symptom" | "event" | "relapse";
  label: string;
  city?: CityId;
  region?: RegionId;
  affiliation?: Affiliation;
  eventId?: EventId;
  symptom?: boolean;
  rule?: string;
  copyPips?: CardCopyPips;
  usesOverride?: readonly CardUseOffer[];
  src: string;
};

export type MiniCardGroup = {
  key: string;
  kind: "region" | "symptom" | "event";
  region?: RegionId;
  pattern?: RegionPatternKind;
  colorToken: string;
  tintToken: string;
  symbol?: SymbolId;
  count: number;
  label: string;
  cards: readonly PaintedHandCard[];
};

export type CardUseOffer = {
  key: string;
  label: string;
  detail: string;
  symbol: SymbolId;
  disabled?: boolean;
  city?: CityId;
  eventId?: EventId;
  actionKind?: "fly" | "safehouse" | "unrecorded" | "event" | "event-composer" | "share" | "team" | "command";
  command?: Command;
};

export type Season0ActionRow = {
  id: string;
  label: string;
  detail: string;
  symbol: SymbolId;
  legal: boolean;
  free?: boolean;
  reason?: string;
  targetCity?: CityId;
  command?: Command;
  pickerKind?:
    | "assemble-team"
    | "share-intel"
    | "drive-team"
    | "unrecorded-flight"
    | "checkpoint"
    | "infiltration"
    | "event";
};

export type TurnStepEntry = {
  id: number;
  label: string;
  detail?: string;
  symbol: SymbolId;
};

export type EraConfig = {
  month: string;
  shortMonth: string;
  funding: number;
  threatSlot: number;
  incidents: number;
  passportStackCount: 1 | 2 | 3;
  objectives: readonly { title: string; short: string; progress: string }[];
  restriction?: string;
  seatHands: Record<PassportColor, readonly HudCardSpec[]>;
  seatCoverScratched: Record<PassportColor, number>;
  pieces: readonly BoardCityPieces[];
  satellites: readonly BoardSatellite[];
};

const cityCard = (city: CityId): HudCardSpec => ({ kind: "city", id: city, city });
const symptomCard = (id: string, title: string, rule: string, severity: number): HudCardSpec => ({
  kind: "symptom",
  id,
  title,
  rule,
  severity,
});

export const ERA_CONFIG: Record<HudEra, EraConfig> = {
  prologue: {
    month: "PROLOGUE · ATTEMPT 1",
    shortMonth: "PROLOGUE",
    funding: 5,
    threatSlot: 0,
    incidents: 0,
    passportStackCount: 1,
    objectives: [{ title: "Locate MEDUSA sample in Europe", short: "MEDUSA Europe", progress: "1 / 2" }],
    seatHands: {
      green: [cityCard("washington"), cityCard("london"), cityCard("paris"), cityCard("madrid")],
      pink: [cityCard("paris"), cityCard("rome"), cityCard("algiers")],
      white: [cityCard("cairo"), cityCard("istanbul"), cityCard("baghdad")],
      black: [cityCard("moscow"), cityCard("prague"), cityCard("warsaw"), cityCard("east-berlin")],
    },
    seatCoverScratched: { black: 1, green: 0, pink: 1, white: 0 },
    pieces: [
      { city: "washington", safehouse: "permanent" },
      { city: "paris", agents: 2, vans: ["allied"] },
      { city: "moscow", agents: 2 },
      { city: "prague", agents: 1 },
    ],
    satellites: [],
  },
  april: {
    month: "APRIL 1962 · ATTEMPT 1",
    shortMonth: "APR 1962",
    funding: 6,
    threatSlot: 3,
    incidents: 2,
    passportStackCount: 2,
    objectives: [
      { title: "Disrupt African MEDUSA Trials", short: "African Trials", progress: "1 / 2" },
      { title: "Assemble Neutral Team", short: "Neutral Team", progress: "Ready" },
    ],
    seatHands: {
      green: [
        cityCard("washington"),
        cityCard("london"),
        cityCard("cairo"),
        cityCard("algiers"),
        symptomCard("symptom-memory", "Memory Loss", "Counts toward hand limit. Cannot be discarded.", 2),
      ],
      pink: [cityCard("paris"), cityCard("madrid"), cityCard("lagos"), cityCard("leopoldville")],
      white: [
        cityCard("cairo"),
        cityCard("khartoum"),
        cityCard("johannesburg"),
        cityCard("bombay"),
        symptomCard("symptom-fever", "Hemorrhagic Fever", "Counts toward hand limit. Costs 1 action to treat.", 1),
      ],
      black: [cityCard("moscow"), cityCard("east-berlin"), cityCard("warsaw"), cityCard("havana")],
    },
    seatCoverScratched: { black: 3, green: 2, pink: 2, white: 1 },
    pieces: [
      { city: "washington", safehouse: "permanent" },
      { city: "london", safehouse: "permanent", vans: ["allied"] },
      { city: "cairo", agents: 2, cubes: 2, vans: ["neutral"] },
      { city: "lagos", cubes: 3 },
      { city: "east-berlin", agents: 3 },
    ],
    satellites: [],
  },
  september: {
    month: "SEPTEMBER 1962 · ATTEMPT 1",
    shortMonth: "SEP 1962",
    funding: 4,
    threatSlot: 5,
    incidents: 4,
    passportStackCount: 3,
    objectives: [
      { title: "Infiltrate PEARL (Novosibirsk)", short: "PEARL", progress: "3/14" },
      { title: "Stop North American Trials", short: "NA", progress: "1/2" },
      { title: "Contain Siberian Outbreaks", short: "Siberia", progress: "Active" },
    ],
    restriction: "EVALUATION: OVERSIGHT REQUIRED",
    seatHands: {
      green: [
        cityCard("washington"),
        cityCard("tokyo"),
        cityCard("novosibirsk"),
        cityCard("moscow"),
        cityCard("sydney"),
        symptomCard("symptom-memory", "Memory Loss", "Counts toward hand limit. Cannot be discarded.", 2),
      ],
      pink: [
        cityCard("paris"),
        cityCard("east-berlin"),
        cityCard("prague"),
        cityCard("saigon"),
        symptomCard("symptom-paranoia", "Acute Paranoia", "Cannot Share Intel while symptomatic.", 2),
      ],
      white: [cityCard("cairo"), cityCard("lagos"), cityCard("manila"), cityCard("jakarta")],
      black: [cityCard("moscow"), cityCard("leningrad"), cityCard("peking"), cityCard("shanghai"), cityCard("havana")],
    },
    seatCoverScratched: { black: 6, green: 5, pink: 4, white: 3 },
    pieces: [
      { city: "washington", safehouse: "permanent" },
      { city: "novosibirsk", agents: 3, cubes: 2, vans: ["soviet"] },
      { city: "moscow", agents: 2, cubes: 1 },
      { city: "tokyo", safehouse: "temporary", vans: ["allied"] },
      { city: "havana", agents: 3 },
      { city: "cairo", cubes: 3 },
    ],
    satellites: [
      { region: "europe", angle: 0.4 },
      { region: "asia", angle: 1.9 },
    ],
  },
};

export type SeatDossierStats = {
  specialization: string | null;
  assets: readonly string[];
  liabilities: readonly string[];
  scratchedCover: number;
  totalCover: number;
  coverRemaining: number;
};

/** Summarizes an operative's live passport stats without spoiling the hidden burn-pip threshold. */
export function seatDossierStats(
  seat: PassportColor,
  affiliation: Affiliation,
  era: HudEra,
): SeatDossierStats {
  const preset = PASSPORT_PRESETS[seat][affiliation];
  const track = getCoverTrack(seat, affiliation);
  const totalCover = track.length;
  const maxSafeScratch = Math.max(0, burnPipIndex(track) - 1);
  const scratchedCover = Math.min(maxSafeScratch, ERA_CONFIG[era].seatCoverScratched[seat]);
  const spec = pack.specializations.find((s) => s.id === preset.specializationId)?.name ?? null;
  const assetLimit = era === "prologue" ? 0 : era === "april" ? 1 : 2;
  const liabilityLimit = era === "prologue" ? 0 : era === "april" ? 1 : 2;

  const assets = preset.assets
    .slice(0, assetLimit)
    .map((slot) => pack.assets.find((a) => a.id === slot.assetId)?.name ?? slot.assetId);
  const liabilities = preset.liabilities
    .slice(0, liabilityLimit)
    .map((slot) => pack.liabilities.find((l) => l.id === slot.liabilityId)?.name ?? slot.liabilityId);

  return {
    specialization: era === "prologue" ? null : spec,
    assets,
    liabilities,
    scratchedCover,
    totalCover,
    coverRemaining: Math.max(0, totalCover - scratchedCover),
  };
}

/**
 * Groups an operative's hand into compact Season 2-style mini-card stacks:
 * plain City cards stack by Region (preserving color + mandatory geometric pattern),
 * while Symptom cards stand alone with a biohazard/incident warning mark.
 */
export function groupHandForCorner(cards: readonly PaintedHandCard[]): MiniCardGroup[] {
  const regionMap = new Map<RegionId, PaintedHandCard[]>();
  const events: PaintedHandCard[] = [];
  const symptoms: PaintedHandCard[] = [];

  for (const card of cards) {
    if (card.kind === "event") {
      events.push(card);
    } else if (card.kind === "symptom" || card.kind === "relapse" || !card.region) {
      symptoms.push(card);
    } else {
      const bucket = regionMap.get(card.region) ?? [];
      bucket.push(card);
      regionMap.set(card.region, bucket);
    }
  }

  const groups: MiniCardGroup[] = [];
  for (const [region, bucket] of regionMap) {
    const token = REGION_TOKENS[region];
    groups.push({
      key: `region:${region}`,
      kind: "region",
      region,
      pattern: token.patternKind,
      colorToken: token.colorToken,
      tintToken: token.tintToken,
      count: bucket.length,
      label: `${bucket.length} ${token.label}: ${bucket.map((c) => c.label).join(", ")}`,
      cards: bucket,
    });
  }

  for (const card of events) {
    groups.push({
      key: `event:${card.id}`,
      kind: "event",
      colorToken: "--signal-classified-deep",
      tintToken: "--surface-manila",
      symbol: "debrief",
      count: 1,
      label: card.label,
      cards: [card],
    });
  }

  for (const card of symptoms) {
    groups.push({
      key: `symptom:${card.id}`,
      kind: "symptom",
      colorToken: "--signal-espionage-deep",
      tintToken: "--signal-medusa",
      symbol: "medusa",
      count: 1,
      label: card.label,
      cards: [card],
    });
  }

  return groups;
}

/** Computes legal and blocked Season 0 card uses shown as floating tags over a hovered card in the bottom dock. */
export function getCardUses(
  card: PaintedHandCard,
  currentCity: CityId,
  pieces: readonly BoardCityPieces[],
  actionsLeft: number,
  isActiveSeat: boolean,
): CardUseOffer[] {
  if (card.kind === "symptom") {
    return [
      {
        key: "symptom-locked",
        label: "Symptom · Locked",
        detail: "Cannot discard or fly",
        symbol: "medusa",
        disabled: true,
      },
    ];
  }
  if (!card.city) return [];

  const cityDef = pack.cityById[card.city];
  const currentPiece = pieces.find((p) => p.city === currentCity);

  if (!isActiveSeat) {
    return [];
  }

  if (actionsLeft <= 0) {
    return [
      {
        key: "no-actions",
        label: "0 actions left",
        detail: "End Turn or Undo Z",
        symbol: "action",
        disabled: true,
      },
    ];
  }

  if (card.city === currentCity) {
    const offers: CardUseOffer[] = [
      {
        key: "unrecorded",
        label: "Unrecorded Flight",
        detail: "Discard to fly anywhere",
        symbol: "action",
        actionKind: "unrecorded",
        city: card.city,
      },
    ];
    if (!currentPiece?.safehouse) {
      offers.push({
        key: "safehouse",
        label: "Build Safehouse",
        detail: `Establish at ${cityDef.name}`,
        symbol: "safehouse",
        actionKind: "safehouse",
        city: card.city,
      });
    }
    return offers;
  }

  if (cityDef.affiliation === "soviet") {
    return [
      {
        key: "soviet-blocked",
        label: "No Commercial Flight",
        detail: "Soviet bloc airspace closed",
        symbol: "soviet",
        disabled: true,
      },
    ];
  }

  return [
    {
      key: "commercial-flight",
      label: `Fly to ${cityDef.name}`,
      detail: cityDef.affiliation === "allied" ? "Reveal Allied card" : "Discard Neutral card",
      symbol: cityDef.affiliation,
      actionKind: "fly",
      city: card.city,
    },
  ];
}

/** Builds legal and unavailable Season 0 actions for the active operative's Action Sheet. */
export function buildSeason0Actions(params: {
  era: HudEra;
  seat: PassportColor;
  at: Record<PassportColor, CityId>;
  visibleSeats: readonly PassportColor[];
  hand: readonly PaintedHandCard[];
  pieces: readonly BoardCityPieces[];
  actionsLeft: number;
}): Season0ActionRow[] {
  const { era, seat, at, visibleSeats, hand, pieces, actionsLeft } = params;
  const cityId = at[seat];
  const city = pack.cityById[cityId];
  const here = pieces.find((p) => p.city === cityId);
  const canSpend = actionsLeft > 0;

  const firstNeighbor = city.connections[0];
  const flyableCard = hand.find(
    (c) => c.kind === "city" && c.city && c.city !== cityId && c.affiliation !== "soviet",
  );
  const hasCurrentCard = hand.some((c) => c.kind === "city" && c.city === cityId);
  const teammatesHere = visibleSeats.filter((other) => other !== seat && at[other] === cityId);
  const regionCount = hand.filter((c) => c.kind === "city" && c.region === city.region).length;
  const affCount = hand.filter((c) => c.kind === "city" && c.affiliation === city.affiliation).length;

  const rows: Season0ActionRow[] = [
    {
      id: "drive-ferry",
      label: "Drive / Ferry",
      detail: `${city.connections.length} connected cities from ${city.name}`,
      symbol: "action",
      legal: canSpend && Boolean(firstNeighbor),
      reason: canSpend ? undefined : "No actions remaining this turn",
      targetCity: firstNeighbor,
    },
    {
      id: "commercial-flight",
      label: flyableCard ? `Commercial Flight · ${flyableCard.label}` : "Commercial Flight",
      detail: flyableCard
        ? flyableCard.affiliation === "allied"
          ? "Reveal Allied city card to fly"
          : "Discard Neutral city card to fly"
        : "Reveal Allied or discard Neutral city card",
      symbol: flyableCard?.affiliation ?? "allied",
      legal: canSpend && Boolean(flyableCard),
      reason: !canSpend ? "No actions remaining this turn" : "No flyable Allied or Neutral city card in hand",
      targetCity: flyableCard?.city,
    },
    {
      id: "neutralize-agent",
      label: "Neutralize Agent",
      detail: here?.agents ? `Remove 1 of ${here.agents} enemy agents in ${city.name}` : "Remove an enemy agent in your city",
      symbol: "agent",
      legal: canSpend && (here?.agents ?? 0) > 0,
      reason: !canSpend ? "No actions remaining this turn" : `No enemy agents stationed in ${city.name}`,
    },
    {
      id: "build-safehouse",
      label: "Build Safehouse",
      detail: `Discard ${city.name} card to build a safehouse`,
      symbol: "safehouse",
      legal: canSpend && hasCurrentCard && !here?.safehouse,
      reason: !canSpend
        ? "No actions remaining this turn"
        : here?.safehouse
          ? `${city.name} already has a safehouse`
          : `Requires the ${city.name} city card`,
    },
    {
      id: "share-intel",
      label: "Share Intel",
      detail: `Exchange ${city.name} card with a co-located operative`,
      symbol: "cover",
      legal: canSpend && teammatesHere.length > 0 && hasCurrentCard,
      reason: !canSpend
        ? "No actions remaining this turn"
        : teammatesHere.length === 0
          ? `No other operative is in ${city.name}`
          : `Requires the ${city.name} card to exchange`,
    },
    {
      id: "identify-target",
      label: "Identify Target City",
      detail: `Discard 3 ${REGION_TOKENS[city.region].label} cards at a safehouse`,
      symbol: "target",
      legal: canSpend && Boolean(here?.safehouse) && regionCount >= 3,
      reason: !canSpend
        ? "No actions remaining this turn"
        : !here?.safehouse
          ? "Must be at a safehouse"
          : `Holding ${regionCount} of 3 ${REGION_TOKENS[city.region].label} cards`,
    },
    {
      id: "assemble-team",
      label: "Assemble Team",
      detail: `Discard 5 ${city.affiliation[0]!.toUpperCase()}${city.affiliation.slice(1)} cards at a safehouse`,
      symbol: `van-${city.affiliation}`,
      legal: canSpend && Boolean(here?.safehouse) && affCount >= 5,
      reason: !canSpend
        ? "No actions remaining this turn"
        : !here?.safehouse
          ? "Must be at a safehouse"
          : `Holding ${affCount} of 5 ${city.affiliation[0]!.toUpperCase()}${city.affiliation.slice(1)} cards`,
    },
  ];

  if (era !== "prologue") {
    rows.splice(3, 0, {
      id: "treat-medusa",
      label: "Treat MEDUSA",
      detail: here?.cubes ? `Clear 1 of ${here.cubes} MEDUSA cubes in ${city.name}` : "Remove a MEDUSA cube in your city",
      symbol: "medusa",
      legal: canSpend && (here?.cubes ?? 0) > 0,
      reason: !canSpend ? "No actions remaining this turn" : `No MEDUSA contamination in ${city.name}`,
    });
  }

  if (era === "september") {
    rows.push({
      id: "infiltrate-pearl",
      label: "Infiltrate PEARL",
      detail: "Enter the Siberian compound blueprint from Novosibirsk",
      symbol: "satellite",
      legal: canSpend && cityId === "novosibirsk",
      reason: !canSpend ? "No actions remaining this turn" : "Must be stationed in Novosibirsk",
    });
  }

  return rows;
}
