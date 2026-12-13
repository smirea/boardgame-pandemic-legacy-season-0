import { isRoomDiscovered, pack, type PlayerView, type RuleId } from "@repo/game";
import { referenceForSeat } from "#lib/cards/catalog.ts";
import { readingTitle } from "#lib/story/digital.ts";
import { referenceOwner } from "#lib/game/orders.ts";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import rulebook from "../../../../../docs/game/rules/rulebook.md?raw";
import type { Campaign, Leaf } from "./documents.ts";

function printTable(table: string) {
  const [heading, , ...rows] = table.trim().split("\n");
  return rows.map(row => {
    const cells = row.slice(1, -1).split("|").map(cell => cell.trim());
    if (heading === "| Players | Cards |" && cells.length === 2) return `${cells[0]} players · ${cells[1]} cards each`;
    if (heading === "| Failed objectives | Evaluation | Funding | Your next game |" && cells.length === 4) {
      const [failed, result, change, next] = cells;
      return `${failed} failed ${failed === "1" ? "objective" : "objectives"} · ${result} · Funding ${change}\n${next}`;
    }
    throw new Error(`Unknown manual table: ${heading}`);
  }).join("\n");
}

function print(text: string) {
  return text.replace(/<!--[\s\S]*?-->/g, "")
    .replace(", verified against docs/game archive", "")
    .replace(/^\|.+\|(?:\n\|.+\|)+/gm, printTable)
    .replace(/^The book prints this inventory\..*|^Listen to the briefing read aloud on the Z-Man Games website:.*$/gm, "")
    .replace("Campaign materials, which the book says not to open or examine until instructed:", "Keep these campaign materials sealed until instructed.")
    .replace("the crosshair icons on the board", "the eye symbols on the map")
    .replace("The calendar sheet itself:", "Evaluation and funding")
    .replace("The setup pages print the board. Across the top of that diagram:", "At the top of the board you’ll find")
    .replace(/ The city, connection, and allegiance list [^.]+`board\.md`\./, " The map shows each city’s connections and affiliation.")
    .replace("The board also prints", "The board also shows")
    .replace("Game End area, as printed on the board:", "Game End area")
    .replace(/^(.*?) reminder printed on the board[.:] (\w)/gm, (_, heading, first) => heading + "\n" + first.toUpperCase())
    .replace("The book shows a door marked", "For example, a door may be marked")
    .replace("Playtesters named in the book:", "Playtesters:")
    .replace("The example printed in the book is", "For example,")
    .replace(/ to the right(?=\)|\.)/g, "")
    .replace(/^- /gm, "• ").replace(/ \((AA|X)\)$/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*`]/g, "")
    .replace(/ \((?:alias|tile|legacy|duplicating legacy)\/[^)]+\)/g, "").replace(/ \/ operations\/i\d+/g, "")
    .replace(/debrief\/(\d+)/g, "Debrief $1")
    .replace(/^#+ /gm, "").replace(/\n{3,}/g, "\n\n").trim();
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
      title = print(line);
    } else if (line.startsWith("@")) {
      flush();
      const rule = line.slice(1) as RuleId;
      const item = pack.ruleByLetter[rule];
      if (!item) throw new Error(`Missing manual sticker ${rule}`);
      const text = rule === "F"
        ? "Place an Exposed City sticker on each affected city.\n\nThe city’s name appears on a blank Infection card. The card goes into the Game End area."
        : print(item.text);
      sections.push({ title: item.title, source: `Page ${page} · Rule ${rule}`, text, rule });
    } else if (line.startsWith("<!--")) {
      throw new Error(`Unexpected manual marker ${line}`);
    } else body.push(line);
  }
  flush();
  if (page !== "16" || new Set(sections.map(item => item.source.split(" · ")[0])).size !== 16 ||
    Object.keys(pack.ruleByLetter).some(id => !sections.some(item => item.rule === id)))
    throw new Error("Missing manual page or sticker");
  return sections;
}
export const pages = indexManual();

type Note = (typeof pack.rulebookClarifications)[number];

function retrySetup(text: string, read: Set<string>) {
  const both = ["debrief/227", "debrief/116", "debrief/212", "debrief/220"].some(ref => read.has(ref));
  const trial = both || read.has("debrief/163");
  const center = both || read.has("debrief/177") || read.has("debrief/108");
  if (trial && center) return text;
  const general = text.split(";")[0] + ".";
  if (!trial && !center) return general;
  if (trial) return general + " Debrief 163 replaced Disrupt the First Trial for the second half of February.";
  const number = read.has("debrief/177") ? 177 : 108;
  return general + ` Debrief ${number} called for replacing Bug Control Center if it failed.`;
}

function visibleNote(item: Note, c: Campaign, read: Set<string>): string | null {
  if (item.id === "rule-b-late-february-delay" && !c.rules.includes("B")) {
    return c.rules.includes("F") && c.month === 2 ? item.text.split("—")[0] + "." : null;
  }
  if (item.sticker && !c.rules.includes(item.sticker as RuleId)) return null;
  const text = item.text;
  // Several annotations span multiple unlocks, including notes outside sticker blocks.
  switch (item.id) {
    case "file-answers-permanent": return text.replace(/ \(such as [^)]+\)/, "");
    case "contacts-definition": return text.replace("Late-campaign instructions", "Instructions");
    case "cover-foil-tracks": return text.split(" All copies")[0]!;
    case "medical-conference-coordinator":
      if (!c.rules.includes("J")) return text.split(" Because")[0]!;
      return c.rules.includes("K") ? text : text.split(" and does not clear")[0] + ".";
    case "rule-e-action-token-sources":
      return isRoomDiscovered(c, "pearl", "pearl-records-room") ? text : text.split(";")[0] + ".";
    case "rule-f-exposed-trials-only": {
      const exposed = c.rules.includes("Y") ? text.split(" Destroy")[0]! : text.split("—")[0] + ".";
      return read.has("legacy/02-05") ? exposed + " Destroy unused blank Infection cards as instructed." : exposed;
    }
    case "rule-f-failed-debrief-stickers": return null; // Each affected debrief has its own correction.
    case "rule-h-red-army-doctor": return c.openedBoxes.includes("0002") ? text : null;
    case "rule-h-symptom-triggers":
      return !c.rules.includes("J") ? null : c.rules.includes("P") ? text :
        text.replace("explicit exemptions: Rule P exiting an Infiltration site and ", "");
    case "identify-target-evasive-errata": return read.has("operations/54") ? text : null;
    case "identify-target-shortwave-radio": return c.openedDoors.includes("25") ? text : null;
    case "rule-l-disrupt-trial-single-action": {
      const current = read.has("legacy/09-03") ? text : text.replace(/^In February, April, June, and August, /, "");
      return c.rules.includes("F") ? current : current.split(";")[0] + ".";
    }
    case "rule-l-september-all-or-nothing":
      if (!read.has("legacy/09-03")) return null;
      return isRoomDiscovered(c, "pearl", "pearl-loading-dock") ? text : text.replace(" via PEARL's Loading Dock", "");
    case "rule-q-infiltration-actions-and-reset": {
      const example = c.openedBoxes.includes("0002") ? text : text.replace(" (such as retrieving a Soviet card from discard)", "");
      return c.rules.includes("U") ? example : example.replace(
        ", objective-specific room actions, and (once unlocked) `Unlock Hatchway`", " and objective-specific room actions");
    }
    case "rule-r-september-pearl-records-room": {
      if (!read.has("legacy/09-04")) return null;
      const room = isRoomDiscovered(c, "pearl", "pearl-archives") ? text : text.replace(" (located under the same dossier tile as the Archive)", "");
      return c.rules.includes("U") ? room : room.split(" without vent")[0] + ".";
    }
    case "rule-v-get-out-from-any-room": return c.rules.includes("R") ? text : text.split(";")[0] + ".";
    case "escalation-step-2-existing-agents":
      return read.has("legacy/02-10") ? text : text.replace(/ or moving an Incident token[^)]+/, "");
    case "incidents-unlimited-chaining": return c.rules.includes("Z") ? text : text.replace("Unlike disease Outbreaks (Rule Z), ", "");
    case "events-encoded-messages-no-symptoms":
      if (!read.has("legacy/01-08")) return null;
      return c.rules.includes("H") ? text : text.split(", **but")[0] + ".";
    case "step-1-attempt-2-objective-setup":
      return retrySetup(text, read);
    default: return text;
  }
}

type Citation = { authority: string; attribution: string; source: string; sources?: readonly string[] };

function annotation(title: string, source: string, note: Citation, text: string, scored: boolean): Leaf {
  return {
    title,
    source: `${source} · ${note.authority.replaceAll("-", " ")}`,
    text: `${print(text)}\n\n— ${print(note.attribution)}`,
    // Even a starting rule can cite a thread discussing the entire campaign.
    links: (scored ? note.sources ?? [note.source] : []).map(url => {
      const match = url.match(/^https:\/\/boardgamegeek.com\/thread\/\d+/);
      if (!match) throw new Error(`Unknown manual citation ${url}`);
      return match[0];
    }),
  };
}

export function manual(view: PlayerView): Leaf[] {
  const c = view.campaign;
  const scored = c.finalScore !== null;
  const read = new Set(c.readings.map(r => r.ref));
  const leaves: Leaf[] = [];
  const references = view.table.seats.map(({ seat }) => ({
    seat,
    card: referenceForSeat(passportForSeat(view, seat), c),
    owner: referenceOwner(view, seat),
  }));
  const primary = references.find(item => item.seat === view.viewerSeat) ?? references[0];
  if (primary) leaves.push({
    id: "actions", source: "Reference card", title: "Actions", references,
    card: primary.card, text: primary.card.text,
  });
  for (const [position, item] of pages.entries()) {
    if (item.rule && !c.rules.includes(item.rule)) continue;
    let text = item.text;
    if (!read.has("legacy/00-03")) text = text.replace(/ Prologue example: for the .+$/m, "");
    if (!read.has("legacy/00-04")) text = text.replace(/^Prologue example: to complete .+\n\n/m, "");
    const last = leaves.at(-1);
    if (last && last.title === item.title && last.source === item.source) {
      last.text += "\n\n" + text;
    } else leaves.push({ ...item, id: String(position), text });
  }
  for (const note of pack.rulebookClarifications) {
    const text = visibleNote(note, c, read);
    if (!text) continue;
    const title = note.sticker === "B" && !c.rules.includes("B") ? "Late February setup" : note.section;
    const source = `Page ${String(note.page).padStart(2, "0")}`;
    leaves.push({ ...annotation(title, source, note, text, scored), id: note.id });
  }
  for (const [ref, records] of Object.entries(pack.recordClarifications)) {
    // Occupation, asset, restriction and these two Legacy notes are printed with the applicable rule above.
    if (!read.has(ref) || !/^(legacy|debrief)\//.test(ref) || ref === "legacy/01-08" || ref === "legacy/09-03") continue;
    for (const note of records) {
      if (ref === "legacy/09-11" && !c.openedDoors.includes("43")) continue;
      const title = ref.startsWith("legacy/") ? readingTitle(c.readings.find(r => r.ref === ref)!) : print(ref);
      const text = ref === "legacy/09-11" && !scored ? note.text.replace(/^.*?September\. /, "") :
        ref === "debrief/230" && !scored ?
        "Debrief 230 omits a cleanup instruction. You may destroy the three unused Starting Intensity 3 Infection cards." :
        ref === "debrief/156" ? note.text.replace(", matching the completed-trial debrief", "") :
        ref === "debrief/100" ? note.text.replace(/; completed Debrief 203[^)]*/, "") :
        ref === "debrief/206" ? note.text.replace("Same copy-paste typo as Debrief 190: printed", "Printed") : note.text;
      leaves.push(annotation(title, "Correction", note, text, scored));
    }
  }
  return leaves;
}
