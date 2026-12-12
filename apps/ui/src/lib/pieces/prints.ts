import { pack } from "@repo/game";
import index from "../../../../../docs/game/index.json";
import { printedSide, type PrintRecord } from "#lib/archive.ts";

const archive = Object.values(import.meta.glob<PrintRecord>(
  [
    "../../../../../docs/game/records/{box,door,dossier,overlay,pearl,sticker,sticker-sheet,team,tile,token}/*.json",
    "../../../../../docs/game/records/mod/incidents-*.json",
  ],
  { eager: true, import: "default" },
));
const byId = new Map(archive.map((entry) => [entry.id, entry]));
for (const { id } of index.records) {
  if (/^(box|door|dossier|overlay|pearl|sticker|sticker-sheet|team|tile|token)\//.test(id) && !byId.has(id)) {
    throw new Error(`Missing piece record ${id}`);
  }
}

const sources = new Map<string, string>();
for (const item of archive) {
  if (item.kind !== "box" && item.kind !== "door") continue;
  const name = item.kind === "box" ? `Box ${item.printedCode}` : `Door ${item.printedCode}`;
  for (const { targetId } of item.edges) {
    sources.set(targetId, name);
    if (targetId.startsWith("mod/incidents-")) {
      const bag = byId.get(targetId);
      if (!bag) throw new Error(`Missing incident bag ${targetId}`);
      for (const edge of bag.edges) sources.set(edge.targetId, name);
    }
  }
}

const families: Record<string, string> = {
  team: "Teams", token: "Tokens", overlay: "Overlays", dossier: "Dossier folios",
  sticker: "Stickers", "sticker-sheet": "Sticker sheets", tile: "Loose tiles",
};

// The archive calls these scans “Unclassified tile”. Match the art so identical copies in
// other compartments get the same name without treating their supplies as interchangeable.
const artwork = new Map<string, string>();
for (const [guid, label] of Object.entries({
  d80568: "Surveillance", "7cbf98": "Counter-surveillance", "26f2c9": "Permanent safehouse",
  "0dd49f": "Contamination", be1e83: "Pursuit", f4c70f: "Checkpoint", "95a9ca": "Satellite",
  "3e1ab3": "Action token", "16d1cc": "Exposed city", "93eda7": "Tunnel", "8a8f9c": "Chronic infection",
  e2bb5f: "Bug", f65d19: "Control center", a7754a: "Choose alias", "4f1efe": "Security tokens",
})) {
  const record = byId.get(`tile/${guid}`);
  if (!record) throw new Error(`Missing piece artwork ${guid}`);
  artwork.set(printedSide(record, "front").url, label);
}

const liabilities = new Map([
  ["tile/256642", pack.liabilityById["recognized-region"]],
  ["tile/0767f7", pack.liabilityById.tracked],
  ["tile/702ea2", pack.liabilityById["cipher-decoded"]],
]);

export type PiecePrint = {
  id: string;
  url: string;
  text: string;
  label: string;
  count: number;
  records: string[];
};

const groups = new Map<string, Map<string, PiecePrint>>();
for (const entry of archive) {
  if (entry.kind === "box" || entry.kind === "mesh" || entry.id === "token/agent") continue;
  if (entry.kind === "door" && entry.id !== "door/47" && !entry.faces.length) continue;
  const family = entry.id.split("/")[0]!;
  const source = sources.get(entry.id) ?? families[family];
  if (!source) throw new Error(`Unknown piece source for ${entry.id}`);
  const group = groups.get(source) ?? new Map<string, PiecePrint>();
  groups.set(source, group);
  const side = entry.faces.some((face) => face.id === "diffuse") ? "diffuse" : "front";
  const face = printedSide(entry, side);
  const liability = liabilities.get(entry.id);
  const text = liability ? `${liability.name}\n${liability.text}` : face.text;
  const key = face.url + "\n" + text.replaceAll("’", "'").replace(/\s+/g, " ");
  const existing = group.get(key);
  if (existing) {
    existing.records.push(entry.id);
    existing.count += entry.count;
    continue;
  }
  const title = text.split(/[\n:]/)[0]!;
  const label = artwork.get(face.url) ?? liability?.name ??
    (family === "tile" ? (title || entry.id) : entry.provenance.note.split(".")[0]!);
  group.set(key, { id: entry.id, url: face.url, label, text, count: entry.count, records: [entry.id] });
}

const compare = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
export const printGroups = Array.from(groups, ([title, entries]) => ({
  title,
  prints: Array.from(entries.values()).sort((a, b) => compare(a.id, b.id)),
})).sort((a, b) => compare(a.title, b.title));
