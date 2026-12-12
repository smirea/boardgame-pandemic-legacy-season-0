import {
  AFFILIATIONS,
  PASSPORT_COLORS,
  buildAnimationCues,
  computeFinalScoreBreakdown,
  pack,
  parseGameRecording,
  parseSave,
  phaseOf,
  readingForPlayers,
  toSave,
  type Affiliation,
  type AnimationCue,
  type BoxId,
  type CityId,
  type DoorId,
  type FinalScoreBreakdown,
  type GameResult,
  type GameRecording,
  type PassportColor,
  type ReadingEntry,
  type Save,
  type World,
} from "@repo/game";
import type { PackageTask } from "#lib/game/surfaces.ts";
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
  | { kind: "draw"; source: "legacy" | "operations" }
  | { kind: "reading"; reading: ReadingEntry; line: number }
  | { kind: "handling"; task: PackageTask }
  | { kind: "scratch" | "mark"; color: PassportColor; affiliation: Affiliation; index: number }
  | { kind: "tally"; report: Tally }
  | { kind: "annual"; score: FinalScoreBreakdown }
  | { kind: "ready"; destination: "setup" | "upkeep" };

export type Presentation = {
  before: World;
  moments: Moment[];
  index: number;
  cues: readonly AnimationCue[];
};

export type CampaignSave = Save & { record?: GameRecording; presentation?: { before: Save; index: number } };

export function readingMoments(reading: ReadingEntry): Moment[] {
  const disposition = getReadingDisposition(reading.ref);
  if (disposition === "decoy") return [];
  const moments: Moment[] = [];
  if (reading.kind === "legacy" || reading.kind === "operations") {
    moments.push({ kind: "draw", source: reading.kind });
  }
  if (reading.kind === "box") {
    const id = reading.ref.slice("box/".length) as BoxId;
    moments.push({ kind: "handling", task: { kind: "box", id } });
    if (id === "0005") {
      moments.push({ kind: "handling", task: { kind: "destroy", item: "legacy-deck", label: "The unread Legacy deck" } });
    }
  }
  if (reading.kind === "door") {
    const id = reading.ref.slice("door/".length) as DoorId;
    moments.push({ kind: "handling", task: { kind: "door", id } });
  }
  const lines = disposition === "story" ? getStoryBeat(reading.ref).dialogue.length : 0;
  for (let line = 0; line < Math.max(1, lines); line++) {
    moments.push({ kind: "reading", reading: readingForPlayers(reading, line), line });
  }
  return moments;
}

export function presentTransition(
  before: World,
  after: World,
  cues: readonly AnimationCue[] = buildAnimationCues(before, after),
): Presentation | null {
  const moments: Moment[] = [];
  for (const color of PASSPORT_COLORS) {
    for (const affiliation of AFFILIATIONS) {
      const start = before.campaign.passports[color].aliases[affiliation].coverScratched;
      const end = after.campaign.passports[color].aliases[affiliation].coverScratched;
      for (let index = start; index < end; index++) {
        moments.push({ kind: "scratch", color, affiliation, index }, { kind: "mark", color, affiliation, index });
      }
    }
  }
  const lastRead = before.campaign.readings.at(-1)?.id ?? 0;
  const entries = after.campaign.readings.filter((item) => item.id > lastRead);
  const result = after.campaign.results[before.campaign.results.length];
  const endArea = before.game?.gameEndArea ?? [];
  const returned = endArea.filter((card) => card.kind === "city").length;
  let report: Tally | undefined;
  if (result) {
    const cities = pack.cities.map((city) => city.id);
    const from = before.campaign.cities;
    const to = after.campaign.cities;
    report = {
      result, returned, retained: endArea.length - returned,
      surveillance: after.game?.upkeep?.surveillanceAdded ?? cities.filter((id) => to[id].surveillance > from[id].surveillance),
      contamination: after.game?.upkeep?.contaminationAdded ?? cities.filter((id) => to[id].contaminated && !from[id].contaminated),
    };
  }
  for (const entry of entries) {
    if (report && (entry.kind === "legacy" || entry.ref === "prologue-end")) {
      moments.push({ kind: "tally", report });
      report = undefined;
      if (entry.ref === "prologue-end") continue;
    }
    moments.push(...readingMoments(entry));
    if (/^legacy\/(sealed-)?12-08$/.test(entry.ref)) {
      moments.push({ kind: "annual", score: computeFinalScoreBreakdown(after) });
    }
  }
  if (report) moments.push({ kind: "tally", report });
  for (const cue of cues) {
    if (cue.cue === "box-destroyed") {
      moments.push({ kind: "handling", task: { kind: "destroy", item: "box-0005", label: "Unopened box 0005" } });
    }
    if (cue.cue === "card-destroyed") {
      const item = cue.ref.startsWith("operations/") ? "report" : "card";
      moments.push({ kind: "handling", task: { kind: "destroy", item, label: cue.title } });
    }
  }

  const phase = phaseOf(after);
  if (phase !== phaseOf(before)) {
    if (phase === "setup.threat") moments.push({ kind: "ready", destination: "setup" });
    if (phase === "upkeep") moments.push({ kind: "ready", destination: "upkeep" });
  }
  return moments.length ? { before, moments, index: 0, cues } : null;
}

