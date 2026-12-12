import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type {
  Action,
  Command,
  Decision,
  EventId,
  InfiltrationSiteId,
  LiabilityId,
  LogEntry,
  OccupationId,
  RestrictionId,
  RoomId,
  RuleId,
  SpecializationId,
  World,
} from "@repo/game";
import {
  AFFILIATIONS,
  PASSPORT_COLORS,
  cityDef,
  cityOfCard,
  currentOccupation,
  currentSpecialization,
  discardableHandCards,
  hasAsset,
  hasEscalationOnStack,
  hasLiability,
  hasRule,
  isRestrictionActive,
  pack,
  pendingDecisions,
  seatOfPlayer,
  topDecision,
} from "@repo/game";
import { RUNS_ROOT } from "./config";

export const ALL_ACTION_IDS: readonly Action["a"][] = [
  "drive",
  "commercial-flight",
  "unrecorded-flight",
  "neutralize-agent",
  "share-intel",
  "build-safehouse",
  "identify-target-city",
  "assemble-team",
  "drive-team",
  "acquire-targets",
  "treat",
  "disrupt-trial",
  "change-alias",
  "spend-action-token",
  "create-checkpoint",
  "get-treatment",
  "disable-satellite",
  "enter-infiltration",
  "exit-infiltration",
  "infiltrate",
  "complete-infiltration-objective",
  "unlock-hatchway",
  "coordinator-move",
  "clinic-planner-flight",
  "aluminum-take",
  "cargo-pilot-flight",
  "first-assistant-draw",
  "visa-move",
  "shop-owner-swap",
  "crime-boss-remove",
  "politician-give",
  "field-medic-treat",
  "cobbler-convert",
  "test-pilot-remove-satellite",
  "spy-camera-draw",
  "auth-424-remove",
  "auth-715-clear",
  "auth-405-move-team",
  "black-book-safehouse",
  "experimental-medicine-treat",
  "unapproved-supplements-treat",
  "tracking-device-peek",
  "use-help-from-sabik",
];

export const ALL_DECISION_IDS: readonly Decision["t"][] = [
  "create-aliases",
  "psych-questions",
  "transmission-report",
  "deployment-report",
  "sabik-offer",
  "file-report",
  "door14-briefcase",
  "place-counter-surveillance",
  "kill-contact",
  "free-infrared-goggles",
  "december-choice",
  "distribute-action-tokens",
  "choose-return-symptom",
  "remove-agents-board",
  "reveal-pearl-tokens",
  "place-free-checkpoint",
  "pick-temp-alias",
  "hand-limit",
  "discard-card",
  "cover-mitigation",
  "choose-liability",
  "escalation",
  "remove-safehouse",
  "forecast",
  "border-security",
  "room-choice",
];

export const ALL_DISTINCT_ASSET_IDS: readonly string[] = [
  "visa",
  ...pack.assets.filter((a) => a.category !== "visa").map((a) => a.id),
];

export const ALL_EVENT_IDS: readonly EventId[] = pack.events.map((e) => e.id);
export const ALL_OCCUPATION_IDS: readonly OccupationId[] = pack.occupations.map((o) => o.id);
export const ALL_SPECIALIZATION_IDS: readonly SpecializationId[] = pack.specializations.map((s) => s.id);
export const ALL_LIABILITY_IDS: readonly LiabilityId[] = pack.liabilities.map((l) => l.id);
export const ALL_RESTRICTION_IDS: readonly RestrictionId[] = pack.restrictions.map((r) => r.id);
export const ALL_SITE_IDS: readonly InfiltrationSiteId[] = ["sabik-safehouse", "sabik-hq", "langley", "pearl"];
export const ALL_ROOM_IDS: readonly RoomId[] = Object.keys(pack.roomById) as RoomId[];
export const ALL_PEARL_DOORS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
export const ALL_TUNNEL_IDS: readonly string[] = pack.sites.pearl.edges
  .filter((e) => e.hatchway)
  .map((e) => e.id);
export const ALL_RULE_IDS: readonly RuleId[] = Object.keys(pack.ruleByLetter) as RuleId[];
export const ALL_BOX_IDS: readonly string[] = ["0001", "0002", "0003", "0004", "0005", "0006", "0007", "0008"];

