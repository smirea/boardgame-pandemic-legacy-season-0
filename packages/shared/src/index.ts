export type StatusResponse = {
  ok: true;
  now: string;
};

export type OriginalRecord = {
  id: string;
  kind: string;
  censusKey: string;
  count: number;
  printedCode: string | null;
  sourceGuid: string | null;
  marker: string | null;
  provenance: { note: string; guids?: string[] };
  faces: {
    id: string;
    role: string;
    transcription: string;
    flavor: string;
    image: string | null;
    imageNote?: string;
  }[];
  edges: { targetId: string; type: string; label: string }[];
  mesh: { file: string; diffuse: string | null } | null;
  clarifications?: { authority: string; attribution: string; text: string }[];
};

export type OriginalIndex = {
  records: OriginalRecord[];
  labels: Record<string, { name: string; description: string }>;
  media: string[];
};
