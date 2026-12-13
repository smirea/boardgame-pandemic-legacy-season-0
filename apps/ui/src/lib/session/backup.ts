import { needsRecordedDiscard, parseGameRecording, parseSave, prepareTrialCities, recordingFrames, recoverRecordedDiscard, type World } from "@repo/game";
import { parseAssignments } from "./attendance.ts";
import { markReading, readingPosition, resumePresentation, type CampaignSave } from "./presentation.ts";
import { loadReplay } from "./replay.ts";

function recording(raw: unknown, source: string) {
  const parsed = parseGameRecording(raw);
  if (!parsed.id.trim() || typeof parsed.meta !== "object" || Array.isArray(parsed.meta)) throw new Error("Invalid recording");
  try {
    loadReplay(parsed);
  } catch (cause) {
    throw new Error(`The ${source} recording in this backup cannot be opened.`, { cause });
  }
  return parsed;
}

export function parseCampaignSave(raw: unknown): CampaignSave {
  const save: CampaignSave = parseSave(raw);
  prepareTrialCities(save.world);
  const assignments = parseAssignments((raw as CampaignSave).assignments, save.world.table.seats);
  if (assignments.length) save.assignments = assignments;
  const master = (raw as CampaignSave).narrationMaster;
  if (master !== undefined) {
    if (!save.world.table.seats.some(s => s.player === master)) throw new Error("Invalid Narration Master");
    save.narrationMaster = master;
  }
  const record = (raw as CampaignSave).record;
  let history: World[] | undefined;
  if (record !== undefined) {
    save.record = recording(record, "current");
    if (needsRecordedDiscard(save.world)) {
      history = recordingFrames(save.record);
      save.world = recoverRecordedDiscard(save.world, history.at(-1)!);
    }
  }
  const pendingReplays = (raw as CampaignSave).pendingReplays;
  if (pendingReplays !== undefined) {
    if (!Array.isArray(pendingReplays)) throw new Error("Invalid pending recordings");
    const ids = new Set([save.record?.id]);
    save.pendingReplays = pendingReplays.map((rawRecord) => {
      const pending = recording(rawRecord, "earlier");
      if (ids.has(pending.id)) throw new Error("Duplicate recording in backup");
      ids.add(pending.id);
      return pending;
    });
  }
  const cursor = (raw as CampaignSave).presentation;
  if (cursor === undefined) return save;
  if (!cursor || !Number.isSafeInteger(cursor.index) || cursor.index < 0) throw new Error("Invalid reading position");
  const before = parseSave(cursor.before);
  const previous = history?.at(-2);
  if (previous) before.world = recoverRecordedDiscard(before.world, previous);
  const pending = resumePresentation({ ...save, presentation: { before, index: cursor.index, version: cursor.version } });
  if (pending) save.presentation = { before, ...readingPosition(pending) };
  // Nothing is left to read. A resumed reading keeps its recorded position, which can be earlier.
  else if (save.record) markReading(save.record, null);
  return save;
}
