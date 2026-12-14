import { entriesSince } from "@stefan.inc/boardgame-engine";
import { pack } from "./content/pack";
import { roomCoverRisks, surveillanceRisk, turnTokenGrants } from "./flow";
import { assetForAction } from "./view";
import type { Command } from "./engine";
import { briefcaseAward, cityOfCard, currentSpecialization, findAsset, symptomExposure, isCoverPip, keepsFlightCard, phaseOf, topDecision, unusedTrialCards, visibleIntelFile, visibleResult } from "./helpers";
import type {
  Affiliation,
  AssetId,
  BoxId,
  CardId,
  CityId,
  DoorId,
  EventId,
  InfiltrationSiteId,
  LiabilityId,
  OccupationId,
  PassportColor,
  PearlDoorNumber,
  RegionId,
  RestrictionId,
  RoomId,
  SeatId,
  TeamId,
} from "./ids";
import { PASSPORT_COLORS } from "./ids";
import { getsLateAttempt } from "./legacy";
import type { Evaluation, LogEntry, Phase, ReadingKind, World } from "./state";

/**
 * Ordered UI/animation cues derived from a single Effect Stack transition.
 * Consumed by UI, animation, story, and audio layers without reverse-engineering raw state diffs.
 */
export type AnimationCue =
  | { cue: "phase-change"; from: Phase; to: Phase }
  | { cue: "turn-changed"; turn: number; seat: SeatId }
  | { cue: "reading-modal"; readingId: number; kind: ReadingKind; ref: string; title: string }
  | { cue: "box-opened"; box: BoxId }
  | { cue: "box-destroyed"; box: BoxId }
  | { cue: "door-opened"; door: DoorId }
  | { cue: "pawn-move"; seat: SeatId; from: CityId; to: CityId; by: string }
  | { cue: "team-move"; team: TeamId; from: CityId | null; to: CityId; by: string }
  | { cue: "cards-revealed"; seat: SeatId; cards: CardId[] }
  | { cue: "card-drawn"; seat: SeatId; cards: CardId[] }
  | { cue: "threat-drawn"; city: CityId; card: string; effect: string }
  | { cue: "event-played"; seat: SeatId; event: EventId; detail: string }
  | { cue: "symptom-changed"; seat: SeatId; action: "gained" | "returned"; name: string }
  | { cue: "agents-changed"; city: CityId; from: number; to: number }
  | { cue: "cubes-changed"; city: CityId; from: number; to: number }
  | { cue: "safehouse-changed"; city: CityId; present: boolean }
  | { cue: "permanent-safehouse-changed"; city: CityId; present: boolean }
  | { cue: "surveillance-changed"; city: CityId; from: number; to: number }
  | { cue: "city-exposed"; city: CityId; intensity: number }
  | { cue: "city-quarantined"; city: CityId }
  | { cue: "city-contaminated"; city: CityId }
  | { cue: "control-center-changed"; city: CityId; present: boolean }
  | { cue: "control-center-bugged"; city: CityId }
  | { cue: "checkpoint-changed"; edge: [CityId, CityId]; present: boolean }
  | { cue: "pursuit-changed"; city: CityId; present: boolean }
  | { cue: "pursuit-spread"; detail: string }
  | { cue: "incident"; city: CityId; cities?: CityId[]; alreadyPlaced?: number; bottomCard: string; title: string; detail: string }
  | { cue: "outbreak"; city: CityId; chain: boolean }
  | { cue: "escalation"; step: string; detail: string }
  | { cue: "satellite"; region: RegionId; action: "launched" | "disabled" | "removed" | "destroyed" }
  | { cue: "cover-scratch"; passport?: PassportColor; alias?: Affiliation; seat: SeatId | null; result: string; source: string; progress?: { current: number; total: number } }
  | { cue: "alias-burned"; seat: SeatId; passport: PassportColor; alias: Affiliation }
  | { cue: "alias-created"; passport: PassportColor; alias: Affiliation; name: string }
  | { cue: "alias-changed"; seat: SeatId; from: Affiliation | null; to: Affiliation | null }
  | { cue: "temp-alias-picked"; seat: SeatId; occupation: OccupationId }
  | { cue: "chronic-infection-added"; passport: PassportColor; total: number }
  | { cue: "contact-used"; asset: AssetId }
  | { cue: "gear-used"; seat: SeatId; asset: AssetId }
  | { cue: "passport-signed"; passport: PassportColor; alias: Affiliation }
  | { cue: "cover-saved"; seat: SeatId }
  | { cue: "contact-killed"; passport: PassportColor; alias: Affiliation; asset: AssetId }
  | { cue: "asset-acquired"; passport: PassportColor; alias: Affiliation; asset: AssetId; city: CityId | null }
  | { cue: "liability-added"; passport: PassportColor; alias: Affiliation; liability: LiabilityId }
  | { cue: "restriction-changed"; restriction: RestrictionId; action: "added" | "removed" }
  | {
      cue: "card-destroyed"; ref: string; title: string;
      infection?: { city: CityId; intensity: number };
      blanks?: { count: number; intensity: number; trialMonth: number };
      objectives?: { cards: string[]; beforeReading?: number };
    }
  | { cue: "intel-filed"; id: string; title: string }
  | { cue: "personnel-filed"; id: string; title: string }
  | { cue: "security-token-revealed"; site: InfiltrationSiteId; tokenId: string }
  | { cue: "pearl-door-opened"; door: PearlDoorNumber }
  | { cue: "pearl-tunnel-unlocked"; edgeId: string }
  | { cue: "pearl-door41-placed" }
  | { cue: "target-revealed"; objectiveId: string; city: CityId }
  | { cue: "funding-changed"; from: number; to: number }
  | { cue: "action-tokens-changed"; seat: SeatId; from: number; to: number }
  | { cue: "threat-level-changed"; from: number; to: number }
  | { cue: "branch-chosen"; branch: "cia" | "sabik" }
  | { cue: "relapse-triggered" }
  | { cue: "infiltration-step"; seat: SeatId; site: InfiltrationSiteId; room: RoomId; detail: string }
  | { cue: "objective-resolved"; objective: string; status: "completed" | "failed"; detail: string }
  | { cue: "game-ended"; reason: string; evaluation: Evaluation | null };

