import { BOX_GRANTS, type Affiliation, type BoxId, type ReadingEntry, type RuleId } from "@repo/game";

const specializations: Partial<Record<BoxId, Affiliation>> = {
  "0001": "allied", "0002": "soviet", "0007": "neutral",
};

// A complete rule stays on one sheet at both supported sizes. These boundaries are saved positions.
const breaks = new Set<RuleId>(["Z", "AA", "X", "Q", "W"]);

export function boxPlan(id: BoxId) {
  const affiliation = specializations[id];
  const occupations = affiliation === "soviet" || affiliation === "neutral";
  const reminders = id === "0004";
  const manual: RuleId[][] = [];
  if (id !== "0005") {
    for (const letter of BOX_GRANTS[id].rules) {
      if (!manual.length || breaks.has(letter)) manual.push([]);
      manual.at(-1)!.push(letter);
    }
  }
  const sheets = 1 + Number(occupations) + Number(reminders) + manual.length;
  return { affiliation, occupations, reminders, manual, sheets };
}

export function sheetCount(reading: ReadingEntry) {
  return reading.kind === "box" ? boxPlan(reading.ref.slice(4) as BoxId).sheets : 1;
}