export const ALL_SYSTEM_IDS = [
  // Incidents & Escalation
  "incident:sleeper-cells",
  "incident:safehouse-compromised",
  "incident:recognized",
  "incident:teams-compromised",
  "incident:multi-city-wave",
  "escalation:increase",
  "escalation:add-agents",
  "escalation:intensify",
  "escalation:pursuit",
  // Event timing & carry variants
  "event:counter-intelligence-escalation",
  "event:hand-limit-play",
  "event:airlift-carry",
  "event:weekend-rendezvous-carry",
  // Disease, Outbreaks, Contamination, Symptoms, Relapse
  "disease:outbreak",
  "disease:chain-outbreak",
  "disease:contamination",
  "disease:exposed-city",
  "disease:symptom-gained",
  "disease:symptom-returned",
  "disease:chronic-infection",
  "disease:relapse",
  // Satellites
  "satellite:launched",
  "satellite:plus-surv",
  "satellite:disabled",
  "satellite:destroyed",
  "satellite:removed-test-pilot",
  // Pursuit & Checkpoints
  "pursuit:spread",
  "pursuit:blocked-checkpoint",
  "pursuit:blocked-team",
  "pursuit:removed-active-team",
  "pursuit:completed",
  "pursuit:failed-soviet",
  "checkpoint:created",
  "checkpoint:relocated",
  // Cover, Burn, Temp Alias
  "cover:empty",
  "cover:discard",
  "cover:liability",
  "cover:burned",
  "cover:temp-alias-picked",
  "cover:temp-alias-discard",
  // Infiltration edge mechanics
  "infiltration:rule-r-multi-symbol",
  "infiltration:loading-dock-105",
  "infiltration:mop-up-exit",
  "infiltration:get-out",
  "infiltration:door41-override",
  "infiltration:cover-before-reward",
  // Campaign & Legacy & Upkeep
  "campaign:door14-open",
  "campaign:door14-blow-up",
  "campaign:door14-ignore-resolve",
  "campaign:discretionary-budget",
  "campaign:help-from-sabik-multi",
  "campaign:psych-1",
  "campaign:psych-2",
  "campaign:psych-3",
  "campaign:psych-4",
  "campaign:branch-cia",
  "campaign:branch-sabik",
  "campaign:annual-review",
  "campaign:undo",
  "campaign:refund",
  "campaign:upkeep-perm-safehouse",
  "campaign:upkeep-counter-surv",
  "campaign:upkeep-asset",
] as const;

export type SystemCoverageId = (typeof ALL_SYSTEM_IDS)[number];

export type CoverageBucket = Record<string, number>;

export type CoverageSnapshot = {
  actions: CoverageBucket;
  events: CoverageBucket;
  decisions: CoverageBucket;
  occupations: CoverageBucket;
  specializations: CoverageBucket;
  assets: CoverageBucket;
  liabilitiesGained: CoverageBucket;
  liabilitiesTriggered: CoverageBucket;
  restrictions: CoverageBucket;
  sites: CoverageBucket;
  rooms: CoverageBucket;
  pearlDoors: CoverageBucket;
  tunnels: CoverageBucket;
  systems: CoverageBucket;
  boxes: CoverageBucket;
  rules: CoverageBucket;
};

export type GlobalCoverageLedger = {
  updatedAt: string;
  runs: string[];
  coverage: CoverageSnapshot;
};

export const GLOBAL_LEDGER_PATH = join(RUNS_ROOT, "coverage-ledger.json");

export function createCoverageSnapshot(): CoverageSnapshot {
  return {
    actions: {},
    events: {},
    decisions: {},
    occupations: {},
    specializations: {},
    assets: {},
    liabilitiesGained: {},
    liabilitiesTriggered: {},
    restrictions: {},
    sites: {},
    rooms: {},
    pearlDoors: {},
    tunnels: {},
    systems: {},
    boxes: {},
    rules: {},
  };
}

function hit(bucket: CoverageBucket, key: string, by = 1): void {
  if (!key) return;
  bucket[key] = (bucket[key] ?? 0) + by;
}

const ASSET_ACTION_MAP: Partial<Record<Action["a"], string>> = {
  "visa-move": "visa",
  "shop-owner-swap": "shop-owner",
  "crime-boss-remove": "crime-boss",
  "politician-give": "politician",
  "field-medic-treat": "field-medic",
  "cobbler-convert": "cobbler",
  "test-pilot-remove-satellite": "test-pilot",
  "spy-camera-draw": "spy-camera",
  "auth-424-remove": "auth-424",
  "auth-715-clear": "auth-715",
  "auth-405-move-team": "auth-405",
  "black-book-safehouse": "black-book",
  "experimental-medicine-treat": "experimental-medicine",
  "unapproved-supplements-treat": "unapproved-supplements",
  "tracking-device-peek": "tracking-device",
};