export function disclosedWorld(pending: Presentation, index = pending.index): World {
  const shown = pending.moments.slice(0, index).filter((m) => m.kind === "scratch" || m.kind === "handling");
  if (shown.length === 0) return pending.before;
  const world = structuredClone(pending.before);
  const campaign = world.campaign;
  for (const moment of shown) {
    if (moment.kind === "scratch") {
      const alias = campaign.passports[moment.color].aliases[moment.affiliation];
      alias.coverScratched = moment.index + 1;
      alias.burned = alias.coverTrack[moment.index] === "burned";
    } else if (moment.kind === "handling") {
      const task = moment.task;
      if (task.kind === "box" && !campaign.openedBoxes.includes(task.id)) campaign.openedBoxes.push(task.id);
      if (task.kind === "door" && !campaign.openedDoors.includes(task.id)) campaign.openedDoors.push(task.id);
      if (task.kind === "destroy" && task.item === "box-0005") campaign.destroyedBox0005 = true;
    }
  }
  return world;
}

export function markReading(record: GameRecording, pending: Presentation | null) {
  if (!pending) {
    delete record.meta.reading;
    return;
  }
  const existing = record.meta.reading as { step: number } | undefined;
  record.meta.reading = { step: existing?.step ?? record.steps.length, index: pending.index };
}

export function saveCampaign(world: World, pending: Presentation | null, record?: GameRecording | null): CampaignSave {
  const save: CampaignSave = toSave(world);
  if (record && (world.game || pending)) {
    save.record = structuredClone(record);
    markReading(save.record, pending);
  }
  if (pending) save.presentation = { before: toSave(pending.before), index: pending.index };
  return save;
}

export function parseCampaignSave(raw: unknown): CampaignSave {
  const save: CampaignSave = parseSave(raw);
  const record = (raw as CampaignSave).record;
  if (record !== undefined) save.record = parseGameRecording(record);
  const cursor = (raw as CampaignSave).presentation;
  if (cursor === undefined) return save;
  if (!cursor || !Number.isSafeInteger(cursor.index) || cursor.index < 0) throw new Error("Invalid reading position");
  const before = parseSave(cursor.before);
  const pending = presentTransition(before.world, save.world);
  if (!pending?.moments[cursor.index]) throw new Error("This reading is missing from the saved transition");
  return { ...save, presentation: { before, index: cursor.index } };
}

export function resumePresentation(save: CampaignSave): Presentation | null {
  if (!save.presentation) return null;
  const { before, index } = save.presentation;
  const pending = presentTransition(before.world, save.world);
  if (!pending?.moments[index]) throw new Error("Cannot resume this reading");
  return { ...pending, index };
}
