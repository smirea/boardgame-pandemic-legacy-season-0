import {
  AFFILIATIONS,
  PASSPORT_COLORS,
  activeAliasOf,
  activeContactsList,
  addIntelCard,
  applyDecide,
  assessmentScore,
  buildAnimationCues,
  clearGameEndArea,
  clearRestrictions,
  readingFundingDelta,
  computeFinalScoreBreakdown,
  dealTrialCities,
  debriefReturns,
  discardFromHand,
  discardTrialCards,
  discardableHandCards,
  drawTwoPlayerCards,
  entriesSince,
  exposeCity,
  failureDebrief,
  finishLoadingDockVisit,
  moveUnknownTargetCard,
  takeTrialCity,
  retireInfectionCard,
  isCoverPip,
  issueBox,
  issueDoor,
  issueLegacySupply,
  issueReadingFunding,
  issueRelapse,
  issueRestriction,
  log,
  objectiveCities,
  pack,
  phaseOf,
  placeEscalationPursuit,
  popFrame,
  printedObjective,
  readingForPlayers,
  replaceLegacyDeck,
  returnBurnedPassport,
  returnDebriefPieces,
  revealIncident,
  seatGame,
  stackForPhase,
  type IncidentDisclosure,
  toSave,
  topDecision,
  topFrame,
  type Affiliation,
  type AnimationCue,
  type Answer,
  type AssessmentScore,
  type BoxId,
  type CityId,
  type DoorId,
  type EventId,
  type FinalScoreBreakdown,
  type GameResult,
  type GameRecording,
  type PassportColor,
  type ReadingEntry,
  type Save,
  type SeatId,
  type World,
} from "@repo/game";
import type { Assignment } from "./attendance.ts";
import { handlingSteps, objectiveLoss, restrictionLoss, type HandlingStep } from "#lib/packages/handling.ts";
import type { PackageTask } from "#lib/game/surfaces.ts";
import { sheetCount } from "#lib/story/boxPlan.ts";
import { isEventGrant, needsReading } from "#lib/story/digital.ts";
import { getReadingDisposition } from "#lib/story/dispositions.ts";
import { getStoryBeat } from "#lib/story/storyManifest.generated.ts";

export type Tally = {
  result: GameResult;
  surveillance: CityId[];
  contamination: CityId[];
  returned: number;
  retained: number;
};

export type Moment =
  | { kind: "reading"; reading: ReadingEntry; line: number; sheet?: number; assessment?: AssessmentScore }
  | { kind: "trials" }
  | { kind: "handling"; task: PackageTask; step: HandlingStep }
  | { kind: "scratch" | "mark"; color: PassportColor; affiliation: Affiliation; index: number; cause?: string; progress?: { current: number; total: number } }
  | { kind: "tally"; report: Tally }
  | { kind: "annual"; score: FinalScoreBreakdown }
  | { kind: "ready"; destination: "setup" | "upkeep"; events?: EventId[] };

// Saves identify a position in the complete packet, including the former draw prompts.
type Step = Moment | { kind: "draw"; source: "legacy" | "operations" };

export type Presentation = {
  version: 5 | 6 | 7 | 8 | 9 | 10;
  packet: { steps: Step[]; signals: AnimationCue[][]; positions: number[] };
  before: World;
  filed?: World;
  incidents?: IncidentDisclosure[][];
  objectiveDraws?: Partial<Record<number, CityId[]>>;
  trialDiscard?: { index: number; id: string; status: "completed" | "failed" };
  targetTransfers?: Partial<Record<number, { id: string; seat: SeatId | null }>>;
  assessments?: World["campaign"]["personnelFile"];
  moments: Moment[];
  index: number;
  readings: ReadingEntry[];
  cues: AnimationCue[][];
};

export type ReadingPosition = { index: number; version?: 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 };
export type CampaignSave = Save & {
  assignments?: readonly Assignment[];
  record?: GameRecording;
  pendingReplays?: GameRecording[];
  presentation?: ReadingPosition & { before: Save };
};

function handling(task: PackageTask): Moment[] {
  return handlingSteps(task).map(step => ({ kind: "handling", task, step }));
}

function packetSteps(reading: ReadingEntry, door41Placed = false): Step[] {
  const disposition = getReadingDisposition(reading.ref);
  if (disposition === "decoy") return [];
  const moments: Step[] = [];
  if (reading.kind === "legacy" || reading.kind === "operations") {
    moments.push({ kind: "draw", source: reading.kind });
  }
  if (reading.kind === "box") {
    const id = reading.ref.slice("box/".length) as BoxId;
    moments.push(...handling({ kind: "box", id }));
  }
  if (reading.kind === "door") {
    const id = reading.ref.slice("door/".length) as DoorId;
    moments.push(...handling({ kind: "door", id }));
  }
  const lines = disposition === "story" ? getStoryBeat(reading.ref).dialogue.length : 0;
  for (let line = 0; line < Math.max(1, lines); line++) {
    moments.push({ kind: "reading", reading: readingForPlayers(reading, line, door41Placed), line });
  }
  if (reading.ref === "box/0005") {
    moments.push(...handling({ kind: "destroy", item: "legacy-deck", label: "The unread Legacy deck" }));
  }
  return moments;
}

function visible(step: Step): step is Moment {
  return step.kind !== "draw" && (step.kind !== "reading" || needsReading(step.reading, !!step.assessment));
}

export function readingMoments(reading: ReadingEntry, door41Placed = false) {
  return packetSteps(reading, door41Placed).filter(visible);
}