type CardLoss = Extract<AnimationCue, { cue: "card-destroyed" }>;

function objectiveLosses(before: World, after: World): CardLoss[] {
  const goals = before.game?.objectives;
  if (!goals?.length || before.campaign.month === 0) return [];
  const result = after.campaign.results[before.campaign.results.length];
  function retire(cards: string[], beforeReading?: number): CardLoss {
    return {
      cue: "card-destroyed", ref: `objectives/${cards.join("+")}`,
      title: cards.length === 1 ? "1 objective" : `${cards.length} objectives`,
      objectives: { cards, beforeReading },
    };
  }
  if (after.game?.objectiveRetirement === "legacy") {
    const ending = after.campaign.readings.slice(before.campaign.readings.length)
      .find(r => r.ref === "legacy/12-07" || r.ref === "legacy/sealed-12-07");
    return ending ? [retire(goals.map(o => o.cardCode), ending.id)] : [];
  }
  if (result && !getsLateAttempt(result, result.evaluation)) return [retire(goals.map(o => o.cardCode))];
  const retry = after.campaign.replayObjectives;
  if (!retry) return [];
  const swaps = after.campaign.readings.slice(before.campaign.readings.length).flatMap(reading => {
    if (reading.kind !== "operations") return [];
    const code = reading.ref.replace("operations/", "ops-");
    const current = goals[retry.findIndex(o => o.cardCode === code)];
    return current && current.cardCode !== code ? [{ card: current.cardCode, id: reading.id }] : [];
  });
  // April's instructions retire both originals before drawing either successor.
  if (swaps.length === goals.length) return [retire(swaps.map(s => s.card), swaps[0]!.id)];
  return swaps.map(s => retire([s.card], s.id));
}

