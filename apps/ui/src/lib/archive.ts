import type { OriginalRecord } from "@repo/shared";

export type PrintRecord = OriginalRecord;

export function printedSide(entry: PrintRecord, side: string) {
  const face = entry.faces.find(candidate => candidate.id === side);
  if (!face) throw new Error(`Missing ${side} of ${entry.id}`);
  return { text: face.transcription };
}
