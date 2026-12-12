export type PrintRecord = {
  id: string;
  kind: string;
  count: number;
  printedCode: string | null;
  provenance: { note: string };
  faces: { id: string; transcription: string; image: string }[];
  edges: { targetId: string }[];
};

export function printedSide(entry: PrintRecord, side: string) {
  const face = entry.faces.find((candidate) => candidate.id === side);
  if (!face?.image.startsWith("media/")) throw new Error(`Missing ${side} of ${entry.id}`);
  return { url: `/api/scans/${face.image.slice("media/".length)}`, text: face.transcription };
}
