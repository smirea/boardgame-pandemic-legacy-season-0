import { pack, type RuleId } from "@repo/game";
import rulebook from "../../../../../docs/game/rules/rulebook.md?raw";
import type { Campaign, Leaf } from "./documents.ts";

function print(text: string) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*`]/g, "")
    .replace(/^#+ /gm, "").replace(/^\|[-| ]+\|\n/gm, "").replace(/\n{3,}/g, "\n\n").trim();
}

function indexManual() {
  const sections: (Leaf & { rule?: RuleId })[] = [];
  let page = "";
  let title = "";
  let body: string[] = [];
  function flush() {
    const text = print(body.join("\n"));
    if (page && text) sections.push({ title, source: `Page ${page}`, text });
    body = [];
  }
  // The book includes an all-spoilers preface. Begin at the first printed page.
  const pages = rulebook.slice(rulebook.indexOf("<!-- page: 01 -->"))
    .replace(/<!-- clarification [\s\S]*?<!-- \/clarification -->/g, "")
    .replace(/<!-- sticker (\w+):[\s\S]*?<!-- \/sticker \1 -->/g, "@$1");
  for (const line of pages.split("\n")) {
    if (line.startsWith("<!-- page:")) {
      flush();
      page = line.slice(11, 13);
    } else if (line.startsWith("##")) {
      flush();
      title = line.replace(/^#+ /, "");
    } else if (line.startsWith("@")) {
      flush();
      const rule = line.slice(1) as RuleId;
      const item = pack.ruleByLetter[rule];
      if (!item) throw new Error(`Missing manual sticker ${rule}`);
      sections.push({ title: item.title, source: `Page ${page} · Rule ${rule}`, text: print(item.text), rule });
    } else if (line.startsWith("<!--")) {
      throw new Error(`Unexpected manual marker ${line}`);
    } else body.push(line);
  }
  flush();
  if (page !== "16" || Object.keys(pack.ruleByLetter).some(id => !sections.some(item => item.rule === id)))
    throw new Error("Missing manual page or sticker");
  return sections;
}
export const pages = indexManual();

type Note = (typeof pack.rulebookClarifications)[number];
function visibleNote(item: Note, c: Campaign, read: Set<string>): string | null {
  if (item.sticker && !c.rules.includes(item.sticker as RuleId)) return null;
  const text = item.text;
  // Several annotations span multiple unlocks, including notes outside sticker blocks.
  switch (item.id) {
    case "file-answers-permanent": return text.replace(/ \(such as [^)]+\)/, "");
    case "contacts-definition": return text.replace("Late-campaign instructions", "Instructions");
    case "cover-foil-tracks": return text.split(" All copies")[0]!;
    case "medical-conference-coordinator": return c.rules.includes("K") ? text : text.split(" Because")[0]!;
    case "rule-e-action-token-sources": return text.split(";")[0] + ".";
    case "rule-f-exposed-trials-only":
      return c.rules.includes("Y") ? text.split(" Destroy")[0]! : text.split("—")[0] + ".";
    case "rule-f-failed-debrief-stickers":
      return read.has("debrief/156") && read.has("debrief/100") && c.rules.includes("G") ? text : null;
    case "rule-h-red-army-doctor": return c.openedBoxes.includes("0002") ? text : null;
    case "rule-h-symptom-triggers":
      return !c.rules.includes("J") ? null : c.rules.includes("P") ? text : text.split(" (except")[0] + ".";
    case "identify-target-evasive-errata": return read.has("operations/54") ? text : null;
    case "identify-target-shortwave-radio": return c.openedDoors.includes("25") ? text : null;
    case "rule-l-disrupt-trial-single-action": {
      const current = text.replace(/^In February, April, June, and August, /, "");
      return c.rules.includes("F") ? current : current.split(";")[0] + ".";
    }
    case "rule-l-september-all-or-nothing":
      return read.has("legacy/09-03") ? text.replace(/ \(or prevent them [^)]+\)/, "") : null;
    case "rule-q-infiltration-actions-and-reset":
      return c.rules.includes("U") ? text : text.replace(", and (once unlocked) `Unlock Hatchway`", "");
    case "rule-r-september-pearl-records-room":
      return read.has("legacy/09-04") && c.pearlDoor41Placed && c.rules.includes("U") ? text : null;
    case "incidents-unlimited-chaining": return text.replace("Unlike disease Outbreaks (Rule Z), ", "");
    case "events-encoded-messages-no-symptoms": return read.has("legacy/01-08") && c.rules.includes("H") ? text : null;
    case "step-1-attempt-2-objective-setup": return text.split(";")[0] + ".";
    default: return text;
  }
}

type Citation = { authority: string; attribution: string; text: string; source: string };

function annotation(title: string, source: string, note: Citation, sources: readonly string[] = [note.source]): Leaf {
  return {
    title,
    source: `${source} · ${note.authority.replaceAll("-", " ")}`,
    text: `${print(note.text)}\n\n— ${note.attribution}`,
    links: sources.map(url => {
      const match = url.match(/^https:\/\/boardgamegeek.com\/thread\/\d+/);
      if (!match) throw new Error(`Unknown manual citation ${url}`);
      return match[0];
    }),
  };
}

export function manual(c: Campaign): Leaf[] {
  const read = new Set(c.readings.map(r => r.ref));
  const leaves: Leaf[] = pages.filter(item => !item.rule || c.rules.includes(item.rule));
  for (const note of pack.rulebookClarifications) {
    const text = visibleNote(note, c, read);
    if (!text) continue;
    leaves.push(annotation(note.section, `Page ${note.page}`, { ...note, text }, note.sources));
  }
  for (const [ref, records] of Object.entries(pack.recordClarifications)) {
    const known = ref === "operations/i36" ? read.has("operations/54") :
      ref === "alias/temporary-2" || ref === "tile/d9d393" ? c.rules.includes("K") :
      ref === "tile/a1a9f2" ? c.openedBoxes.includes("0002") :
      ref === "tile/db6091" ? c.openedDoors.includes("25") : read.has(ref);
    if (!known) continue;
    for (const note of records) {
      if (ref === "legacy/01-08" && !c.rules.includes("H")) continue;
      if (ref === "legacy/09-11" && !c.openedDoors.includes("43")) continue;
      const title = ref === "tile/d9d393" || ref === "alias/temporary-2" ? "Medical Conference Coordinator" :
        ref === "tile/a1a9f2" ? "Red Army Doctor" : ref === "tile/db6091" ? "Shortwave Radio" :
        ref === "operations/i36" ? "Operations 54" : ref.replace("/", " ");
      const text = ref === "legacy/09-03" ? note.text.replace(/ \(or prevent them [^)]+\)/, "") :
        ref === "debrief/100" ? note.text.replace(/; completed Debrief 203[^)]*/, "") :
        ref === "debrief/206" ? note.text.replace("Same copy-paste typo as Debrief 190: printed", "Printed") : note.text;
      leaves.push(annotation(title, "Correction", { ...note, text }));
    }
  }
  return leaves;
}