// The accepted decision is public immediately. Later steps in the same engine command
// (scoring, discovery, setup) stay behind their own readings.
function filedDecision(before: World, after: World, cues: readonly AnimationCue[], signal: (cue: AnimationCue) => void): World | undefined {
  const decision = topDecision(before);
  const current = before.campaign;
  const next = after.campaign;
  if (current.helpFromSabikBoxesLeft === 1 && next.helpFromSabikBoxesLeft === null) {
    const filed = structuredClone(before);
    filed.campaign.helpFromSabikBoxesLeft = 0;
    if (filed.game && after.game) filed.game.ignoredRestrictionsThisTurn = [...after.game.ignoredRestrictionsThisTurn];
    return filed;
  }
  function answered() {
    const filed = structuredClone(before);
    popFrame(filed.stack);
    return filed;
  }
  const resolved = decision?.t !== topDecision(after)?.t;
  if (resolved && decision?.t === "room-choice") {
    const filed = answered();
    if (decision.room !== "pearl-loading-dock" || !filed.game || !after.game) return filed;
    const hand = after.game.players[decision.seat].hand;
    const trial = filed.game.objectives.find(o => o.kind === "disrupt-trial" && o.status === "active");
    const card = trial?.trialCardIds.find(id => hand.includes(id));
    if (!card) return filed;
    const city = filed.game.playerCards[card];
    if (city?.kind !== "city") throw new Error("Invalid Loading Dock card");
    takeTrialCity(filed.game, decision.seat, city.city);
    return filed;
  }
  if (resolved && decision?.t === "sabik-offer") {
    const filed = answered();
    if (filed.game && after.game) {
      const entry = entriesSince(after.game.log, filed.game.nextSeq - 1)[0];
      if (entry?.t === "note" && entry.seq === filed.game.nextSeq) log(filed.game, entry);
    }
    return filed;
  }
  if (resolved && decision?.t === "december-choice") return answered();
  if (decision?.t === "choose-liability" || decision?.t === "discard-card" || decision?.t === "cover-mitigation") {
    if (!before.game || !after.game) return;
    const filed = structuredClone(before);
    const player = before.game.players[decision.seat];
    const card = after.game.playerDiscard[before.game.playerDiscard.length];
    if (decision.t === "choose-liability") {
      const sticker = cues.find(cue => cue.cue === "liability-added");
      if (sticker?.cue !== "liability-added") return;
      applyDecide(filed, { t: decision.t, liability: sticker.liability });
      signal(sticker);
    } else if (decision.t === "discard-card") {
      if (!card || !player.hand.includes(card)) return;
      applyDecide(filed, { t: decision.t, card });
    } else {
      const alias = activeAliasOf(before, decision.seat);
      const target = player.passport && player.activeAlias && next.passports[player.passport].aliases[player.activeAlias];
      const protectedLoss = entriesSince(after.game.log, before.game.log.at(-1)?.seq ?? -1)
        .find(entry => entry.t === "cover" && entry.seat === decision.seat);
      if (protectedLoss?.t === "cover" && !isCoverPip(protectedLoss.result)) {
        if (target && alias?.assets.some((asset, index) => asset.id === "suitcase-full-of-money" &&
          (target.assets[index]?.boxesChecked ?? 0) > asset.boxesChecked)) {
          applyDecide(filed, { t: decision.t, choice: "suitcase" });
        } else if (card && player.hand.includes(card)) {
          applyDecide(filed, { t: decision.t, choice: "collective-manager", card });
        } else return;
      } else {
        popFrame(filed.stack);
        return filed;
      }
    }
    const release = topFrame(filed);
    if (release?.t === "return-burned-passport") {
      popFrame(filed.stack);
      returnBurnedPassport(filed, release.seat, release.passport, release.alias);
      for (const cue of cues) if (cue.cue === "pawn-move" && cue.by === "burned" && cue.seat === release.seat) signal(cue);
    }
    return filed;
  }
  if (decision?.t === "kill-contact") {
    const killed = activeContactsList(current).find(({ passport, affiliation, assetIndex }) =>
      next.passports[passport].aliases[affiliation].assets[assetIndex]?.dead);
    if (!killed) return;
    const { passport, affiliation, assetIndex } = killed;
    const filed = structuredClone(before);
    applyDecide(filed, { t: decision.t, passport, affiliation, assetIndex });
    for (const cue of cues) if (cue.cue === "contact-killed") signal(cue);
    return filed;
  }
  function answerChoice(answer: Answer, ...effects: AnimationCue[]) {
    const filed = structuredClone(before);
    applyDecide(filed, answer);
    for (const cue of effects) signal(cue);
    return filed;
  }
  if (decision?.t === "free-infrared-goggles" && resolved) {
    const award = cues.find(c => c.cue === "asset-acquired" && c.asset === "infrared-goggles");
    return award?.cue === "asset-acquired"
      ? answerChoice({ t: decision.t, passport: award.passport, affiliation: award.alias }, award)
      : answerChoice({ t: decision.t, skip: true });
  }
  if (decision?.t === "remove-safehouse") {
    const removed = cues.find(c => c.cue === "safehouse-changed" && !c.present);
    if (removed?.cue === "safehouse-changed") return answerChoice({ t: decision.t, city: removed.city }, removed);
  }
  if (decision?.t === "choose-return-symptom" && before.game) {
    const returned = cues.find(c => c.cue === "symptom-changed" && c.action === "returned");
    if (returned?.cue !== "symptom-changed") return resolved ? answerChoice({ t: decision.t, skip: true }) : undefined;
    const { seat, name } = returned;
    const game = before.game;
    const card = game.players[seat].hand.find(id => {
      const held = game.playerCards[id];
      return held?.kind === "symptom" && held.name === name;
    });
    if (!card) throw new Error(`Returned Symptom ${name} missing from ${seat}`);
    return answerChoice({ t: decision.t, seat, card }, returned);
  }
  if (decision?.t === "distribute-action-tokens") {
    const token = cues.find(c => c.cue === "action-tokens-changed" && c.to > c.from);
    if (token?.cue === "action-tokens-changed") return answerChoice({ t: decision.t, seat: token.seat }, token);
  }
  if (decision?.t === "remove-agents-board") {
    const agent = cues.find(c => c.cue === "agents-changed" && c.from > c.to);
    if (agent?.cue === "agents-changed") return answerChoice({ t: decision.t, city: agent.city }, agent);
    if (resolved) return answerChoice({ t: decision.t, skip: true });
  }
  if (decision?.t === "reveal-pearl-tokens") {
    const flip = cues.find(c => c.cue === "security-token-revealed" && c.site === "pearl");
    if (flip?.cue === "security-token-revealed") return answerChoice({ t: decision.t, tokenId: flip.tokenId }, flip);
    if (resolved) return answerChoice({ t: decision.t, tokenId: null });
  }
  if (decision?.t === "place-free-checkpoint") {
    const placed = cues.find(c => c.cue === "checkpoint-changed" && c.present);
    if (placed?.cue !== "checkpoint-changed") return resolved ? answerChoice({ t: decision.t, skip: true }) : undefined;
    const removed = cues.find(c => c.cue === "checkpoint-changed" && !c.present);
    const [a, b] = placed.edge;
    const relocateFrom = removed?.cue === "checkpoint-changed" ? removed.edge : undefined;
    if (removed) signal(removed);
    return answerChoice({ t: decision.t, a, b, relocateFrom }, placed);
  }
  if (decision?.t === "place-counter-surveillance") {
    const mark = cues.find(cue => cue.cue === "surveillance-changed" && cue.to < cue.from);
    if (mark?.cue !== "surveillance-changed") return;
    signal(mark);
    const filed = structuredClone(before);
    applyDecide(filed, { t: decision.t, city: mark.city });
    return filed;
  }
  if (resolved && decision?.t === "door14-briefcase") {
    return next.door14State === "ignored" ? answerChoice({ t: decision.t, choice: "ignore" }) : answered();
  }
  if (decision?.t === "create-aliases" && PASSPORT_COLORS.every(color => next.passports[color].aliases[decision.affiliation].created)) {
    const filed = answered();
    for (const color of PASSPORT_COLORS) {
      const { name, occupation } = next.passports[color].aliases[decision.affiliation];
      Object.assign(filed.campaign.passports[color].aliases[decision.affiliation], { created: true, name, occupation });
    }
    return filed;
  }
  if (decision?.t === "psych-questions") {
    const sheet = next.personnelFile.slice(current.personnelFile.length).find(item => item.id === decision.cardId);
    if (!sheet) return;
    for (const cue of cues) if (cue.cue === "personnel-filed" && cue.id === sheet.id) signal(cue);
    const filed = answered();
    filed.campaign.personnelFile.push(sheet);
    for (const { number } of decision.questions) filed.campaign.psychAnswers[number] = next.psychAnswers[number]!;
    return filed;
  }
  if (decision?.t !== "transmission-report" && decision?.t !== "deployment-report" && decision?.t !== "file-report") return;
  const sheet = next.intelFile.slice(current.intelFile.length).find(item => decision.t === "file-report"
    ? decision.options.some(number => item.id === "operations/" + number)
    : item.id === decision.cardId);
  if (!sheet) return;
  for (const cue of cues) if (cue.cue === "intel-filed" && cue.id === sheet.id) signal(cue);
  const filed = answered();
  filed.campaign.intelFile.push(sheet);
  if (decision.t === "transmission-report") filed.campaign.transmissionMethod = next.transmissionMethod;
  if (decision.t === "deployment-report") filed.campaign.deploymentReport = next.deploymentReport;
  return filed;
}