/**
 * Records strictly VERIFIED mechanic executions (never passive presence on an alias!)
 * by comparing `worldBefore`, `cmd`, `worldAfter`, and emitted `newLogEntries`.
 */
export function recordStepCoverage(
  cov: CoverageSnapshot,
  worldBefore: World,
  cmd: Command,
  worldAfter: World,
  newLogEntries: readonly LogEntry[],
): void {
  const gBefore = worldBefore.game;
  const gAfter = worldAfter.game;
  const seat = seatOfPlayer(worldBefore, cmd.player);
  const topBefore = topDecision(worldBefore);

  if (cmd.type === "UNDO") {
    hit(cov.systems, "campaign:undo");
    return;
  }
  if (cmd.type === "REFUND") hit(cov.systems, "campaign:refund");

  if (cmd.type === "PURCHASE") {
    if (cmd.purchase.t === "permanent-safehouse") hit(cov.systems, "campaign:upkeep-perm-safehouse");
    if (cmd.purchase.t === "counter-surveillance") hit(cov.systems, "campaign:upkeep-counter-surv");
    if (cmd.purchase.t === "asset") hit(cov.systems, "campaign:upkeep-asset");
  }

  if (cmd.type === "CONFIRM_EVENTS" && (gBefore?.discretionaryCheckedThisGame ?? 0) > 0) {
    hit(cov.systems, "campaign:discretionary-budget");
  }

  if (cmd.type === "RESOLVE_DOOR_14") {
    hit(cov.systems, "campaign:door14-ignore-resolve");
    if (cmd.choice === "open") hit(cov.systems, "campaign:door14-open");
    if (cmd.choice === "blow-up") hit(cov.systems, "campaign:door14-blow-up");
  }

  if (cmd.type === "ACTION" && gBefore && gAfter && seat) {
    const a = cmd.action;
    hit(cov.actions, a.a);

    const occ = currentOccupation(worldBefore, seat);
    const spec = currentSpecialization(worldBefore, seat);
    const locBefore = gBefore.players[seat].location;

    // Active asset actions
    const mappedAsset = ASSET_ACTION_MAP[a.a];
    if (mappedAsset) hit(cov.assets, mappedAsset);

    // Active occupation actions
    if (a.a === "coordinator-move") hit(cov.occupations, "medical-conference-coordinator");
    if (a.a === "clinic-planner-flight") hit(cov.occupations, "clinic-planner");
    if (a.a === "aluminum-take") hit(cov.occupations, "aluminum-salesperson");
    if (a.a === "cargo-pilot-flight") hit(cov.occupations, "cargo-pilot");
    if (a.a === "first-assistant-draw") hit(cov.occupations, "first-assistant");

    // Passive / cost-modifying occupations & assets verified by actual execution
    if (a.a === "build-safehouse") {
      if (occ === "clinic-planner" && !a.card) hit(cov.occupations, "clinic-planner");
      if (isRestrictionActive(gBefore, "passive") && a.extraCard) hit(cov.restrictions, "passive");
    }
    if (a.a === "assemble-team") {
      if (occ === "hospital-administrator" && a.cards.length <= 5) {
        const expectedWithArrogant = isRestrictionActive(gBefore, "arrogant") ? 5 : 4;
        if (a.cards.length === expectedWithArrogant) hit(cov.occupations, "hospital-administrator");
      }
      if (isRestrictionActive(gBefore, "arrogant")) hit(cov.restrictions, "arrogant");
    }
    if (a.a === "share-intel") {
      const cardCity = cityOfCard(gBefore, a.card);
      const giver = a.direction === "give" ? seat : a.target;
      if (currentOccupation(worldBefore, giver) === "research-assistant" && cardCity && cardCity !== locBefore) {
        hit(cov.occupations, "research-assistant");
      }
      if (isRestrictionActive(gBefore, "soft") && a.extraDiscard) hit(cov.restrictions, "soft");
    }
    if (a.a === "identify-target-city") {
      if (occ === "electrician") hit(cov.occupations, "electrician");
      if (hasAsset(worldBefore, seat, "code-book")) hit(cov.assets, "code-book");
      const obj = gBefore.objectives.find((o) => o.id === a.objective);
      if (
        hasAsset(worldBefore, seat, "shortwave-radio") &&
        obj?.unknownRegion &&
        cityDef(locBefore).region !== obj.unknownRegion
      ) {
        hit(cov.assets, "shortwave-radio");
      }
      if (isRestrictionActive(gBefore, "evasive")) hit(cov.restrictions, "evasive");
    }
    if (a.a === "commercial-flight") {
      const dest = cityOfCard(gBefore, a.card);
      if (dest) {
        const aff = cityDef(dest).affiliation;
        if (aff === "soviet" && hasAsset(worldBefore, seat, "forged-papers")) {
          hit(cov.assets, "forged-papers");
        }
        if (aff === "neutral" && isRestrictionActive(gBefore, "hesitant") && a.extraCard) {
          hit(cov.restrictions, "hesitant");
        }
        if (aff === "allied" && isRestrictionActive(gBefore, "unpredictable")) {
          hit(cov.restrictions, "unpredictable");
        }
      }
    }
    if (a.a === "neutralize-agent") {
      const removed = gBefore.locations[locBefore].agents - gAfter.locations[locBefore].agents;
      if (spec === "deep-cover" && removed >= 2) hit(cov.specializations, "deep-cover");
      else if (hasAsset(worldBefore, seat, "gunbrella") && removed >= 2) hit(cov.assets, "gunbrella");
    }
    if (a.a === "treat") {
      if (spec === "treat") hit(cov.specializations, "treat");
    }
    if (
      (a.a === "drive" ||
        a.a === "commercial-flight" ||
        a.a === "unrecorded-flight" ||
        a.a === "cargo-pilot-flight" ||
        a.a === "visa-move") &&
      a.carryTeams &&
      a.carryTeams.length > 0
    ) {
      hit(cov.specializations, "transport-crew");
    }
    if (a.a === "create-checkpoint") {
      hit(cov.systems, "checkpoint:created");
      if (a.relocateFrom) hit(cov.systems, "checkpoint:relocated");
    }
    if (a.a === "test-pilot-remove-satellite") {
      hit(cov.systems, "satellite:removed-test-pilot");
    }
    if (a.a === "use-help-from-sabik") {
      hit(cov.restrictions, a.restriction);
      if (gAfter.ignoredRestrictionsThisTurn.length >= 2) {
        hit(cov.systems, "campaign:help-from-sabik-multi");
      }
    }
    if (a.a === "infiltrate") {
      const inf = gBefore.players[seat].infiltration;
      if (inf) {
        const edge = pack.sites[inf.site].edges.find(
          (e) => (e.a === inf.room && e.b === a.to) || (e.b === inf.room && e.a === a.to),
        );
        if (edge && !edge.hatchway) {
          const tokens = gBefore.infiltrationSites[inf.site]!.tokens.filter((t) => t.edgeId === edge.id);
          if (hasRule(worldBefore.campaign, "R") && tokens.length > a.revealCards.length) {
            hit(cov.systems, "infiltration:rule-r-multi-symbol");
          }
          if (hasAsset(worldBefore, seat, "portable-computing-device")) {
            const keypads = tokens
              .filter((t) => t.symbol.kind === "keypad")
              .map((t) => (t.symbol as { kind: "keypad"; value: number }).value);
            const revealedKeypads = a.revealCards
              .map((id) => cityOfCard(gBefore, id))
              .filter((c): c is NonNullable<typeof c> => c !== null)
              .map((c) => cityDef(c).keypad);
            if (keypads.some((k) => !revealedKeypads.includes(k))) {
              hit(cov.assets, "portable-computing-device");
            }
          }
        }
      }
    }
    if (a.a === "disrupt-trial" && hasLiability(worldBefore, seat, "incautious")) {
      hit(cov.liabilitiesTriggered, "incautious");
    }
  }

  if (cmd.type === "PLAY" && gBefore) {
    hit(cov.events, cmd.play.e);
    if (cmd.play.e === "counter-intelligence" && topBefore?.t === "escalation") {
      hit(cov.systems, "event:counter-intelligence-escalation");
    }
    if (topBefore?.t === "hand-limit") {
      hit(cov.systems, "event:hand-limit-play");
    }
    if (cmd.play.e === "airlift" && cmd.play.carryTeams?.length) {
      hit(cov.specializations, "transport-crew");
      hit(cov.systems, "event:airlift-carry");
    }
    if (cmd.play.e === "weekend-rendezvous" && cmd.play.carryTeams?.length) {
      hit(cov.specializations, "transport-crew");
      hit(cov.systems, "event:weekend-rendezvous-carry");
    }
    if (cmd.play.e === "undocumented-actions") {
      hit(cov.restrictions, cmd.play.restriction);
    }
  }

  if (cmd.type === "SIGN_PASSPORT" && topDecision(worldAfter)?.t !== "create-aliases") {
    hit(cov.decisions, "create-aliases");
  }
  if (cmd.type === "DECIDE") {
    hit(cov.decisions, cmd.answer.t);
    if (cmd.answer.t === "sabik-offer") {
      hit(cov.systems, `campaign:branch-${worldAfter.campaign.branch}`);
    }
    if (cmd.answer.t === "cover-mitigation") {
      if (cmd.answer.choice === "suitcase") hit(cov.assets, "suitcase-full-of-money");
      if (cmd.answer.choice === "collective-manager") hit(cov.occupations, "collective-manager");
    }
    if (cmd.answer.t === "escalation" && topBefore?.t === "escalation") {
      hit(cov.systems, `escalation:${topBefore.step}`);
    }
    if (cmd.answer.t === "pick-temp-alias") {
      hit(cov.systems, "cover:temp-alias-picked");
    }
    if (cmd.answer.t === "door14-briefcase") {
      if (cmd.answer.choice === "open") hit(cov.systems, "campaign:door14-open");
      if (cmd.answer.choice === "blow-up") hit(cov.systems, "campaign:door14-blow-up");
    }
    if (cmd.answer.t === "place-free-checkpoint") {
      hit(cov.systems, "checkpoint:created");
      if (cmd.answer.relocateFrom) hit(cov.systems, "checkpoint:relocated");
    }
    if (cmd.answer.t === "border-security" && !cmd.answer.done && cmd.answer.neighbor) {
      hit(cov.systems, "checkpoint:created");
      if (cmd.answer.relocateFrom) hit(cov.systems, "checkpoint:relocated");
    }
  }

  if (gBefore && gAfter && !gAfter.outcome && !hasEscalationOnStack(worldAfter)) {
    for (const s of gAfter.seats) {
      if (
        gAfter.players[s].hand.length === 8 && hasAsset(worldAfter, s, "prescription-pills") &&
        (gBefore.players[s].hand.length !== 8 || !hasAsset(worldBefore, s, "prescription-pills") ||
          hasEscalationOnStack(worldBefore)) && discardableHandCards(gAfter, s).length > 0
      ) {
        hit(cov.assets, "prescription-pills");
      }
    }
  }

  // Scan emitted log entries for passive triggers, incidents, outbreaks, satellites, pursuits, infiltration, psych evals
  // Each wave draws one bottom card, even if it placed several tokens.
  const waves = newLogEntries.filter((e) => e.t === "incident").length;
  if (gBefore && gAfter && waves && gAfter.stats.incidents - gBefore.stats.incidents > waves &&
      gAfter.threatDeck.length > 0) {
    hit(cov.systems, "incident:multi-city-wave");
  }

  for (const entry of newLogEntries) {
    switch (entry.t) {
      case "incident": {
        const title = entry.title.toUpperCase();
        if (title.includes("SLEEPER")) hit(cov.systems, "incident:sleeper-cells");
        else if (title.includes("SAFEHOUSE")) hit(cov.systems, "incident:safehouse-compromised");
        else if (title.includes("RECOGNIZED")) hit(cov.systems, "incident:recognized");
        else if (title.includes("TEAMS")) hit(cov.systems, "incident:teams-compromised");
        break;
      }
      case "outbreak":
        hit(cov.systems, "disease:outbreak");
        if (entry.chain) hit(cov.systems, "disease:chain-outbreak");
        break;
      case "symptom":
        if (entry.action === "gained") {
          hit(cov.systems, "disease:symptom-gained");
        }
        if (entry.action === "returned") {
          hit(cov.systems, "disease:symptom-returned");
          if (gBefore && gAfter && newLogEntries.some(e => e.t === "move" && e.seat === entry.seat)) {
            const pAfter = gAfter.players[entry.seat];
            const toCity = pAfter.location;
            if (currentOccupation(worldAfter, entry.seat) === "red-army-doctor" && cityDef(toCity).affiliation === "soviet") {
              hit(cov.occupations, "red-army-doctor");
            }
            const passport = pAfter.passport;
            const alias = passport && pAfter.activeAlias ? worldAfter.campaign.passports[passport].aliases[pAfter.activeAlias] : null;
            if (alias?.assets.some((a) => !a.dead && a.id === "army-doctor" && a.city === toCity)) {
              hit(cov.assets, "army-doctor");
            }
          }
        }
        break;
      case "satellite":
        if (entry.action === "launched") hit(cov.systems, "satellite:launched");
        if (entry.action === "disabled") hit(cov.systems, "satellite:disabled");
        if (entry.action === "destroyed") hit(cov.systems, "satellite:destroyed");
        break;
      case "burned":
        hit(cov.systems, "cover:burned");
        break;
      case "cover": {
        if (entry.result === "empty") hit(cov.systems, "cover:empty");
        if (entry.result === "discard") hit(cov.systems, "cover:discard");
        if (entry.result === "liability") hit(cov.systems, "cover:liability");
        if (entry.result === "temp-discard" || entry.result === "temp-discard-choice") {
          hit(cov.systems, "cover:temp-alias-discard");
        }
        const src = entry.source;
        if (src.startsWith("Surveillance in ")) {
          const pSeat = gAfter?.players[entry.seat];
          if (pSeat && gAfter?.satellites.includes(cityDef(pSeat.location).region)) {
            hit(cov.systems, "satellite:plus-surv");
          }
        }
        if (src.startsWith("Mop Up in ")) hit(cov.systems, "infiltration:mop-up-exit");
        if (src.startsWith("Recognized liability")) hit(cov.liabilitiesTriggered, "recognized-region");
        if (src.startsWith("Monitored (soviet)")) hit(cov.liabilitiesTriggered, "monitored-soviet");
        if (src.startsWith("Monitored (neutral)")) hit(cov.liabilitiesTriggered, "monitored-neutral");
        if (src.startsWith("Monitored (allied)")) hit(cov.liabilitiesTriggered, "monitored-allied");
        break;
      }
      case "infiltration":
        if (entry.detail.startsWith("Entered ")) {
          hit(cov.sites, entry.site);
          hit(cov.rooms, entry.room);
        }
        if (entry.detail.startsWith("Scratched ")) hit(cov.systems, "infiltration:cover-before-reward");
        if (entry.detail.includes("Debrief 105")) hit(cov.systems, "infiltration:loading-dock-105");
        if (entry.detail.includes("Door 41")) hit(cov.systems, "infiltration:door41-override");
        break;
      case "pursuit": {
        const d = entry.detail;
        if (d.includes("Pursuit spread to:") && !d.includes("spread to: none")) hit(cov.systems, "pursuit:spread");
        if (d.includes("[checkpoint]")) hit(cov.systems, "pursuit:blocked-checkpoint");
        if (d.includes("[active team]")) hit(cov.systems, "pursuit:blocked-team");
        if (d.includes("removed Pursuit token")) hit(cov.systems, "pursuit:removed-active-team");
        if (d.includes("Pursuit token reached Soviet city")) hit(cov.systems, "pursuit:failed-soviet");
        break;
      }
      case "objective": {
        if (entry.status === "completed" && gAfter?.objectives.some((o) => o.id === entry.objective && o.kind === "pursuit")) {
          hit(cov.systems, "pursuit:completed");
        }
        break;
      }
      case "note": {
        const t = entry.text;
        if (t.endsWith("reward after being burned during cover scratch")) {
          hit(cov.systems, "infiltration:cover-before-reward");
        }
        if (t.startsWith("Plastics Technician gained")) hit(cov.occupations, "plastics-technician");
        if (t.startsWith("Dr. Robert granted")) hit(cov.assets, "dr-robert");
        if (t.startsWith("Street Cleaner removed")) hit(cov.occupations, "street-cleaner");
        if (t.startsWith("Infrared Goggles granted")) hit(cov.assets, "infrared-goggles");
        if (
          t.includes("became Contaminated") ||
          (t.includes("+Contamination in ") && !t.includes("+Contamination in none"))
        ) {
          hit(cov.systems, "disease:contamination");
        }
        if (t.includes("became an Exposed City")) hit(cov.systems, "disease:exposed-city");
        if (t.includes("gained a Chronic Infection sticker")) hit(cov.systems, "disease:chronic-infection");
        if (t.startsWith("RELAPSE triggered")) hit(cov.systems, "disease:relapse");
        if (t.includes("Mop Up") && t.includes("shifted") && t.includes("infiltration")) {
          hit(cov.systems, "infiltration:mop-up-exit");
        }
        if (t.startsWith("Get Out! shifted")) hit(cov.systems, "infiltration:get-out");
        if (t.startsWith("Followed (soviet)")) hit(cov.liabilitiesTriggered, "followed-soviet");
        if (t.startsWith("Followed (neutral)")) hit(cov.liabilitiesTriggered, "followed-neutral");
        if (t.startsWith("Followed (allied)")) hit(cov.liabilitiesTriggered, "followed-allied");
        if (t.startsWith("Psych Eval 1 scored")) hit(cov.systems, "campaign:psych-1");
        if (t.startsWith("Psych Eval 2 scored")) hit(cov.systems, "campaign:psych-2");
        if (t.startsWith("Psych Eval 3 scored")) hit(cov.systems, "campaign:psych-3");
        if (t.startsWith("Psych Eval 4 scored")) hit(cov.systems, "campaign:psych-4");
        if (t.startsWith("Annual Review Final Score")) hit(cov.systems, "campaign:annual-review");
        if (t.includes("Door 41")) hit(cov.systems, "infiltration:door41-override");
        break;
      }
      default:
        break;
    }
  }

  const prior = pendingDecisions(worldBefore);
  for (const dec of pendingDecisions(worldAfter)) {
    if (dec.t === "discard-card") {
      if (prior.some(d => d.t === dec.t && d.source === dec.source && d.seat === dec.seat)) continue;
      if (dec.source.includes("Hassled (soviet)")) hit(cov.liabilitiesTriggered, "hassled-soviet");
      if (dec.source.includes("Hassled (neutral)")) hit(cov.liabilitiesTriggered, "hassled-neutral");
      if (dec.source.includes("Hassled (allied)")) hit(cov.liabilitiesTriggered, "hassled-allied");
    }
  }

  const cBefore = worldBefore.campaign;
  const cAfter = worldAfter.campaign;
  for (const b of cAfter.openedBoxes) if (!cBefore.openedBoxes.includes(b)) hit(cov.boxes, b);
  for (const r of cAfter.rules) if (!cBefore.rules.includes(r)) hit(cov.rules, r);
  for (const d of cAfter.pearlOpenedDoors) if (!cBefore.pearlOpenedDoors.includes(d)) hit(cov.pearlDoors, String(d));
  for (const tun of cAfter.pearlTunnels) if (!cBefore.pearlTunnels.includes(tun)) hit(cov.tunnels, tun);
  for (const color of PASSPORT_COLORS) {
    for (const aff of AFFILIATIONS) {
      const before = cBefore.passports[color].aliases[aff].liabilities;
      for (const { id } of cAfter.passports[color].aliases[aff].liabilities) {
        if (!before.some(l => l.id === id)) hit(cov.liabilitiesGained, id);
      }
    }
  }
}

