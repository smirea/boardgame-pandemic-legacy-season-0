import { pack, type RuleId } from "@repo/game";
import rulebook from "../../../../../docs/game/rules/rulebook.md?raw";
import type { Campaign, Leaf } from "./documents.ts";

function print(text: string) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*`]/g, "")
    .replace(/ \((alias|tile)\/[^)]+\)/g, "").replace(/ \/ operations\/i\d+/g, "")
    .replace(/debrief\/(\d+)/g, "Debrief $1").replace(/legacy\/(\d+-\d+)/g, "Legacy $1")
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
    case "medical-conference-coordinator":
      if (!c.rules.includes("H")) return text.split(" Because")[0]!;
      return c.rules.includes("K") ? text : text.split(" and does not clear")[0] + ".";
    case "rule-e-action-token-sources": return text.split(";")[0] + ".";
    case "rule-f-exposed-trials-only":
      return c.rules.includes("Y") ? text.split(" Destroy")[0]! : text.split("—")[0] + ".";
    case "rule-f-failed-debrief-stickers": return null; // Each affected debrief has its own correction.
    case "rule-h-red-army-doctor": return c.openedBoxes.includes("0002") ? text : null;
    case "rule-h-symptom-triggers":
      return !c.rules.includes("J") ? null : c.rules.includes("P") ? text :
        text.replace("explicit exemptions: Rule P exiting an Infiltration site and ", "");
    case "identify-target-evasive-errata": return read.has("operations/54") ? text : null;
    case "identify-target-shortwave-radio": return c.openedDoors.includes("25") ? text : null;
    case "rule-l-disrupt-trial-single-action": {
      const current = text.replace(/^In February, April, June, and August, /, "");
      return c.rules.includes("F") ? current : current.split(";")[0] + ".";
    }
    case "rule-l-september-all-or-nothing":
      return read.has("legacy/09-03") ? text.replace(/ \(or prevent them [^)]+\)/, "") : null;
    case "rule-q-infiltration-actions-and-reset": {
      const example = c.openedBoxes.includes("0002") ? text : text.replace(" (such as retrieving a Soviet card from discard)", "");
      return c.rules.includes("U") ? example : example.replace(
        ", objective-specific room actions, and (once unlocked) `Unlock Hatchway`", " and objective-specific room actions");
    }
    case "rule-r-september-pearl-records-room": {
      if (!read.has("legacy/09-04")) return null;
      const room = c.pearlOpenedDoors.includes(8) ? text : text.replace(" (located under the same dossier tile as the Archive)", "");
      return c.rules.includes("U") ? room : room.split(" without vent")[0] + ".";
    }
    case "rule-v-get-out-from-any-room": return text.split(";")[0] + ".";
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
  const leaves: Leaf[] = [];
  for (const item of pages) {
    if (item.rule && !c.rules.includes(item.rule)) continue;
    const last = leaves.at(-1);
    if (last && last.title === item.title && last.source === item.source) {
      last.text += "\n\n" + item.text;
    } else leaves.push({ ...item });
  }
  for (const note of pack.rulebookClarifications) {
    const text = visibleNote(note, c, read);
    if (!text) continue;
    leaves.push(annotation(note.section, `Page ${note.page}`, { ...note, text }, note.sources));
  }
  for (const [ref, records] of Object.entries(pack.recordClarifications)) {
    // Occupation, asset, restriction and these two Legacy notes are printed with the applicable rule above.
    if (!read.has(ref) || ref === "legacy/01-08" || ref === "legacy/09-03") continue;
    for (const note of records) {
      if (ref === "legacy/09-11" && !c.openedDoors.includes("43")) continue;
      const title = print(ref);
      const text = ref === "debrief/100" ? note.text.replace(/; completed Debrief 203[^)]*/, "") :
        ref === "debrief/206" ? note.text.replace("Same copy-paste typo as Debrief 190: printed", "Printed") : note.text;
      leaves.push(annotation(title, "Correction", { ...note, text }));
    }
  }
  return leaves;
}
