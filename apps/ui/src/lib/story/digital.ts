import { opsObjectiveTemplate, pack, readingForPlayers, type ReadingEntry } from "@repo/game";
import { getCardArtUrl } from "./artManifest.generated.ts";
import { getReadingDisposition, normalizeReadingRef } from "./dispositions.ts";
import { getStoryBeat } from "./storyManifest.generated.ts";

const followThrough: Readonly<Record<string, string>> = {
  "legacy/01-01": "Create aliases",
  "legacy/01-05": "Answer together",
  "legacy/03-04": "Answer together",
  "legacy/04-01": "File a report",
  "legacy/05-07": "Answer together",
  "legacy/06-06": "Answer together",
  "legacy/07-05": "Answer together",
  "legacy/08-10": "File a report",
  "legacy/09-09": "Answer together",
  "operations/76": "Consider the offer",
};

const legacyTitles: Readonly<Record<string, string>> = {
  "legacy/00-05": "Coop’s notes",
  "legacy/03-06": "Psychological evaluation",
  "legacy/03-07": "March debrief",
  "legacy/06-07": "Psychological evaluation",
  "legacy/08-09": "Psychological evaluation",
  "legacy/09-11": "Relapse",
  "legacy/end-of-part-1": "End of part one",
  "legacy/end-of-legacy-deck": "End of the Legacy deck",
  "legacy/sealed-end-of-legacy-deck": "End of the Legacy deck",
};

export function legacyMonth(ref: string) {
  const month = pack.monthNames[Number(ref.match(/^legacy\/(?:sealed-)?(\d\d)-\d\d$/)?.[1])];
  if (!month) throw new Error(`No month for Legacy card ${ref}`);
  return month;
}

// Card codes belong to the printed deck. In play a Legacy reading goes by what it is.
export function readingTitle(entry: Pick<ReadingEntry, "kind" | "ref" | "title">) {
  if (entry.ref === "campaign/intro") return "Mission briefing";
  if (entry.kind !== "legacy") return entry.title;
  const ref = normalizeReadingRef(entry.ref);
  const stock = entry.title.match(/^Legacy Cards .+ \((.+)\)$/)?.[1];
  return legacyTitles[ref] ?? stock ?? `${legacyMonth(ref)} briefing`;
}

export function nextAction(ref: string) {
  return followThrough[normalizeReadingRef(ref)] ?? "Continue";
}

export const replacementObjectives = new Map(Object.values(pack.operationsArchive)
  .filter(card => /OBJECTIVE \dA/.test(card.text))
  .map(card => [`operations/${card.number}`, { card, objective: opsObjectiveTemplate(card.number) }]));

export function readingRestriction(ref: string) {
  const id = pack.restrictionByOps[Number(ref.slice("operations/".length))];
  return id ? pack.restrictionById[id] : undefined;
}

export function needsReading(entry: Pick<ReadingEntry, "kind" | "ref">, assessment = false) {
  const disposition = getReadingDisposition(entry.ref);
  if (disposition === "decoy" || entry.ref === "prologue-end") return false;
  if (disposition === "story") return true;
  if (entry.kind === "legacy") return assessment || entry.ref === "legacy/09-11";
  if (entry.kind === "operations") return replacementObjectives.has(entry.ref) || !!readingRestriction(entry.ref);
  return true;
}

const eventGrants = new Set(["legacy/01-06", ...pack.events.map(e => e.unlockedBy)]);

export function isEventGrant(ref: string) {
  return eventGrants.has(ref);
}

const pearlReturn = "You return to Novosibirsk. You can still infiltrate PEARL.";
const consequences: Readonly<Record<string, string>> = {
  "legacy/03-07": "Discretionary budget · Three uses. Each adds one extra Event during setup without spending funding.",
  "legacy/11-02": "Funding +2. All restrictions end.",
  "legacy/sealed-11-01": "You’re working with Sabik. Play it cool. All restrictions end.",
  "operations/81": "Three favors. Each lets the active player ignore one restriction for the rest of their turn.",
  "debrief/104": "You return to Mexico City.",
  "debrief/105": "Your passport gains a Chronic Infection. You can have more than one. No effect, for now.",
  "debrief/107": "You return to Novosibirsk. The Records Room holds information on Operation Lion’s Tooth.",
  "debrief/120": "Funding −1",
  "debrief/121": "Funding −1",
  "debrief/123": "You return to Leningrad.",
  "debrief/126": "Funding −1",
  "debrief/135": "Funding −1",
  "debrief/140": "Funding +2",
  "debrief/154": "Funding +1",
  "debrief/180": pearlReturn,
  "debrief/182": pearlReturn,
  "debrief/189": "When you leave the office, you find a note on your desk.",
  "debrief/192": "Everyone on this mission loses one cover on each of their aliases.",
  "debrief/200": "Funding +1",
  "debrief/209": "Funding −2",
  "debrief/225": "Each operative loses one cover on their current alias.",
  "debrief/231": "Every alias in every passport loses one cover.",
};