/**
 * Records verified enforcement of blocking Liabilities & Restrictions when a player's attempted
 * command is legally rejected by that exact rule!
 */
export function recordRejectionCoverage(cov: CoverageSnapshot, reason: string): void {
  const lower = reason.toLowerCase();
  const liabilityChecks: [LiabilityId, string][] = [
    ["authorities-watching", "authorities watching"],
    ["cipher-decoded", "cipher decoded"],
    ["tracked", "tracked liability"],
    ["airports-alerted-soviet", "airports alerted liability prevents unrecorded flight from soviet"],
    ["airports-alerted-neutral", "airports alerted liability prevents unrecorded flight from neutral"],
    ["airports-alerted-allied", "airports alerted liability prevents unrecorded flight from allied"],
    ["symptomatic", "symptomatic"],
    ["suspected-identify", "suspected liability prevents identify target city"],
    ["watch-list", "watch list"],
    ["careless", "careless"],
    ["suspected-allied-team", "suspected liability prevents moving an allied team"],
    ["bad-cover-story", "bad cover story"],
    ["marginalized", "marginalized"],
  ];
  for (const [id, needle] of liabilityChecks) {
    if (lower.includes(needle)) hit(cov.liabilitiesTriggered, id);
  }
  const restrictionChecks: [RestrictionId, string][] = [
    ["oversight-required", "oversight required"],
    ["erratic", "erratic"],
    ["too-cautious", "too cautious"],
    ["passive", "passive"],
    ["evasive", "evasive"],
    ["arrogant", "arrogant"],
    ["hesitant", "hesitant"],
    ["unpredictable", "unpredictable"],
    ["soft", "soft"],
    ["callous", "callous"],
  ];
  for (const [id, needle] of restrictionChecks) {
    if (lower.includes(needle)) hit(cov.restrictions, id);
  }
}