function loadingDockSticker(entry: ReadingEntry, readings: readonly ReadingEntry[]) {
  return entry.ref === "door/43" || (entry.ref === "debrief/105" && !readings.some(r => r.ref === "door/43"));
}

function preparePacket(
  before: World,
  after: World,
  cues: readonly AnimationCue[] = buildAnimationCues(before, after),
  resume?: ReadingPosition,
): Presentation | null {
  const lastRead = before.campaign.readings.at(-1)?.id ?? 0;
  const entries = after.campaign.readings.filter((item) => item.id > lastRead);
  // Before v7 a resume can have a different tear order. The original December briefing only gains a page.
  const oldOrder = resume && (resume.version ?? 1) < 7 && !entries.some(entry => entry.ref === "legacy/12-02");
  const version = oldOrder ? (resume.version === 6 ? 6 : 5)
    : !resume || resume.version === 10 ? 10 : resume.version === 9 ? 9 : 8;
  const objectiveDraws: Partial<Record<number, CityId[]>> = {};
  const moments: Step[] = [];
  const queue = new Set(cues.filter(cue => cue.cue !== "card-destroyed" ||
    (version >= 7 || !cue.objectives) && (version >= 9 || !cue.infection && cue.ref !== "legacy/05-06")));
  const scheduled: AnimationCue[][] = [];
  const targetTransfers: NonNullable<Presentation["targetTransfers"]> = {};
  function signal(cue: AnimationCue) {
    if (queue.delete(cue)) (scheduled[moments.length] ??= []).push(cue);
  }

  for (const cue of queue) if (cue.cue === "cards-revealed") signal(cue);
  const spread = entries.length > 0 && cues.find(cue => cue.cue === "pursuit-spread");
  let filed: World | undefined;
  if (topFrame(before)?.t === "wait-draw-cards" && cues.some(c => c.cue === "card-drawn") &&
      cues.some(c => c.cue === "cover-scratch")) {
    filed = structuredClone(before);
    popFrame(filed.stack);
    drawTwoPlayerCards(filed);
    for (const cue of queue) if (cue.cue === "card-drawn") signal(cue);
  } else if (spread && after.game) {
    filed = structuredClone(before);
    popFrame(filed.stack);
    const result = placeEscalationPursuit(filed);
    if (!result) throw new Error("Pursuit spread without an active objective");
    signal(spread);
    // A token placed and returned in the same command has no net board cue.
    for (const city of result.placed) {
      if (after.game.locations[city].pursuit) continue;
      queue.add({ cue: "pursuit-changed", city, present: true });
      queue.add({ cue: "pursuit-changed", city, present: false });
    }
    for (const cue of queue) if (cue.cue === "pursuit-changed" && cue.present) signal(cue);
  } else {
    filed = filedDecision(before, after, cues, signal);
  }
  const marks = new Map<string, { color: PassportColor; affiliation: Affiliation; next: number; end: number }>();
  for (const color of PASSPORT_COLORS) {
    for (const affiliation of AFFILIATIONS) {
      const next = before.campaign.passports[color].aliases[affiliation].coverScratched;
      const end = after.campaign.passports[color].aliases[affiliation].coverScratched;
      if (end > next) marks.set(`${color}/${affiliation}`, { color, affiliation, next, end });
    }
  }
  function scratch(key: string, cause?: string) {
    const mark = marks.get(key);
    if (!mark || mark.next >= mark.end) return;
    const { color, affiliation } = mark;
    const index = mark.next++;
    const pip = after.campaign.passports[color].aliases[affiliation].coverTrack[index];
    const scratchCue = [...queue].find(c => c.cue === "cover-scratch" && c.result === pip && c.source === cause);
    const progress = scratchCue?.cue === "cover-scratch" ? scratchCue.progress : undefined;
    moments.push({ kind: "scratch", color, affiliation, index, cause, progress });
    if (scratchCue) signal(scratchCue);
    const burn = [...queue].find(c => c.cue === "alias-burned" && c.passport === color && c.alias === affiliation);
    if (burn && pip === "burned") signal(burn);
    moments.push({ kind: "mark", color, affiliation, index, progress });
  }
  const result = after.campaign.results[before.campaign.results.length];
  const endArea = before.game?.gameEndArea ?? [];
  const returned = endArea.filter((card) => card.kind === "city").length;
  const added = after.campaign.infectionCards.filter(card => !before.campaign.infectionCards.some(old => old.id === card.id));
  let report: Tally | undefined;
  if (result) {
    const cities = pack.cities.map((city) => city.id);
    const from = before.campaign.cities;
    const to = after.campaign.cities;
    report = {
      result, returned, retained: endArea.length - returned + added.length,
      surveillance: after.game?.upkeep?.surveillanceAdded ?? cities.filter((id) => to[id].surveillance > from[id].surveillance),
      contamination: after.game?.upkeep?.contaminationAdded ?? cities.filter((id) => to[id].contaminated && !from[id].contaminated),
    };
  }
  function tally() {
    if (!report) return;
    for (const cue of queue) {
      if ((cue.cue === "game-ended" && cue.evaluation) || cue.cue === "funding-changed" ||
        (cue.cue === "surveillance-changed" && report.surveillance.includes(cue.city)) ||
        (cue.cue === "city-contaminated" && report.contamination.includes(cue.city))) signal(cue);
    }
    moments.push({ kind: "tally", report });
    for (const cue of queue) {
      if (cue.cue === "card-destroyed" && cue.objectives && !cue.objectives.beforeReading) destroy(cue);
    }
    report = undefined;
  }
  function destroy(cue: Extract<AnimationCue, { cue: "card-destroyed" | "box-destroyed" }>) {
    const task: PackageTask = cue.cue === "box-destroyed"
      ? { kind: "destroy", item: "box-0005", label: "Unopened box 0005" }
      : cue.objectives ? objectiveLoss(cue.objectives.cards)
      : cue.infection ? { kind: "destroy", item: "infection", ...cue.infection, label: cue.title }
      : cue.blanks ? { kind: "destroy", item: "blanks", ...cue.blanks, label: cue.title }
      : { kind: "destroy", item: "card", ref: cue.ref, label: cue.title };
    if (task.item === "card" && task.ref === "legacy/03-07") {
      const remaining = before.campaign.discretionaryBudgetBoxesLeft;
      if (remaining === null) throw new Error("The discretionary budget has already been discarded");
      const pending = phaseOf(before) === "setup.events" ? before.game!.discretionaryCheckedThisGame : 0;
      task.budgetMarks = 3 - remaining + pending;
    }
    tear(task, [cue]);
  }

  function tear(task: Extract<PackageTask, { kind: "destroy" }>, removed: AnimationCue[]) {
    for (const stage of handling(task)) {
      if (stage.kind === "handling" && stage.step === "destroyed") removed.forEach(signal);
      moments.push(stage);
    }
  }

  // An interrupted pre-v6 briefing still owes the table its tears at the end.
  if (version >= 6) {
    for (const cue of queue) {
      if (cue.cue === "card-destroyed" && /^operations\/7[0-5]$/.test(cue.ref)) destroy(cue);
    }
  }

  const trial = (filed ?? before).game?.objectives.find(o => o.kind === "disrupt-trial" && o.trialCardIds.length);
  const trialInstructions = trial && entries.findLast(r =>
    r.ref === `debrief/${trial.debriefComplete}` || r.ref === `debrief/${trial.debriefFail}` ||
    r.ref === "legacy/02-06" || r.ref === "operations/78" || r.ref === "legacy/06-09");

  function press(task: Extract<PackageTask, { kind: "expose" | "mark" | "quarantine" }>, cue: AnimationCue) {
    for (const moment of handling(task)) {
      if (moment.kind === "handling" && moment.step === "filed") signal(cue);
      moments.push(moment);
    }
  }

  function handleQuarantines() {
    if (version < 9) return;
    for (const cue of queue) {
      if (cue.cue !== "city-quarantined") continue;
      const intensity = before.campaign.cities[cue.city].exposedIntensity;
      if (intensity === null) throw new Error("Quarantine requires an exposed city");
      const card = [...queue].find(c => c.cue === "card-destroyed" && c.infection?.city === cue.city);
      if (card?.cue === "card-destroyed") destroy(card);
      press({ kind: "quarantine", city: cue.city, intensity }, cue);
    }
  }

  let trialDiscard: Presentation["trialDiscard"];
  function handleTrials() {
    // Use the order in which the city names were written, independent of map order.
    for (const card of added) {
      const cue = [...queue].find(c => c.cue === "city-exposed" && c.city === card.city);
      if (cue?.cue !== "city-exposed") continue;
      press({ kind: "expose", city: cue.city, intensity: cue.intensity }, cue);
    }
    for (const cue of queue) if (cue.cue === "card-destroyed" && cue.blanks) destroy(cue);
    const resolved = after.game?.objectives.find(o => o.id === trial?.id);
    if (resolved && resolved.status !== "active" && !resolved.trialCardIds.length) {
      trialDiscard = { index: moments.length, id: resolved.id, status: resolved.status };
    }
  }

  function markCity(entry: ReadingEntry) {
    for (const cue of queue) {
      if (cue.cue !== "control-center-bugged" && !(cue.cue === "control-center-changed" && cue.present)) continue;
      const region = pack.cityById[cue.city].region;
      const objective = before.game?.objectives.find(o => o.kind === "unknown-city" && o.unknownRegion === region ||
        o.kind === "bug-existing-control-center" && o.region === region);
      const source = entries.find(r => r.ref === "door/44") ?? (objective && entries.find(r =>
        r.ref === `debrief/${objective.debriefComplete}` || r.ref === `debrief/${failureDebrief(objective, before.campaign.attempt)}`));
      if (entry !== source) continue;
      const sticker = cue.cue === "control-center-bugged" ? "bug" : "control-center";
      press({ kind: "mark", city: cue.city, sticker }, cue);
    }
  }

  const assessments = after.campaign.personnelFile.slice(before.campaign.personnelFile.length);
  let cursor = 0;
  function readThrough(id: number) {
    while (entries[cursor] && entries[cursor]!.id <= id) {
      const entry = entries[cursor++]!;
      if (entry.ref === "prologue-end") {
        tally();
        continue;
      }
      for (const cue of queue) {
        if (cue.cue === "card-destroyed" && cue.objectives?.beforeReading === entry.id) destroy(cue);
      }
      const score = assessments.some(item => item.id === entry.ref) && assessmentScore(after.campaign, entry.ref);
      const sheets = sheetCount(entry);
      for (const moment of packetSteps(entry, before.campaign.pearlDoor41Placed)) {
        if (moment.kind === "reading" && score) moment.assessment = score;
        if (moment.kind === "reading" && moment.line === 0) {
          for (const cue of queue) {
            if (cue.cue === "objective-resolved") {
              const goal = before.game?.objectives.find(o => o.id === cue.objective);
              if (!goal) continue;
              const failure = failureDebrief(goal, before.campaign.attempt);
              if (entry.ref === "debrief/" + (cue.status === "completed" ? goal.debriefComplete : failure)) signal(cue);
            }
            if (cue.cue === "reading-modal" && cue.readingId === entry.id && visible(moment)) signal(cue);
          }
        } else if (moment.kind === "handling" && moment.step === "destroyed" &&
          moment.task.kind === "destroy" && moment.task.item === "legacy-deck") {
          for (const cue of queue) if (cue.cue === "branch-chosen") signal(cue);
        } else if (moment.kind === "handling" && moment.step === "delivery") {
          for (const cue of queue) {
            if (cue.cue === "box-opened" && entry.ref === `box/${cue.box}`) signal(cue);
            if (cue.cue === "door-opened" && entry.ref === `door/${cue.door}`) signal(cue);
          }
        }
        if (moment.kind === "reading" && sheets > 1) {
          for (let sheet = 0; sheet < sheets; sheet++) moments.push({ ...moment, sheet });
        } else moments.push(moment);
      }
      if (readingFundingDelta(entry.ref)) {
        for (const cue of queue) if (cue.cue === "funding-changed") signal(cue);
      }
      const issued = after.game?.objectives.find(o =>
        entry.ref === "legacy/" + o.cardCode && !before.game?.objectives.some(prior => prior.id === o.id));
      if (issued) {
        const cities = issued.kind === "disrupt-trial" ? objectiveCities(after, issued) : [];
        objectiveDraws[entry.id] = cities;
        if (version >= 10 && cities.length) moments.push({ kind: "trials" });
      }
      const target = before.game?.objectives.find(o => o.kind === "unknown-city" && o.hiddenCardId &&
        (entry.ref === `debrief/${o.debriefComplete}` || entry.ref === `debrief/${failureDebrief(o, before.campaign.attempt)}`));
      if (target?.hiddenCardId && after.game) {
        const id = target.hiddenCardId;
        const seat = after.game.seats.find(seat => after.game!.players[seat].hand.includes(id)) ?? null;
        if (seat || after.game.playerDiscard.includes(id)) {
          targetTransfers[entry.id] = { id: target.id, seat };
          for (const cue of queue) if (cue.cue === "target-revealed" && cue.objectiveId === target.id) signal(cue);
        }
      }
      if (loadingDockSticker(entry, entries)) {
        for (const cue of queue) if (cue.cue === "chronic-infection-added") signal(cue);
      }
      const pieces = debriefReturns(entry.ref);
      if (pieces === "checkpoints" || pieces === "pursuit-and-checkpoints") {
        for (const cue of queue) {
          if (cue.cue === "checkpoint-changed" && !cue.present) signal(cue);
          if (pieces === "pursuit-and-checkpoints" && cue.cue === "pursuit-changed" && !cue.present) signal(cue);
        }
      }
      markCity(entry);
      if (score) {
        for (const cue of queue) if (cue.cue === "personnel-filed" && cue.id === entry.ref) signal(cue);
      }
      if (entry.ref === "campaign/intro" && before.campaign.month === 1) {
        for (const cue of queue) if (cue.cue === "intel-filed" && cue.id === "legacy/00-05") signal(cue);
      }
      if (entry.kind === "operations" || entry.ref === "legacy/00-05") {
        for (const cue of queue) {
          if (cue.cue === "intel-filed" && cue.id === entry.ref) signal(cue);
          if (cue.cue === "restriction-changed" && cue.action === "added" &&
            entry.ref === `operations/${pack.restrictionById[cue.restriction].opsNumber}`) signal(cue);
        }
      }
      if (entry === trialInstructions) handleTrials();
      if (before.game?.objectives.some(o => o.kind === "quarantine-exposed" && entry.ref === `debrief/${o.debriefComplete}`)) {
        handleQuarantines();
      }
      if (entry.kind === "debrief" && entries[cursor - 2]?.ref === "legacy/05-06") {
        for (const cue of queue) if (cue.cue === "card-destroyed" && cue.ref === "legacy/05-06") destroy(cue);
      }
      if (entry.ref === "legacy/11-02" || entry.ref === "legacy/sealed-11-01") {
        const removed = [...queue].filter(cue => cue.cue === "restriction-changed").filter(cue => cue.action === "removed");
        if (removed.length) tear(restrictionLoss(removed.map(cue => cue.restriction)), removed);
      }
      if (entry.ref === "legacy/09-10") {
        for (const cue of queue) if (cue.cue === "card-destroyed" && cue.ref === "legacy/09-11") destroy(cue);
      }
      if (entry.ref === "legacy/05-01" || entry.ref === "door/28") {
        for (const cue of queue) {
          if (entry.ref === "door/28" && cue.cue === "box-destroyed") destroy(cue);
          if (entry.ref === "legacy/05-01" && cue.cue === "card-destroyed" && cue.ref === "legacy/03-07") destroy(cue);
        }
      }
      if (/^legacy\/(sealed-)?12-08$/.test(entry.ref)) {
        moments.push({ kind: "annual", score: computeFinalScoreBreakdown(after) });
        for (const cue of queue) if (cue.cue === "personnel-filed" && cue.id === entry.ref) signal(cue);
      }
    }
  }

  const incidents: IncidentDisclosure[][] = [];
  const log = entriesSince(after.game?.log ?? [], before.game?.log.at(-1)?.seq ?? -1);
  const lastIncident = log.findLast(e => e.t === "incident" || e.t === "incident-cover");
  const exhausted = !lastIncident && before.game && after.game && !after.game.threatDeck.length &&
    after.game.stats.incidents > before.game.stats.incidents
    ? log.find(e => e.t === "threat" || (e.t === "escalation" && e.step === "add-agents")) : undefined;
  // Teams Compromised records the recall and any Pursuit reading before the bottom card's log entry.
  const recall = log.find(e => e.t === "team-move" && e.by === "teams-compromised");
  const drawn = new Set<string>();
  for (const entry of log) {
    if (entry.t === "incident") drawn.add(entry.bottomCard);
    if (entry.t === "cover" && entry.result === "temp-discard" && (lastIncident || exhausted || before.stack.some(f => f.t === "incident-wave"))) {
      (incidents[moments.length] ??= []).push({ kind: "temporary", seat: entry.seat, source: entry.source });
    }
    if (entry.t === "incident-cover" || entry === exhausted || (lastIncident?.t === "incident" && entry === (recall ?? lastIncident))) {
      const steps = incidents[moments.length] ??= [];
      if (entry.t === "incident-cover") steps.push({ kind: "placement", city: entry.city });
      else if (entry === exhausted) steps.push({ kind: "empty" });
      else if (lastIncident?.t === "incident") steps.push({ kind: "bottom", card: lastIncident.bottomCard });
      for (const cue of queue) {
        if (cue.cue === "threat-drawn" || (cue.cue === "escalation" && cue.step === "add-agents") ||
          (cue.cue === "incident" && (drawn.has(cue.bottomCard) || entry === recall)) ||
          (entry === recall && ((cue.cue === "team-move" && cue.by === "teams-compromised") || cue.cue === "pursuit-changed"))) signal(cue);
      }
    }
    if (entry.t === "reading") readThrough(entry.readingId);
    if (entry.t === "end" && entry.evaluation) tally();
    if (entry.t === "move" && entry.by === "burned") {
      const move = [...queue].find(cue => cue.cue === "pawn-move" && cue.by === "burned" && cue.seat === entry.seat);
      if (move) signal(move);
    }
    if (entry.t === "cover" || entry.t === "reserve-cover") {
      const player = entry.t === "cover" ? before.game?.players[entry.seat] : undefined;
      const color = entry.passport ?? player?.passport;
      const affiliation = entry.alias ?? player?.activeAlias;
      if (color && affiliation && isCoverPip(entry.result)) scratch(`${color}/${affiliation}`, entry.source);
    }
  }
  readThrough(Infinity);
  handleQuarantines();
  // Older saves record losses on inactive aliases as free text.
  for (const [key, mark] of marks) while (mark.next < mark.end) scratch(key);
  tally();
  for (const cue of queue) {
    if (cue.cue === "card-destroyed" || cue.cue === "box-destroyed") destroy(cue);
  }

  const phase = phaseOf(after);
  if (phase !== phaseOf(before)) {
    if (phase === "setup.threat") moments.push({ kind: "ready", destination: "setup" });
    if (phase === "upkeep") {
      for (const cue of queue) if (cue.cue === "phase-change" && cue.to === phase) signal(cue);
      const events = after.campaign.unlockedEvents.filter(id => !before.campaign.unlockedEvents.includes(id));
      moments.push({ kind: "ready", destination: "upkeep", events });
    }
  }
  if (!moments.length) return null;
  const pending: Presentation = {
    version, before, filed, assessments, incidents, objectiveDraws, trialDiscard, targetTransfers, readings: entries,
    packet: { steps: moments, signals: scheduled, positions: [] }, moments: [], index: 0, cues: [],
  };
  if (incidents.length) {
    // An agent count can rise more than once across a wave. Only the visible part belongs before a scratch.
    const agents = [...queue].filter(cue => cue.cue === "agents-changed");
    for (const [i, steps] of incidents.entries()) {
      if (!steps || i === moments.length || !agents.length) continue;
      const board = disclosedAt(pending, i).game!;
      for (const [j, cue] of agents.entries()) {
        const to = board.locations[cue.city].agents;
        if (cue.from === to) continue;
        (scheduled[i] ??= []).push({ ...cue, to });
        queue.delete(cue);
        agents[j] = { ...cue, from: to };
        if (to !== cue.to) queue.add(agents[j]!);
      }
    }
  }
  for (const cue of queue) {
    if (cue.cue !== "reading-modal") signal(cue);
  }
  for (const [i, step] of moments.entries()) {
    if (scheduled[i]) (pending.cues[pending.moments.length] ??= []).push(...scheduled[i]!);
    if (visible(step)) {
      pending.packet.positions.push(i);
      pending.moments.push(step);
    }
  }
  if (scheduled[moments.length]) (pending.cues[pending.moments.length] ??= []).push(...scheduled[moments.length]!);
  return pending;
}