export function retiredCardCopy(ref: string, text: string) {
  return consequences[ref] ?? text.replace(/Destroy these 2 cards at the beginning of \w+\./, "").trim();
}

export function debriefCopy(entry: ReadingEntry, line?: number) {
  const flavor = pack.debriefArchive[Number(entry.ref.slice("debrief/".length))]!.flavor;
  return readingForPlayers({ ...entry, text: flavor }, line).text;
}

export function filedDebrief(entry: ReadingEntry) {
  return [debriefCopy(entry), consequences[entry.ref]].filter(Boolean).join("\n\n");
}

export function intelligenceClue(number: number) {
  if (number === 79) return getStoryBeat("operations/79").dialogue[0]!.text;
  const date = pack.operationsArchive[number]!.text.match(/^2\. DATE\n(.+)$/m)?.[1];
  if (!date) throw new Error(`Missing date on intelligence card ${number}`);
  return date;
}

const datedClues = new Map([77, 78, 80, 82].map(number => [pack.operationsArchive[number]!.id, intelligenceClue(number)]));

function debriefDetail(ref: string) {
  const entry = pack.debriefArchive[Number(ref.slice("debrief/".length))]!;
  const clue = entry.edges.find(edge => edge.type === "adds" && datedClues.has(edge.targetId));
  return clue ? `Intelligence · ${datedClues.get(clue.targetId)}` : consequences[ref];
}

type BriefingCopy = {
  title?: string;
  subtitle?: string;
  quote?: string;
  detail?: string;
  photo?: { src: string; caption: string };
  conversation?: boolean;
};

export function briefingCopy(entry: ReadingEntry, line: number, archived = false): BriefingCopy | undefined {
  const ref = normalizeReadingRef(entry.ref);
  const replacement = replacementObjectives.get(ref)?.objective;
  if (replacement) return { title: replacement.title, detail: replacement.description };
  if (entry.kind === "legacy" && getReadingDisposition(ref) === "auto-handled") {
    const title = legacyTitles[ref];
    if (ref === "legacy/09-11") return { title, detail: "Now in the player discard pile. On a draw or deal, each operative takes two Symptoms for every Chronic Infection on their passport." };
    if (["legacy/03-06", "legacy/06-07", "legacy/08-09"].includes(ref)) {
      return { title, detail: "The answers you filed determine the result. Restrictions carry over from one mission to the next." };
    }
    return;
  }
  if (ref === "campaign/intro") {
    const spoken = getStoryBeat(ref).dialogue[line]!;
    if (line === 0) {
      return {
        title: "You were chosen to serve.\nYou were willing to lead.",
        subtitle: "Mission briefing",
        quote: spoken.text,
      };
    }
    if (line === 3) {
      return {
        title: "Agent Charles Sabik",
        subtitle: "Personnel file",
        quote: archived ? spoken.text : undefined,
        photo: {
          src: getCardArtUrl("story", "sabik-1960-photo"),
          caption: "File photo: Charles Sabik, circa March 1960",
        },
      };
    }
    if (line === 4 && entry.month === 1) {
      const notes = "legacy/00-05";
      return {
        title: legacyTitles[notes], subtitle: "Intelligence file",
        quote: archived ? spoken.text : undefined, detail: pack.legacyArchive[notes]!.backFlavor,
      };
    }
    return { quote: spoken.text, conversation: true };
  }
  if (entry.kind !== "debrief" && entry.kind !== "legacy" && entry.kind !== "operations") return;
  if (getReadingDisposition(ref) !== "story") return;
  const dialogue = getStoryBeat(ref).dialogue;
  const spoken = dialogue[line]!;
  const detail = line === dialogue.length - 1
    ? (entry.kind === "debrief" ? debriefDetail(ref) : consequences[ref])
    : undefined;
  if (entry.kind === "debrief") return { quote: debriefCopy(entry, line), detail };
  if (entry.kind === "operations") {
    const card = pack.operationsArchive[Number(ref.slice("operations/".length))]!;
    return { quote: card.flavor || spoken.text, detail };
  }
  const card = pack.legacyArchive[ref]!;
  if (ref === "legacy/00-05") return { title: legacyTitles[ref], quote: spoken.text, detail: card.backFlavor };
  if (ref === "legacy/12-02" || ref === "legacy/sealed-12-02") return { quote: line ? card.backFlavor : card.frontFlavor };
  return { quote: spoken.text, detail, conversation: !detail && !!spoken.pose };
}
