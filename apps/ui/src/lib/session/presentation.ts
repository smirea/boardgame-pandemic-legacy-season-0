import {
  AFFILIATIONS,
  PASSPORT_COLORS,
  activeContactsList,
  addIntelCard,
  applyDecide,
  assessmentScore,
  buildAnimationCues,
  clearRestrictions,
  computeFinalScoreBreakdown,
  entriesSince,
  exposeCity,
  isCoverPip,
  issueBox,
  issueDoor,
  issueRestriction,
  pack,
  phaseOf,
  readingForPlayers,
  replaceLegacyDeck,
  toSave,
  topDecision,
  type Affiliation,
  type AnimationCue,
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
  | { kind: "handling"; task: PackageTask; step: HandlingStep }
  | { kind: "scratch" | "mark"; color: PassportColor; affiliation: Affiliation; index: number; cause?: string }
  | { kind: "tally"; report: Tally }
  | { kind: "annual"; score: FinalScoreBreakdown }
  | { kind: "ready"; destination: "setup" | "upkeep"; events?: EventId[] };

// Saves identify a position in the complete packet, including the former draw prompts.
type Step = Moment | { kind: "draw"; source: "legacy" | "operations" };

export type Presentation = {
  version: 5 | 6 | 7;
  packet: { steps: Step[]; signals: AnimationCue[][]; positions: number[] };
  before: World;
  filed?: World;
  assessments?: World["campaign"]["personnelFile"];
  moments: Moment[];
  index: number;
  readings: ReadingEntry[];
  cues: AnimationCue[][];
};

export type ReadingPosition = { index: number; version?: 2 | 3 | 4 | 5 | 6 | 7 };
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
  if (decision?.t === "place-counter-surveillance") {
    const mark = cues.find(cue => cue.cue === "surveillance-changed" && cue.to < cue.from);
    if (mark?.cue !== "surveillance-changed") return;
    signal(mark);
    const filed = structuredClone(before);
    applyDecide(filed, { t: decision.t, city: mark.city });
    return filed;
  }
  if (decision?.t === "door14-briefcase" && next.door14State === "ignored") {
    const filed = structuredClone(before);
    applyDecide(filed, { t: decision.t, choice: "ignore" });
    return filed;
  }
  if (decision?.t === "psych-questions") {
    const sheet = next.personnelFile.slice(current.personnelFile.length).find(item => item.id === decision.cardId);
    if (!sheet) return;
    const psychAnswers = { ...current.psychAnswers };
    for (const { number } of decision.questions) psychAnswers[number] = next.psychAnswers[number]!;
    return { ...before, campaign: { ...current, personnelFile: [...current.personnelFile, sheet], psychAnswers } };
  }
  if (decision?.t !== "transmission-report" && decision?.t !== "deployment-report" && decision?.t !== "file-report") return;
  const sheet = next.intelFile.slice(current.intelFile.length).find(item => decision.t === "file-report"
    ? decision.options.some(number => item.id === "operations/" + number)
    : item.id === decision.cardId);
  if (!sheet) return;
  const campaign = { ...current, intelFile: [...current.intelFile, sheet] };
  if (decision.t === "transmission-report") campaign.transmissionMethod = next.transmissionMethod;
  if (decision.t === "deployment-report") campaign.deploymentReport = next.deploymentReport;
  return { ...before, campaign };
}