export function mergeCoverageSnapshots(target: CoverageSnapshot, delta: CoverageSnapshot): void {
  const keys = Object.keys(target) as (keyof CoverageSnapshot)[];
  for (const k of keys) {
    const src = delta[k];
    const dst = target[k];
    for (const [id, count] of Object.entries(src)) {
      if (count > 0) dst[id] = (dst[id] ?? 0) + count;
    }
  }
}

export function loadGlobalLedger(path = GLOBAL_LEDGER_PATH): GlobalCoverageLedger {
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, "utf8")) as GlobalCoverageLedger;
      return {
        updatedAt: parsed.updatedAt ?? new Date().toISOString(),
        runs: Array.isArray(parsed.runs) ? parsed.runs : [],
        coverage: { ...createCoverageSnapshot(), ...parsed.coverage },
      };
    } catch {
      // fall through to fresh ledger
    }
  }
  return {
    updatedAt: new Date().toISOString(),
    runs: [],
    coverage: createCoverageSnapshot(),
  };
}

export function saveRunToGlobalLedger(
  runName: string,
  runCoverage: CoverageSnapshot,
  path = GLOBAL_LEDGER_PATH,
): GlobalCoverageLedger {
  const ledger = loadGlobalLedger(path);
  mergeCoverageSnapshots(ledger.coverage, runCoverage);
  if (!ledger.runs.includes(runName)) ledger.runs.push(runName);
  ledger.updatedAt = new Date().toISOString();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(ledger, null, 2));
  return ledger;
}