// The announced risk stays the same if a burn cuts the series short or a choice pauses it.
function coverProgress(before: World, entry: Extract<LogEntry, { t: "cover" }>, offset: number) {
  if (!before.game || entry.seat !== before.game.active) return;
  const risk = [surveillanceRisk(before), ...Object.values(roomCoverRisks)].find(([, source]) => source === entry.source);
  if (!risk || risk[0] < 2) return;
  const total = risk[0];
  const decision = topDecision(before);
  const frame = decision?.t === "cover-mitigation" ? decision : before.stack.findLast(f => f.t === "scratch-cover");
  const current = frame && (frame.t === "cover-mitigation" || frame.t === "scratch-cover") &&
    frame.seat === entry.seat && frame.source === entry.source ? total - frame.more : 1;
  return { current: current + offset, total };
}

/** Computes ordered UI animation cues for a transition from `before` to `after`. */
export function buildAnimationCues(before: World, after: World, command?: Command): AnimationCue[] {
  const cues: AnimationCue[] = [];
  const phaseBefore = phaseOf(before);
  const phaseAfter = phaseOf(after);
  if (command?.type === "SIGN_PASSPORT") {
    cues.push({ cue: "passport-signed", passport: command.color, alias: command.affiliation });
  }
  if (command?.type === "DECIDE" && command.answer.t === "cover-mitigation" && command.answer.choice !== "scratch") {
    const decision = topDecision(before);
    if (decision?.t === "cover-mitigation") cues.push({ cue: "cover-saved", seat: decision.seat });
  }

  if (phaseBefore !== phaseAfter) {
    cues.push({ cue: "phase-change", from: phaseBefore, to: phaseAfter });
  }

  for (const box of after.campaign.openedBoxes) {
    if (!before.campaign.openedBoxes.includes(box)) {
      cues.push({ cue: "box-opened", box });
    }
  }
  if (!before.campaign.destroyedBox0005 && after.campaign.destroyedBox0005) {
    cues.push({ cue: "box-destroyed", box: "0005" });
  }
  for (const door of after.campaign.openedDoors) {
    if (!before.campaign.openedDoors.includes(door)) {
      cues.push({ cue: "door-opened", door });
    }
  }
  if (before.campaign.branch !== after.campaign.branch) {
    cues.push({ cue: "branch-chosen", branch: after.campaign.branch });
  }
  if (before.campaign.funding !== after.campaign.funding) {
    cues.push({ cue: "funding-changed", from: before.campaign.funding, to: after.campaign.funding });
  }

  // Emit reading modals cleanly in BOTH lobby (`game === null`) and in-game transitions
  const prevMaxReading = before.campaign.readings.at(-1)?.id ?? 0;
  const losses = objectiveLosses(before, after);
  cues.push(...losses.filter(cue => !cue.objectives?.beforeReading));
  for (const r of after.campaign.readings) {
    if (r.id > prevMaxReading) {
      cues.push(...losses.filter(cue => cue.objectives?.beforeReading === r.id));
      cues.push({
        cue: "reading-modal",
        readingId: r.id,
        kind: r.kind,
        ref: r.ref,
        title: r.title,
      });
    }
  }

  const previousIntel = visibleIntelFile(before.campaign);
  for (const item of visibleIntelFile(after.campaign)) {
    if (!previousIntel.some((x) => x.id === item.id)) {
      cues.push({ cue: "intel-filed", id: item.id, title: item.title });
    }
  }
  for (const item of after.campaign.personnelFile) {
    if (!before.campaign.personnelFile.some((x) => x.id === item.id)) {
      cues.push({ cue: "personnel-filed", id: item.id, title: item.title });
    }
  }
  for (const r of after.campaign.restrictions) {
    if (!before.campaign.restrictions.includes(r)) {
      cues.push({ cue: "restriction-changed", restriction: r, action: "added" });
    }
  }
  for (const r of before.campaign.restrictions) {
    if (!after.campaign.restrictions.includes(r)) {
      cues.push({ cue: "restriction-changed", restriction: r, action: "removed" });
    }
  }
  const trial = before.game?.objectives.find(o => o.kind === "disrupt-trial" && o.trialCardIds.length);
  const resolved = trial && after.game?.objectives.find(o => o.id === trial.id && o.status !== "active" && !o.trialCardIds.length);
  if (trial && resolved && !(trial.trialRequireAll && resolved.status === "completed")) {
    const written = after.campaign.infectionCards.length - before.campaign.infectionCards.length;
    const count = unusedTrialCards(trial, written);
    if (count > 0) {
      const trialMonth = Number.parseInt(trial.cardCode, 10);
      // Older Lab 9 recordings ran June's trial during November and omitted its intensity.
      const intensity = trial.trialIntensity ?? (trialMonth === 6 ? 1 : 0);
      cues.push({
        cue: "card-destroyed", ref: "infection/blanks",
        title: `${count} unused Infection card${count === 1 ? "" : "s"}`,
        blanks: { count, intensity, trialMonth },
      });
    }
  }
  if (after.campaign.readings.some(r => r.id > prevMaxReading && r.ref === "legacy/05-06")) {
    cues.push({ cue: "card-destroyed", ref: "legacy/05-06", title: "Following Up" });
  }
  if (!after.campaign.relapseInDeck && after.campaign.readings.some(r => r.id > prevMaxReading && r.ref === "legacy/09-10")) {
    cues.push({ cue: "card-destroyed", ref: "legacy/09-11", title: "Relapse" });
  }
  if (before.game && !after.game && briefcaseAward(before.campaign, before.game)) {
    cues.push({ cue: "card-destroyed", ref: "door/19", title: "Cash and opals" });
  }
  for (const opsNum of after.campaign.destroyedOpsCards) {
    if (!before.campaign.destroyedOpsCards.includes(opsNum)) {
      cues.push({
        cue: "card-destroyed",
        ref: `operations/${opsNum}`,
        title: `Operations Card ${opsNum}`,
      });
    }
  }
  if (
    before.campaign.discretionaryBudgetBoxesLeft !== null &&
    after.campaign.discretionaryBudgetBoxesLeft === null
  ) {
    cues.push({ cue: "card-destroyed", ref: "legacy/03-07", title: "Discretionary Budget" });
  }
  if (
    before.campaign.helpFromSabikBoxesLeft !== null &&
    after.campaign.helpFromSabikBoxesLeft === null
  ) {
    cues.push({ cue: "card-destroyed", ref: "operations/81", title: "Help from Sabik" });
  }

  for (const doorNum of after.campaign.pearlOpenedDoors) {
    if (!before.campaign.pearlOpenedDoors.includes(doorNum)) {
      cues.push({ cue: "pearl-door-opened", door: doorNum });
    }
  }
  for (const edgeId of after.campaign.pearlTunnels) {
    if (!before.campaign.pearlTunnels.includes(edgeId)) {
      cues.push({ cue: "pearl-tunnel-unlocked", edgeId });
    }
  }
  if (!before.campaign.pearlDoor41Placed && after.campaign.pearlDoor41Placed) {
    cues.push({ cue: "pearl-door41-placed" });
  }

  for (const color of PASSPORT_COLORS) {
    const prevP = before.campaign.passports[color];
    const nextP = after.campaign.passports[color];
    if (nextP.chronicInfections > prevP.chronicInfections) {
      cues.push({
        cue: "chronic-infection-added",
        passport: color,
        total: nextP.chronicInfections,
      });
    }
    for (const aff of pack.affiliations) {
      const prevA = prevP.aliases[aff];
      const nextA = nextP.aliases[aff];
      if (!prevA.created && nextA.created) {
        cues.push({ cue: "alias-created", passport: color, alias: aff, name: nextA.name });
      }
      for (let i = prevA.assets.length; i < nextA.assets.length; i++) {
        const asset = nextA.assets[i]!;
        cues.push({
          cue: "asset-acquired",
          passport: color,
          alias: aff,
          asset: asset.id,
          city: asset.city,
        });
      }
      for (let i = 0; i < Math.min(prevA.assets.length, nextA.assets.length); i++) {
        if (!prevA.assets[i]!.dead && nextA.assets[i]!.dead) {
          cues.push({
            cue: "contact-killed",
            passport: color,
            alias: aff,
            asset: nextA.assets[i]!.id,
          });
        }
      }
      for (let i = prevA.liabilities.length; i < nextA.liabilities.length; i++) {
        cues.push({
          cue: "liability-added",
          passport: color,
          alias: aff,
          liability: nextA.liabilities[i]!.id,
        });
      }
    }
  }

  // The Prologue closes the game and its log in the same command that grades it.
  const report = after.campaign.results[before.campaign.results.length];
  if (report?.month === 0 && before.game && !after.game) {
    for (const objective of before.game.objectives) {
      if (objective.status === "active") cues.push({
        cue: "objective-resolved", objective: objective.id, status: "failed", detail: objective.title,
      });
    }
    cues.push({ cue: "game-ended", reason: visibleResult(report).reason, evaluation: report.evaluation });
  }

  const prevSeq = before.game?.log.at(-1)?.seq ?? -1;
  const newLogs: LogEntry[] = after.game ? entriesSince(after.game.log, prevSeq) : [];

  const processed = new Map<string, number>();
  for (const entry of newLogs) {
    switch (entry.t) {
      case "action": {
        const game = before.game;
        if (!game || command?.type !== "ACTION" || command.action.a !== entry.action) break;
        const { action } = command;
        const asset = assetForAction(action.a);
        if (asset?.category === "contact") cues.push({ cue: "contact-used", asset: asset.id });
        const { seat } = entry;
        if (asset?.category === "gear") cues.push({ cue: "gear-used", seat, asset: asset.id });
        const player = game.players[seat];
        const next = after.game!.players[seat];
        if (action.a === "neutralize-agent" && currentSpecialization(before, seat) !== "deep-cover" &&
          game.locations[player.location].agents - after.game!.locations[player.location].agents === 2 && findAsset(before, seat, "gunbrella")) {
          cues.push({ cue: "gear-used", seat, asset: "gunbrella" });
        }
        if (!player.usedThisTurn.includes("infrared-goggles") && next.usedThisTurn.includes("infrared-goggles") && next.actionTokens > player.actionTokens) {
          cues.push({ cue: "gear-used", seat, asset: "infrared-goggles" });
        }
        let shown: CardId[] = [];
        if (action.a === "commercial-flight") {
          const city = cityOfCard(game, action.card);
          if (city && keepsFlightCard(game, city)) shown = [action.card];
        } else if (action.a === "identify-target-city") {
          // Evasive still discards the extra card when the Electrician shows the regional set.
          const retained = after.game!.players[seat].hand;
          shown = action.cards.filter(id => retained.includes(id));
        } else if (action.a === "infiltrate") {
          shown = action.revealCards;
        }
        const cards = shown.filter(id => game.players[seat].hand.includes(id) && cityOfCard(game, id));
        if (cards.length) cues.unshift({ cue: "cards-revealed", seat, cards });
        break;
      }
      case "turn": {
        cues.push({ cue: "turn-changed", turn: entry.turn, seat: entry.seat });
        const gained = after.game!.players[entry.seat].actionTokens - (before.game?.players[entry.seat]?.actionTokens ?? 0);
        if (gained > 0 && turnTokenGrants(after, entry.seat, gained).robert) {
          cues.push({ cue: "contact-used", asset: "dr-robert" });
        }
        break;
      }
      case "move":
        if (entry.by !== "burned" && entry.from !== entry.to && findAsset(before, entry.seat, "army-doctor")?.city === entry.to &&
          (symptomExposure(before, entry.to) || before.game?.players[entry.seat].hand.some(id => before.game!.playerCards[id]?.kind === "symptom"))) {
          cues.push({ cue: "contact-used", asset: "army-doctor" });
        }
        cues.push({
          cue: "pawn-move",
          seat: entry.seat,
          from: entry.from,
          to: entry.to,
          by: entry.by,
        });
        break;
      case "team-move":
        cues.push({
          cue: "team-move",
          team: entry.team,
          from: entry.from,
          to: entry.to,
          by: entry.by,
        });
        break;
      case "draw":
        cues.push({ cue: "card-drawn", seat: entry.seat, cards: entry.cards });
        break;
      case "threat":
        cues.push({
          cue: "threat-drawn",
          city: entry.city,
          card: entry.card,
          effect: entry.effect,
        });
        break;
      case "event":
        cues.push({
          cue: "event-played",
          seat: entry.seat,
          event: entry.event,
          detail: entry.detail,
        });
        break;
      case "symptom":
        cues.push({
          cue: "symptom-changed",
          seat: entry.seat,
          action: entry.action,
          name: entry.name,
        });
        break;
      case "incident":
        cues.push({
          cue: "incident",
          city: entry.city,
          ...(entry.cities && { cities: entry.cities }),
          ...(entry.alreadyPlaced && { alreadyPlaced: entry.alreadyPlaced }),
          bottomCard: entry.bottomCard,
          title: entry.title,
          detail: entry.detail,
        });
        break;
      case "outbreak":
        cues.push({ cue: "outbreak", city: entry.city, chain: entry.chain });
        break;
      case "escalation":
        cues.push({ cue: "escalation", step: entry.step, detail: entry.detail });
        break;
      case "satellite":
        cues.push({ cue: "satellite", region: entry.region, action: entry.action });
        break;
      case "cover":
      case "reserve-cover": {
        const prior = processed.get(entry.source) ?? 0;
        const progress = entry.t === "cover" ? coverProgress(before, entry, prior) : undefined;
        if (progress) processed.set(entry.source, prior + 1);
        if (!isCoverPip(entry.result)) break;
        cues.push({
          cue: "cover-scratch",
          passport: entry.passport,
          alias: entry.alias,
          seat: entry.t === "cover" ? entry.seat : entry.holder ?? null,
          result: entry.result,
          source: entry.source,
          ...(progress && { progress }),
        });
        break;
      }
      case "burned":
        cues.push({
          cue: "alias-burned",
          seat: entry.seat,
          passport: entry.passport,
          alias: entry.alias,
        });
        break;
      case "infiltration":
        cues.push({
          cue: "infiltration-step",
          seat: entry.seat,
          site: entry.site,
          room: entry.room,
          detail: entry.detail,
        });
        break;
      case "pursuit": {
        const step = topDecision(before);
        if (step?.t === "escalation" && step.step === "pursuit") {
          cues.push({ cue: "pursuit-spread", detail: entry.detail });
        }
        break;
      }
      case "objective":
        cues.push({
          cue: "objective-resolved",
          objective: entry.objective,
          status: entry.status,
          detail: entry.detail,
        });
        break;
      case "note":
        if (entry.text.startsWith("RELAPSE triggered")) {
          cues.push({ cue: "relapse-triggered" });
        }
        break;
      case "end":
        cues.push({ cue: "game-ended", reason: visibleResult(entry).reason, evaluation: entry.evaluation });
        break;
      default:
        break;
    }
  }

  for (const city of Object.keys(after.campaign.cities) as CityId[]) {
    const prevC = before.campaign.cities[city];
    const nextC = after.campaign.cities[city];
    if (prevC.surveillance !== nextC.surveillance) {
      cues.push({
        cue: "surveillance-changed",
        city,
        from: prevC.surveillance,
        to: nextC.surveillance,
      });
    }
    if (prevC.permanentSafehouse !== nextC.permanentSafehouse) {
      cues.push({
        cue: "permanent-safehouse-changed",
        city,
        present: nextC.permanentSafehouse,
      });
    }
    if (prevC.exposedIntensity !== nextC.exposedIntensity) {
      if (nextC.exposedIntensity !== null) {
        cues.push({ cue: "city-exposed", city, intensity: nextC.exposedIntensity });
      } else {
        const card = before.campaign.infectionCards.find(c => c.city === city);
        if (card && !after.campaign.infectionCards.some(c => c.id === card.id)) {
          cues.push({
            cue: "card-destroyed", ref: `infection/${city}`, title: `${pack.cityById[city].name} Infection card`,
            infection: { city, intensity: card.startingIntensity },
          });
        }
        cues.push({ cue: "city-quarantined", city });
      }
    }
    if (!prevC.contaminated && nextC.contaminated) {
      cues.push({ cue: "city-contaminated", city });
    }
    if (prevC.controlCenter !== nextC.controlCenter) {
      cues.push({ cue: "control-center-changed", city, present: nextC.controlCenter });
    }
    if (!prevC.bugged && nextC.bugged) {
      cues.push({ cue: "control-center-bugged", city });
    }
  }

  if (before.game && after.game) {
    if (before.game.threatLevelIndex !== after.game.threatLevelIndex) {
      cues.push({
        cue: "threat-level-changed",
        from: pack.threatTrack[before.game.threatLevelIndex]!,
        to: pack.threatTrack[after.game.threatLevelIndex]!,
      });
    }

    for (const seat of after.game.seats) {
      const prevPl = before.game.players[seat];
      const nextPl = after.game.players[seat];
      if (!prevPl || !nextPl) continue;
      if (prevPl.activeAlias !== nextPl.activeAlias) {
        cues.push({
          cue: "alias-changed",
          seat,
          from: prevPl.activeAlias,
          to: nextPl.activeAlias,
        });
      }
      if (prevPl.tempAlias !== nextPl.tempAlias && nextPl.tempAlias !== null) {
        cues.push({ cue: "temp-alias-picked", seat, occupation: nextPl.tempAlias });
      }
      if (prevPl.actionTokens !== nextPl.actionTokens) {
        cues.push({
          cue: "action-tokens-changed",
          seat,
          from: prevPl.actionTokens,
          to: nextPl.actionTokens,
        });
      }
    }

    for (const obj of after.game.objectives) {
      const prevObj = before.game.objectives.find((o) => o.id === obj.id);
      if (prevObj && !prevObj.targetRevealed && obj.targetRevealed) {
        const revealedCity =
          obj.revealedTargetCity ?? (obj.hiddenCardId ? cityOfCard(after.game, obj.hiddenCardId) : null);
        if (revealedCity) {
          cues.push({ cue: "target-revealed", objectiveId: obj.id, city: revealedCity });
        }
      }
    }

    for (const [siteId, site] of Object.entries(after.game.infiltrationSites)) {
      const prevSite = before.game.infiltrationSites[siteId as InfiltrationSiteId];
      if (!prevSite || !site) continue;
      for (const tok of site.tokens) {
        const prevTok = prevSite.tokens.find((t) => t.id === tok.id);
        if (prevTok && !prevTok.revealed && tok.revealed) {
          cues.push({
            cue: "security-token-revealed",
            site: siteId as InfiltrationSiteId,
            tokenId: tok.id,
          });
        }
      }
    }

    for (const city of Object.keys(after.game.locations) as CityId[]) {
      const prev = before.game.locations[city];
      const next = after.game.locations[city];
      if (prev.agents !== next.agents) {
        cues.push({ cue: "agents-changed", city, from: prev.agents, to: next.agents });
      }
      if (prev.diseaseCubes !== next.diseaseCubes) {
        cues.push({ cue: "cubes-changed", city, from: prev.diseaseCubes, to: next.diseaseCubes });
      }
      if (prev.safehouse !== next.safehouse) {
        cues.push({ cue: "safehouse-changed", city, present: next.safehouse });
      }
      if (prev.pursuit !== next.pursuit) {
        cues.push({ cue: "pursuit-changed", city, present: next.pursuit });
      }
    }

    const edgeKey = ([a, b]: [CityId, CityId]) => `${a}|${b}`;
    const prevCk = new Set(before.game.checkpoints.map(edgeKey));
    const nextCk = new Set(after.game.checkpoints.map(edgeKey));
    for (const edge of after.game.checkpoints) {
      if (!prevCk.has(edgeKey(edge))) {
        cues.push({ cue: "checkpoint-changed", edge, present: true });
      }
    }
    for (const edge of before.game.checkpoints) {
      if (!nextCk.has(edgeKey(edge))) {
        cues.push({ cue: "checkpoint-changed", edge, present: false });
      }
    }
  }

  return cues;
}