function preparePacket(
  before: World,
  after: World,
  cues: readonly AnimationCue[] = buildAnimationCues(before, after),
  resume?: ReadingPosition,
): Presentation | null {
  const version = !resume || resume.version === 7 ? 7 : resume.version === 6 ? 6 : 5;
  const moments: Step[] = [];
  const queue = new Set(cues.filter(cue => version >= 7 || cue.cue !== "card-destroyed" || !cue.objectives));
  const scheduled: AnimationCue[][] = [];
  function signal(cue: AnimationCue) {
    if (queue.delete(cue)) (scheduled[moments.length] ??= []).push(cue);
  }

  const filed = filedDecision(before, after, cues, signal);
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
    moments.push({ kind: "scratch", color, affiliation, index, cause });
    const scratchCue = [...queue].find(c => c.cue === "cover-scratch" && c.result === pip && c.source === cause);
    if (scratchCue) signal(scratchCue);
    const burn = [...queue].find(c => c.cue === "alias-burned" && c.passport === color && c.alias === affiliation);
    if (burn && pip === "burned") signal(burn);
    moments.push({ kind: "mark", color, affiliation, index });
  }
  const lastRead = before.campaign.readings.at(-1)?.id ?? 0;
  const entries = after.campaign.readings.filter((item) => item.id > lastRead);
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
    for (const cue of queue) if (cue.cue === "game-ended" && cue.evaluation) signal(cue);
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
      : cue.blanks ? { kind: "destroy", item: "blanks", ...cue.blanks, label: cue.title }
      : { kind: "destroy", item: "card", ref: cue.ref, label: cue.title };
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

  const trial = before.game?.objectives.find(o => o.kind === "disrupt-trial" && o.trialCardIds.length);
  const trialInstructions = trial && entries.findLast(r =>
    r.ref === `debrief/${trial.debriefComplete}` || r.ref === `debrief/${trial.debriefFail}` ||
    r.ref === "legacy/02-06" || r.ref === "operations/78" || r.ref === "legacy/06-09");

  function press(task: Extract<PackageTask, { kind: "expose" | "mark" }>, cue: AnimationCue) {
    for (const moment of handling(task)) {
      if (moment.kind === "handling" && moment.step === "filed") signal(cue);
      moments.push(moment);
    }
  }

  function handleTrials() {
    // Use the order in which the city names were written, independent of map order.
    for (const card of added) {
      const cue = [...queue].find(c => c.cue === "city-exposed" && c.city === card.city);
      if (cue?.cue !== "city-exposed") continue;
      press({ kind: "expose", city: cue.city, intensity: cue.intensity }, cue);
    }
    for (const cue of queue) if (cue.cue === "card-destroyed" && cue.blanks) destroy(cue);
  }

  function markCity(entry: ReadingEntry) {
    for (const cue of queue) {
      if (cue.cue !== "control-center-bugged" && !(cue.cue === "control-center-changed" && cue.present)) continue;
      const region = pack.cityById[cue.city].region;
      const objective = before.game?.objectives.find(o => o.kind === "unknown-city" && o.unknownRegion === region ||
        o.kind === "bug-existing-control-center" && o.region === region);
      const source = entries.find(r => r.ref === "door/44") ?? (objective && entries.find(r =>
        r.ref === `debrief/${objective.debriefComplete}` || r.ref === `debrief/${objective.debriefFail}`));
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
      markCity(entry);
      if (score) {
        for (const cue of queue) if (cue.cue === "personnel-filed" && cue.id === entry.ref) signal(cue);
      }
      if (entry.kind === "operations") {
        for (const cue of queue) {
          if (cue.cue === "intel-filed" && cue.id === entry.ref) signal(cue);
          if (cue.cue === "restriction-changed" && cue.action === "added" &&
            entry.ref === `operations/${pack.restrictionById[cue.restriction].opsNumber}`) signal(cue);
        }
      }
      if (entry === trialInstructions) handleTrials();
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
      }
    }
  }

  for (const entry of entriesSince(after.game?.log ?? [], before.game?.log.at(-1)?.seq ?? -1)) {
    if (entry.t === "reading") readThrough(entry.readingId);
    if (entry.t === "end" && entry.evaluation) tally();
    if (entry.t === "cover" || entry.t === "reserve-cover") {
      const player = entry.t === "cover" ? before.game?.players[entry.seat] : undefined;
      const color = entry.passport ?? player?.passport;
      const affiliation = entry.alias ?? player?.activeAlias;
      if (color && affiliation && isCoverPip(entry.result)) scratch(`${color}/${affiliation}`, entry.source);
    }
  }
  readThrough(Infinity);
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
      const events = after.campaign.unlockedEvents.filter(id => !before.campaign.unlockedEvents.includes(id));
      moments.push({ kind: "ready", destination: "upkeep", events });
    }
  }
  if (!moments.length) return null;
  for (const cue of queue) {
    if (cue.cue !== "reading-modal") signal(cue);
  }
  const positions: number[] = [];
  const batches: AnimationCue[][] = [];
  const shown: Moment[] = [];
  for (const [i, moment] of moments.entries()) {
    if (scheduled[i]) (batches[shown.length] ??= []).push(...scheduled[i]!);
    if (visible(moment)) {
      positions.push(i);
      shown.push(moment);
    }
  }
  if (scheduled[moments.length]) (batches[shown.length] ??= []).push(...scheduled[moments.length]!);
  return {
    version, before, filed, assessments, readings: entries, moments: shown, index: 0, cues: batches,
    packet: { steps: moments, signals: scheduled, positions },
  };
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
  if (!index) return initial;
  const world = structuredClone(initial);
  const campaign = world.campaign;
  for (let i = 0; i < index; i++) {
    const moment = pending.packet.steps[i]!;
    if (moment.kind === "reading") {
      const next = pending.packet.steps[i + 1];
      if (next?.kind === "reading" && next.reading.id === moment.reading.id) continue;
      const entry = pending.readings.find(r => r.id === moment.reading.id)!;
      if (isEventGrant(entry.ref)) continue;
      campaign.readings.push(entry);
      campaign.nextReadingId = entry.id + 1;
      if (campaign.legacyOrder[campaign.legacyIndex] === entry.ref) campaign.legacyIndex++;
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
    } else if (moment.kind === "scratch") {
      const alias = campaign.passports[moment.color].aliases[moment.affiliation];
      alias.coverScratched = moment.index + 1;
      alias.burned = alias.coverTrack[moment.index] === "burned";
    } else if (moment.kind === "handling" && moment.task.kind === "expose" && moment.step === "press") {
      exposeCity(world, moment.task.city, moment.task.intensity);
    } else if (moment.kind === "handling") {
      const task = moment.task;
      if (task.kind === "mark" && moment.step === "press") {
        const city = campaign.cities[task.city];
        if (task.sticker === "control-center") city.controlCenter = true;
        else city.bugged = true;
      }
      if (moment.step === "delivery") {
        if (task.kind === "box") issueBox(world, task.id);
        if (task.kind === "door") issueDoor(world, task.id);
      }
      if (moment.step === "destroyed" && task.kind === "destroy" && task.item === "card" && task.ref === "legacy/03-07") {
        campaign.discretionaryBudgetBoxesLeft = null;
      }
      if (moment.step === "destroy" && task.kind === "destroy") {
        if (task.item === "card" && task.ref.startsWith("operations/")) {
          const number = Number(task.ref.slice("operations/".length));
          if (number === 81) campaign.helpFromSabikBoxesLeft = null;
          else if (!campaign.destroyedOpsCards.includes(number)) campaign.destroyedOpsCards.push(number);
        }
        if (task.item === "legacy-deck") replaceLegacyDeck(campaign);
        if (task.item === "box-0005") campaign.destroyedBox0005 = true;
        if (task.item === "restrictions") clearRestrictions(world);
      }
    }
  }
  return world;
}

export function readingPosition(pending: Presentation): ReadingPosition {
  const index = pending.packet.positions[pending.index];
  if (index === undefined) throw new Error("Missing current reading");
  return { index, version: pending.version };
}

function readingIndex(moments: readonly Step[], cursor: ReadingPosition) {
  if (!Number.isSafeInteger(cursor.index) || cursor.index < 0) throw new Error("Invalid reading position");
  if (cursor.version === 7 || cursor.version === 6 || cursor.version === 5) return cursor.index;
  if (cursor.version !== undefined && cursor.version !== 2 && cursor.version !== 3 && cursor.version !== 4) throw new Error("Unknown reading format");

  // V2 added trials, V3 Relapse, V4 restrictions and V5 shared booklet turns and city marks.
  const original = moments.filter(m => {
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
