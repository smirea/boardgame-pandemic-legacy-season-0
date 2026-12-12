import { pack } from "@repo/game";
import type { OriginalIndex, OriginalRecord } from "@repo/shared";

const artNames = {
  d80568: "Surveillance", "7cbf98": "Counter-surveillance", "26f2c9": "Permanent safehouse",
  "0dd49f": "Contamination", be1e83: "Pursuit", f4c70f: "Checkpoint", "95a9ca": "Satellite",
  "3e1ab3": "Action token", "16d1cc": "Exposed city", "93eda7": "Tunnel", "8a8f9c": "Chronic infection",
  e2bb5f: "Bug", f65d19: "Control center", a7754a: "Choose alias", "4f1efe": "Security tokens",
};
const liabilities = new Map([
  ["tile/256642", pack.liabilityById["recognized-region"]],
  ["tile/0767f7", pack.liabilityById.tracked],
  ["tile/702ea2", pack.liabilityById["cipher-decoded"]],
]);

export function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replaceAll("’", "'").replace(/\s+/g, " ").trim().toLowerCase();
}

export function assetUrl(file: string) {
  if (file.startsWith("media/")) return `/api/scans/${file.slice(6)}`;
  if (file.startsWith("source/rulebook-1j1ju.pdf#page=")) return `/api/debug/rulebook.pdf#${file.split("#")[1]}`;
  throw new Error(`Unknown archive asset ${file}`);
}

export function titleCase(value: string) {
  return value.replaceAll("-", " ").replace(/\b[a-z]/g, s => s.toUpperCase());
}

type Side = OriginalRecord["faces"][number];
export type Original = {
  id: string;
  family: string;
  kind: string;
  title: string;
  description: string;
  excerpts: Record<"content" | "description", string>;
  incoming: string[];
  files: string[];
  faces: Side[];
  source?: OriginalRecord;
  thumbnail?: string;
  text: Record<"all" | "description" | "content", string>;
};

function item(id: string, faces: Side[], description: string, incoming: string[], source?: OriginalRecord): Original {
  const family = source ? id.split("/")[0]! : "media";
  const kind = source?.kind ?? "image";
  const printed = source?.printedCode;
  const title = printed ? `${titleCase(family)} ${printed}` : id.replace(/^media\/(?:original|split)\//, "");
  const files = [...new Set([...faces.map(face => face.image), source?.mesh?.file].filter((f): f is string => !!f))];
  const thumbnail = files.find(file => /\.(jpg|png|webp)$/i.test(file));
  const excerpts = {
    content: faces.flatMap(f => [f.transcription, f.flavor && !f.transcription.includes(f.flavor) ? f.flavor : ""]).join(" ").replace(/\s+/g, " ").trim(),
    description: [description, ...faces.map(f => f.imageNote), ...source?.clarifications?.map(c => c.text) ?? []].join(" ").replace(/\s+/g, " ").trim(),
  };
  const content = normalize(excerpts.content);
  const details = normalize(excerpts.description);
  const all = normalize([
    title, id, kind, family, printed && `${family}/${printed}`, source?.censusKey, source?.sourceGuid,
    ...source?.provenance.guids ?? [], source?.marker, ...files, ...faces.map(f => f.id),
    ...incoming, ...source?.edges.flatMap(e => [e.label, e.targetId]) ?? [], details, content,
  ].join(" "));
  return { id, family, kind, title, incoming, description, faces, files, source, thumbnail, excerpts, text: { all, content, description: details } };
}

const compare = new Intl.Collator("en", { numeric: true }).compare;

export function catalog({ records, labels, media }: OriginalIndex) {
  const byId = new Map(records.map(r => [r.id, r]));
  if (byId.size !== records.length) throw new Error("Duplicate original component");
  const names = new Map<string, string>();
  for (const [guid, label] of Object.entries(artNames)) {
    const image = byId.get(`tile/${guid}`)?.faces[0]?.image;
    if (!image) throw new Error(`Missing tile for ${label}`);
    names.set(image, label);
  }
  const parents = new Map<string, string[]>();
  for (const row of records) {
    for (const { targetId } of row.edges) {
      if (!byId.has(targetId)) throw new Error(`Missing archive entry ${targetId}`);
      const group = parents.get(targetId) ?? [];
      if (!group.includes(row.id)) group.push(row.id);
      parents.set(targetId, group);
    }
  }

  const files = new Set(media);
  const loose = new Set(files);
  const entries = records.map(row => {
    const faces = [...row.faces];
    const diffuse = row.mesh?.diffuse;
    if (diffuse && !faces.some(f => f.image === diffuse)) {
      faces.push({ id: "diffuse", image: diffuse, role: "art", transcription: "", flavor: "" });
    }
    const notes = new Set<string>();
    const liability = liabilities.get(row.id);
    if (liability) notes.add(`${liability.name} · ${liability.text}`);
    for (const face of faces) {
      const name = face.image && names.get(face.image);
      if (name) notes.add(name);
    }
    for (const guid of row.provenance.guids ?? []) {
      const label = labels[guid];
      if (label?.name && label.name !== row.printedCode) notes.add(label.name);
      if (label?.description) notes.add(label.description);
    }
    if (row.provenance.note) notes.add(row.provenance.note);
    const entry = item(row.id, faces, [...notes].join("\n"), parents.get(row.id) ?? [], row);
    for (const file of entry.files) {
      assetUrl(file);
      if (file.startsWith("media/") && !files.has(file)) throw new Error(`Missing ${file} for ${row.id}`);
      loose.delete(file);
    }
    return entry;
  });
  entries.sort((a, b) => compare(a.family, b.family) || compare(a.title, b.title) || compare(a.id, b.id));
  for (const file of loose) {
    const split = file.match(/split\/(\w+)-(\d+)\.webp$/);
    const description = split ? `Card sheet ${split[1]} · cell ${split[2]}` : "Workshop artwork";
    if (!/\.(jpg|png|webp)$/i.test(file)) throw new Error(`Unclassified archive file ${file}`);
    entries.push(item(file, [{ id: "image", image: file, role: "art", transcription: "", flavor: "" }],
      description + "\nNo component references this image.", []));
  }
  const families = [...new Set(entries.map(e => e.family))];
  const kinds = [...new Set(entries.map(e => e.kind))].sort(compare);
  return { entries, kinds, families, count: records.length, media: media.length, loose: loose.size };
}

export async function loadCatalog() {
  const response = await fetch("/api/debug/originals");
  if (!response.ok) throw new Error(`Could not load the archive (${response.status}).`);
  return catalog(await response.json());
}