export function presentTransition(before: World, after: World, cues?: readonly AnimationCue[]): Presentation | null {
  const packet = preparePacket(before, after, cues);
  return packet?.moments.length ? packet : null;
}

export function disclosedWorld(pending: Presentation, index = pending.index): World {
  const ordinal = index === pending.moments.length ? pending.packet.steps.length : pending.packet.positions[index];
  if (ordinal === undefined) throw new Error("Invalid disclosure point");
  return disclosedAt(pending, ordinal);
}

function disclosedAt(pending: Presentation, index: number) {
  const initial = pending.filed ?? pending.before;
  const current = pending.packet.steps[index];
  const cleared = current?.kind === "ready" && current.destination === "upkeep";
  if (!index && !pending.incidents?.[0] && !pending.packet.signals[0]?.some(c => c.cue === "objective-resolved") && !cleared && current?.kind !== "tally") return initial;
  const world = structuredClone(initial);
  const campaign = world.campaign;
  for (let i = 0; i <= index; i++) {
    for (const step of pending.incidents?.[i] ?? []) revealIncident(world, step);
    for (const cue of pending.packet.signals[i] ?? []) {
      if (cue.cue !== "objective-resolved") continue;
      const objective = world.game?.objectives.find(o => o.id === cue.objective);
      // Hidden targets and trials resolve with their physical card transfers.
      if (objective && objective.kind !== "unknown-city" && objective.kind !== "disrupt-trial") {
        objective.status = cue.status;
      }
    }
    if (pending.trialDiscard?.index === i) {
      const trial = world.game?.objectives.find(o => o.id === pending.trialDiscard!.id);
      if (!trial || !world.game) throw new Error("Missing trial during debrief");
      trial.status = pending.trialDiscard.status;
      discardTrialCards(world.game, trial);
    }
    if (i === index) break;
    const moment = pending.packet.steps[i]!;
    if (moment.kind === "reading") {
      const next = pending.packet.steps[i + 1];
      if (next?.kind === "reading" && next.reading.id === moment.reading.id) continue;
      const entry = pending.readings.find(r => r.id === moment.reading.id)!;
      if (isEventGrant(entry.ref)) continue;
      campaign.readings.push(entry);
      campaign.nextReadingId = entry.id + 1;
      if (campaign.legacyOrder[campaign.legacyIndex] === entry.ref) campaign.legacyIndex++;
      if (entry.kind === "legacy") issueLegacySupply(campaign, entry.ref);
      issueReadingFunding(world, entry.ref);
      if (entry.ref === "legacy/09-11") issueRelapse(world);
      if (entry.kind === "debrief") returnDebriefPieces(world, entry.ref);
      const cities = pending.objectiveDraws?.[entry.id];
      if (cities) {
        if (!world.game) {
          seatGame(world);
          world.stack = stackForPhase("setup.legacy");
        }
        const objective = printedObjective(entry.ref);
        if (cities.length) dealTrialCities(world.game!, objective, cities);
        world.game!.objectives.push(objective);
      }
      if (loadingDockSticker(entry, pending.readings)) {
        const choice = topDecision(pending.before);
        if (choice?.t === "room-choice" && choice.room === "pearl-loading-dock") finishLoadingDockVisit(world, choice.seat);
      }
      const target = pending.targetTransfers?.[entry.id];
      if (target) {
        const objective = world.game?.objectives.find(o => o.id === target.id);
        if (!objective || !world.game) throw new Error(`Missing objective ${target.id} at ${entry.ref}`);
        objective.status = target.seat ? "completed" : "failed";
        moveUnknownTargetCard(world.game, objective, target.seat);
      }
      if (moment.assessment) {
        const sheet = pending.assessments?.find(item => item.id === entry.ref);
        if (!sheet) throw new Error(`Missing assessment ${entry.ref}`);
        campaign.personnelFile.push(sheet);
      }
      if (entry.kind === "operations") {
        const number = Number(entry.ref.slice("operations/".length));
        if (number === 81) campaign.helpFromSabikBoxesLeft = 3;
        for (const cue of pending.packet.signals[i + 1] ?? []) {
          if (cue.cue === "intel-filed" && cue.id === entry.ref) addIntelCard(world, number);
          if (cue.cue === "restriction-changed" && cue.action === "added" &&
            cue.restriction === pack.restrictionByOps[number]) issueRestriction(world, number);
        }
      }
    } else if (moment.kind === "annual") {
      const sheet = pending.assessments?.find(item => item.id === campaign.readings.at(-1)?.ref);
      if (!sheet) throw new Error("Missing Annual Review in Personnel");
      campaign.personnelFile.push(sheet);
      campaign.finalScore = moment.score.total;
    } else if (moment.kind === "scratch") {
      const alias = campaign.passports[moment.color].aliases[moment.affiliation];
      alias.coverScratched = moment.index + 1;
      alias.burned = alias.coverTrack[moment.index] === "burned";
    } else if (moment.kind === "mark" && world.game) {
      const scratch = pending.packet.signals[i]?.find(cue => cue.cue === "cover-scratch");
      if (scratch?.seat && scratch.result === "discard") {
        const choices = discardableHandCards(world.game, scratch.seat);
        if (choices.length === 1) discardFromHand(world.game, scratch.seat, choices[0]!);
      }
      for (const cue of pending.packet.signals[i + 1] ?? []) {
        if (cue.cue !== "pawn-move" || cue.by !== "burned") continue;
        const player = world.game.players[cue.seat];
        if (player.passport !== moment.color) continue;
        // Older attempts could burn an inactive page without returning its holder.
        const loss = pending.packet.signals.slice(0, i + 1).flat().find(c => c.cue === "alias-burned" && c.seat === cue.seat);
        const release = world.stack.findLastIndex(f => f.t === "return-burned-passport" && f.seat === cue.seat);
        const deferred = world.stack[release];
        const alias = deferred?.t === "return-burned-passport" ? deferred.alias
          : loss?.cue === "alias-burned" ? loss.alias : moment.affiliation;
        if (release >= 0) world.stack.length = release;
        returnBurnedPassport(world, cue.seat, moment.color, alias);
      }
    } else if (moment.kind === "handling" && moment.task.kind === "expose" && moment.step === "press") {
      exposeCity(world, moment.task.city, moment.task.intensity);
    } else if (moment.kind === "handling") {
      const task = moment.task;
      if (task.kind === "quarantine" && moment.step === "peel") campaign.cities[task.city].exposedIntensity = null;
      if (task.kind === "mark" && moment.step === "press") {
        const city = campaign.cities[task.city];
        if (task.sticker === "control-center") city.controlCenter = true;
        else city.bugged = true;
      }
      if (moment.step === "delivery") {
        if (task.kind === "box") issueBox(world, task.id);
        if (task.kind === "door") issueDoor(world, task.id);
      }
      if (moment.step === "destroy" && task.kind === "destroy") {
        if (task.item === "card" && task.ref === "legacy/03-07") campaign.discretionaryBudgetBoxesLeft = null;
        if (task.item === "card" && task.ref.startsWith("operations/")) {
          const number = Number(task.ref.slice("operations/".length));
          if (number === 81) campaign.helpFromSabikBoxesLeft = null;
          else if (!campaign.destroyedOpsCards.includes(number)) campaign.destroyedOpsCards.push(number);
        }
        if (task.item === "legacy-deck") replaceLegacyDeck(campaign);
        if (task.item === "box-0005") campaign.destroyedBox0005 = true;
        if (task.item === "restrictions") clearRestrictions(world);
        if (task.item === "infection") retireInfectionCard(world, task.city);
      }
    }
  }
  const report = pending.packet.steps.findIndex(m => m.kind === "tally");
  const grade = pending.packet.steps[report];
  if (grade?.kind === "tally" && report <= index) {
    const { result, surveillance, contamination } = grade.report;
    campaign.results.push(result);
    campaign.funding = result.fundingAfter;
    if (world.game?.outcome) {
      world.game.outcome.evaluation = result.evaluation;
      for (const objective of world.game.objectives) {
        if (objective.status === "active") objective.status = "failed";
      }
    }
    for (const city of surveillance) campaign.cities[city].surveillance++;
    for (const city of contamination) {
      campaign.cities[city].contaminated = true;
      campaign.availableContaminationStickers--;
    }
  }
  if (cleared && world.game) clearGameEndArea(world.game);
  return world;
}