export type CoverageCategorySummary = {
  key: keyof CoverageSnapshot;
  unregistered: string[];
  name: string;
  covered: number;
  total: number;
  missing: string[];
};

export function summarizeCoverage(cov: CoverageSnapshot): {
  categories: CoverageCategorySummary[];
  coveredTotal: number;
  grandTotal: number;
  percent: number;
} {
  const spec: [string, readonly (string | number)[], keyof CoverageSnapshot][] = [
    ["Actions", ALL_ACTION_IDS, "actions"],
    ["Events", ALL_EVENT_IDS, "events"],
    ["Decisions", ALL_DECISION_IDS, "decisions"],
    ["Occupations (triggered)", ALL_OCCUPATION_IDS, "occupations"],
    ["Specializations (triggered)", ALL_SPECIALIZATION_IDS, "specializations"],
    ["Assets (used/triggered)", ALL_DISTINCT_ASSET_IDS, "assets"],
    ["Liabilities (gained)", ALL_LIABILITY_IDS, "liabilitiesGained"],
    ["Liabilities (triggered)", ALL_LIABILITY_IDS, "liabilitiesTriggered"],
    ["Restrictions (enforced/ignored/removed)", ALL_RESTRICTION_IDS, "restrictions"],
    ["Infiltration Sites", ALL_SITE_IDS, "sites"],
    ["Infiltration Rooms", ALL_ROOM_IDS, "rooms"],
    ["PEARL Doors", ALL_PEARL_DOORS, "pearlDoors"],
    ["Hatchway Tunnels", ALL_TUNNEL_IDS, "tunnels"],
    ["Core Systems & Tricky Interactions", ALL_SYSTEM_IDS, "systems"],
    ["Boxes", ALL_BOX_IDS, "boxes"],
    ["Rules", ALL_RULE_IDS, "rules"],
  ];

  const categories: CoverageCategorySummary[] = [];
  let coveredTotal = 0;
  let grandTotal = 0;

  for (const [name, universe, key] of spec) {
    const bucket = cov[key];
    const ids = new Set(universe.map(String));
    const unregistered = Object.keys(bucket).filter(id => !ids.has(id));
    const missing: string[] = [];
    let covered = 0;
    for (const item of universe) {
      const k = String(item);
      if ((bucket[k] ?? 0) > 0) covered += 1;
      else missing.push(k);
    }
    categories.push({ key, unregistered, name, covered, total: universe.length, missing });
    coveredTotal += covered;
    grandTotal += universe.length;
  }

  return {
    categories,
    coveredTotal,
    grandTotal,
    percent: grandTotal > 0 ? Math.round((coveredTotal / grandTotal) * 1000) / 10 : 100,
  };
}

export function formatCoverageReport(cov: CoverageSnapshot, title = "MECHANIC COVERAGE"): string {
  const s = summarizeCoverage(cov);
  const lines: string[] = [
    `=== ${title}: ${s.coveredTotal}/${s.grandTotal} (${s.percent}%) ===`,
  ];
  for (const cat of s.categories) {
    const pct = cat.total > 0 ? Math.round((cat.covered / cat.total) * 100) : 100;
    const missStr =
      cat.missing.length === 0
        ? "ALL COVERED"
        : `missing(${cat.missing.length}): ${cat.missing.slice(0, 12).join(", ")}${cat.missing.length > 12 ? ", ..." : ""}`;
    lines.push(`  ${cat.name.padEnd(40)} ${String(cat.covered).padStart(3)}/${String(cat.total).padEnd(3)} (${String(pct).padStart(3)}%) | ${missStr}`);
  }
  return lines.join("\n");
}