export function readingPosition(pending: Presentation): ReadingPosition {
  const index = pending.packet.positions[pending.index];
  if (index === undefined) throw new Error("Missing current reading");
  return { index, version: pending.version };
}

function readingIndex(moments: readonly Step[], cursor: ReadingPosition) {
  if (!Number.isSafeInteger(cursor.index) || cursor.index < 0) throw new Error("Invalid reading position");
  if (cursor.version && cursor.version >= 8) return cursor.index;
  const back = moments.findIndex(m => m.kind === "reading" && m.reading.ref === "legacy/12-02" && m.line === 1);
  if (cursor.version === 7 || cursor.version === 6 || cursor.version === 5) {
    return back !== -1 && cursor.index >= back ? cursor.index + 1 : cursor.index;
  }
  if (cursor.version !== undefined && cursor.version !== 2 && cursor.version !== 3 && cursor.version !== 4) throw new Error("Unknown reading format");

  // V2 added trials, V3 Relapse, V4 restrictions and V5 shared booklet turns and city marks.
  const original = moments.filter((m, index) => {
    if (index === back) return false;
    if (m.kind === "reading" && m.sheet) return false;
    if (m.kind !== "handling") return true;
    const task = m.task;
    if (task.kind === "mark") return false;
    if (cursor.version === 4) return true;
    if (task.kind === "destroy" && task.item === "restrictions") return false;
    if (cursor.version === 3) return true;
    if (task.kind === "destroy" && task.item === "card" && task.ref === "legacy/09-11") return false;
    return cursor.version === 2 || (task.kind !== "expose" && !(task.kind === "destroy" && task.item === "blanks"));
  });
  if (cursor.version !== undefined) return moments.indexOf(original[cursor.index]!);
  const evaluation = original.findIndex(m => m.kind === "tally");
  if (evaluation >= 0) {
    const report = original.splice(evaluation, 1)[0]!;
    const firstDraw = original.findIndex(m => m.kind === "draw" && m.source === "legacy");
    const lastReading = original.findLastIndex(m => m.kind !== "ready" && !(m.kind === "handling" && m.task.kind === "destroy"));
    const oldIndex = firstDraw < 0 ? lastReading + 1 : firstDraw;
    // The old tally could interrupt a trial. Resume before its still unread instructions.
    if (oldIndex < evaluation && cursor.index === oldIndex) return moments.indexOf(original[oldIndex]!);
    original.splice(oldIndex, 0, report);
  }
  return moments.indexOf(original[cursor.index]!);
}

export function markReading(record: GameRecording, pending: Presentation | null) {
  if (!pending) {
    delete record.meta.reading;
    return;
  }
  const existing = record.meta.reading as { step: number } | undefined;
  record.meta.reading = { step: existing?.step ?? record.steps.length, ...readingPosition(pending) };
}

export function saveCampaign(world: World, pending: Presentation | null, record?: GameRecording | null, assignments?: readonly Assignment[]): CampaignSave {
  const save: CampaignSave = toSave(world);
  if (assignments?.length) save.assignments = structuredClone(assignments);
  if (record) {
    save.record = structuredClone(record);
    markReading(save.record, pending);
  }
  if (pending) save.presentation = { before: toSave(pending.before), ...readingPosition(pending) };
  return save;
}

function locate(before: World, after: World, cursor: ReadingPosition, cues?: readonly AnimationCue[]) {
  const pending = preparePacket(before, after, cues, cursor);
  const ordinal = readingIndex(pending?.packet.steps ?? [], cursor);
  if (!pending?.packet.steps[ordinal]) throw new Error("This reading is missing from the saved transition");
  const next = pending.packet.positions.findIndex(p => p >= ordinal);
  pending.index = next < 0 ? pending.moments.length : next;
  return { ...pending, ordinal };
}

export function resumePresentation(save: CampaignSave): Presentation | null {
  if (!save.presentation) return null;
  const pending = locate(save.presentation.before.world, save.world, save.presentation);
  return pending.index < pending.moments.length ? pending : null;
}

// Resume can move past obsolete steps. An exported replay must never show anything beyond its recorded position.
export function interruptedReplay(before: World, after: World, cursor: ReadingPosition, cues: readonly AnimationCue[]) {
  const pending = locate(before, after, cursor, cues);
  const { ordinal, index, moments } = pending;
  const exact = pending.packet.positions[index] === ordinal;
  return { pending, moments: moments.slice(0, index + Number(exact)), stopped: exact ? null : disclosedAt(pending, ordinal) };
}
