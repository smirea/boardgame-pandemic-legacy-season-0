export type ReadingDisposition = "story" | "auto-handled" | "decoy";

const LEGACY_DISPOSITIONS: Readonly<Record<string, ReadingDisposition>> = {
  // Prologue
  "legacy/00-01": "story",
  "legacy/00-02": "auto-handled",
  "legacy/00-03": "auto-handled",
  "legacy/00-04": "auto-handled",
  "legacy/00-05": "story",

  // January
  "legacy/01-01": "story",
  "legacy/01-02": "story",
  "legacy/01-03": "auto-handled",
  "legacy/01-04": "auto-handled",
  "legacy/01-05": "story",
  "legacy/01-06": "auto-handled",
  "legacy/01-07": "auto-handled",
  "legacy/01-08": "auto-handled",
  "legacy/01-09": "auto-handled",
  "legacy/01-10": "auto-handled",

  // February
  "legacy/02-01": "story",
  "legacy/02-02": "auto-handled",
  "legacy/02-03": "auto-handled",
  "legacy/02-04": "auto-handled",
  "legacy/02-05": "auto-handled",
  "legacy/02-06": "auto-handled",
  "legacy/02-07": "auto-handled",
  "legacy/02-08": "auto-handled",
  "legacy/02-09": "auto-handled",
  "legacy/02-10": "auto-handled",

  // March
  "legacy/03-01": "story",
  "legacy/03-02": "auto-handled",
  "legacy/03-03": "auto-handled",
  "legacy/03-04": "story",
  "legacy/03-05": "story",
  "legacy/03-06": "auto-handled",
  "legacy/03-07": "story",
  "legacy/03-08": "auto-handled",
  "legacy/03-09": "auto-handled",

  // April
  "legacy/04-01": "story",
  "legacy/04-02": "story",
  "legacy/04-03": "story",
  "legacy/04-04": "auto-handled",
  "legacy/04-05": "auto-handled",
  "legacy/04-06": "auto-handled",
  "legacy/04-07": "auto-handled",
  "legacy/04-08": "auto-handled",
  "legacy/04-09": "auto-handled",
  "legacy/04-10": "auto-handled",
  "legacy/04-11": "auto-handled",
  "legacy/04-12": "auto-handled",
  "legacy/04-13": "auto-handled",
  "legacy/04-14": "auto-handled",
  "legacy/04-15": "auto-handled",
  "legacy/04-16": "auto-handled",
  "legacy/04-17": "auto-handled",
  "legacy/04-18": "auto-handled",
  "legacy/04-19": "auto-handled",
  "legacy/04-20": "auto-handled",
  "legacy/04-21": "auto-handled",
  "legacy/04-22": "auto-handled",
  "legacy/04-23": "auto-handled",

  // May
  "legacy/05-01": "story",
  "legacy/05-02": "story",
  "legacy/05-03": "auto-handled",
  "legacy/05-04": "auto-handled",
  "legacy/05-05": "auto-handled",
  "legacy/05-06": "story",
  "legacy/05-07": "story",
  "legacy/05-08": "auto-handled",
  "legacy/05-09": "auto-handled",

  // June & Part 1 Divider
  "legacy/06-01": "story",
  "legacy/06-02": "story",
  "legacy/06-03": "auto-handled",
  "legacy/06-04": "auto-handled",
  "legacy/06-05": "auto-handled",
  "legacy/06-06": "story",
  "legacy/06-07": "auto-handled",
  "legacy/06-08": "auto-handled",
  "legacy/06-09": "auto-handled",
  "legacy/06-10": "auto-handled",
  "legacy/06-11": "auto-handled",
  "legacy/06-12": "auto-handled",
  "legacy/06-13": "auto-handled",
  "legacy/06-14": "auto-handled",
  "legacy/end-of-part-1": "auto-handled",

  // July
  "legacy/07-01": "story",
  "legacy/07-02": "auto-handled",
  "legacy/07-03": "auto-handled",
  "legacy/07-04": "auto-handled",
  "legacy/07-05": "story",
  "legacy/07-06": "auto-handled",
  "legacy/07-07": "auto-handled",

  // August
  "legacy/08-01": "story",
  "legacy/08-02": "auto-handled",
  "legacy/08-03": "auto-handled",
  "legacy/08-04": "auto-handled",
  "legacy/08-05": "auto-handled",
  "legacy/08-06": "auto-handled",
  "legacy/08-07": "auto-handled",
  "legacy/08-08": "auto-handled",
  "legacy/08-09": "auto-handled",
  "legacy/08-10": "story",
  "legacy/08-11": "auto-handled",

  // September
  "legacy/09-01": "story",
  "legacy/09-02": "story",
  "legacy/09-03": "auto-handled",
  "legacy/09-04": "auto-handled",
  "legacy/09-05": "auto-handled",
  "legacy/09-06": "auto-handled",
  "legacy/09-07": "auto-handled",
  "legacy/09-08": "auto-handled",
  "legacy/09-09": "story",
  "legacy/09-10": "auto-handled",
  "legacy/09-11": "auto-handled",
  "legacy/09-12": "auto-handled",
  "legacy/09-13": "auto-handled",

  // October
  "legacy/10-01": "story",
  "legacy/10-02": "auto-handled",
  "legacy/10-03": "auto-handled",
  "legacy/10-04": "auto-handled",
  "legacy/10-05": "story",
  "legacy/10-06": "story",

  // November (CIA Branch)
  "legacy/11-01": "story",
  "legacy/11-02": "story",
  "legacy/11-03": "story",
  "legacy/11-04": "auto-handled",
  "legacy/11-05": "auto-handled",
  "legacy/11-06": "auto-handled",
  "legacy/11-07": "auto-handled",

  // December (CIA Branch) & End Divider
  "legacy/12-01": "story",
  "legacy/12-02": "story",
  "legacy/12-03": "auto-handled",
  "legacy/12-04": "auto-handled",
  "legacy/12-05": "auto-handled",
  "legacy/12-06": "story",
  "legacy/12-07": "auto-handled",
  "legacy/12-08": "auto-handled",
  "legacy/end-of-legacy-deck": "auto-handled",

  // November & December (Sealed Box 0005 / Sabik Branch)
  "legacy/sealed-11-01": "story",
  "legacy/sealed-11-02": "story",
  "legacy/sealed-11-03": "story",
  "legacy/sealed-11-04": "story",
  "legacy/sealed-11-05": "story",
  "legacy/sealed-11-06": "auto-handled",
  "legacy/sealed-11-07": "auto-handled",
  "legacy/sealed-12-01": "story",
  "legacy/sealed-12-02": "story",
  "legacy/sealed-12-03": "story",
  "legacy/sealed-12-04": "auto-handled",
  "legacy/sealed-12-05": "auto-handled",
  "legacy/sealed-12-06": "story",
  "legacy/sealed-12-07": "auto-handled",
  "legacy/sealed-12-08": "auto-handled",
  "legacy/sealed-end-of-legacy-deck": "auto-handled",
};

const DEBRIEF_DISPOSITIONS: Readonly<Record<string, ReadingDisposition>> = Object.fromEntries(
  Array.from({ length: 153 }, (_, i) => {
    const num = 100 + i;
    return [`debrief/${num}`, num === 157 ? "decoy" : "story"] as const;
  }),
);

const OPERATIONS_DISPOSITIONS: Readonly<Record<string, ReadingDisposition>> = {
  // Restrictions (50-59): shown in Operations rail / HUD; evaluation debrief already delivers narrative
  "operations/50": "auto-handled",
  "operations/51": "auto-handled",
  "operations/52": "auto-handled",
  "operations/53": "auto-handled",
  "operations/54": "auto-handled",
  "operations/55": "auto-handled",
  "operations/56": "auto-handled",
  "operations/57": "auto-handled",
  "operations/58": "auto-handled",
  "operations/59": "auto-handled",

  // Field Reports (60-65): Jan/May/Aug Edited vs Full Truth
  "operations/60": "story",
  "operations/61": "story",
  "operations/62": "story",
  "operations/63": "story",
  "operations/64": "story",
  "operations/65": "story",

  // Attempt-2 replacement objectives (66-69)
  "operations/66": "auto-handled",
  "operations/67": "auto-handled",
  "operations/68": "auto-handled",
  "operations/69": "auto-handled",

  // Physical Infiltration Site map cards (70-75): rendered by InfiltrationBlueprint
  "operations/70": "auto-handled",
  "operations/71": "auto-handled",
  "operations/72": "auto-handled",
  "operations/73": "auto-handled",
  "operations/74": "auto-handled",
  "operations/75": "auto-handled",

  // Sabik Unmasking (76), Freight Bill clue (79), Help from Sabik dead-drop (81)
  "operations/76": "story",
  "operations/77": "auto-handled",
  "operations/78": "auto-handled",
  "operations/79": "story",
  "operations/80": "auto-handled",
  "operations/81": "story",
  "operations/82": "auto-handled",

  // Attempt-2 replacement objectives (83-89)
  "operations/83": "auto-handled",
  "operations/84": "auto-handled",
  "operations/85": "auto-handled",
  "operations/86": "auto-handled",
  "operations/87": "auto-handled",
  "operations/88": "auto-handled",
  "operations/89": "auto-handled",
};

const BOX_DISPOSITIONS: Readonly<Record<string, ReadingDisposition>> = {
  // Boxes 0001-0004 & 0006-0008 carry unique Coop/Morris briefing monologues not on the legacy cards.
  "box/0001": "story",
  "box/0002": "story",
  "box/0003": "story",
  "box/0004": "story",
  // Box 0005 is the sealed Sabik deck container (D242 + legacy/sealed-11-01 deliver the narrative).
  "box/0005": "auto-handled",
  "box/0006": "story",
  "box/0007": "story",
  "box/0008": "story",
};

const DOOR_DISPOSITIONS: Readonly<Record<string, ReadingDisposition>> = {
  // Asset, liability, sticker supply, reference, and rule doors: handled visually by engine/Vault/HUD.
  "door/11": "auto-handled",
  "door/12": "auto-handled",
  "door/13": "auto-handled",
  // Door 14 / 19 / 24: New Zealand briefcase mystery narrative & outcomes.
  "door/14": "story",
  "door/15": "auto-handled",
  "door/16": "auto-handled",
  "door/17": "auto-handled",
  "door/18": "auto-handled",
  "door/19": "story",
  "door/20": "auto-handled",
  "door/21": "auto-handled",
  "door/22": "auto-handled",
  "door/23": "auto-handled",
  "door/24": "story",
  "door/25": "auto-handled",
  "door/26": "auto-handled",
  "door/27": "auto-handled",
  "door/28": "auto-handled",
  "door/29": "auto-handled",
  "door/30": "auto-handled",
  "door/35": "auto-handled",
  "door/36": "auto-handled",
  "door/37": "auto-handled",
  "door/38": "auto-handled",
  "door/39": "auto-handled",
  "door/40": "auto-handled",
  "door/41": "auto-handled",
  "door/42": "auto-handled",
  "door/43": "auto-handled",
  "door/44": "auto-handled",
  "door/46": "auto-handled",
  "door/47": "auto-handled",
  "door/A": "auto-handled",
  "door/C": "auto-handled",
  "door/F": "auto-handled",
  "door/G": "auto-handled",
  "door/H": "auto-handled",
  "door/J": "auto-handled",
  "door/L": "auto-handled",
  "door/O": "auto-handled",
  "door/S": "auto-handled",
  "door/T": "auto-handled",
  "door/U": "auto-handled",
};

const PEARL_DOOR_DISPOSITIONS: Readonly<Record<string, ReadingDisposition>> = Object.fromEntries(
  Array.from({ length: 14 }, (_, i) => [`pearl/door-${i + 1}`, "auto-handled"] as const),
);

const ENGINE_SPECIAL_DISPOSITIONS: Readonly<Record<string, ReadingDisposition>> = {
  "campaign/intro": "auto-handled",
  "prologue-end": "auto-handled",
};

export const READING_DISPOSITIONS: Readonly<Record<string, ReadingDisposition>> = {
  ...LEGACY_DISPOSITIONS,
  ...DEBRIEF_DISPOSITIONS,
  ...OPERATIONS_DISPOSITIONS,
  ...BOX_DISPOSITIONS,
  ...DOOR_DISPOSITIONS,
  ...PEARL_DOOR_DISPOSITIONS,
  ...ENGINE_SPECIAL_DISPOSITIONS,
};

const writtenOnly = new Set([
  "door/14", "door/19", "door/24",
  "box/0001", "box/0002", "box/0003", "box/0004", "box/0006", "box/0007", "box/0008",
]);

export function isWrittenReading(ref: string): boolean {
  return writtenOnly.has(ref);
}

export function normalizeReadingRef(ref: string): string {
  const trimmed = ref.trim();
  if (Object.hasOwn(READING_DISPOSITIONS, trimmed)) return trimmed;
  const dMatch = /^[Dd](\d{3})$/.exec(trimmed);
  if (dMatch) return `debrief/${dMatch[1]}`;
  const opsMatch = /^[Oo]ps[\s/-]?(\d+)$/.exec(trimmed);
  if (opsMatch) return `operations/${opsMatch[1]}`;
  if (/^(?:sealed-)?\d{2}-\d{2}$/.test(trimmed)) return `legacy/${trimmed}`;
  return trimmed;
}

export function getReadingDisposition(ref: string): ReadingDisposition {
  const normalized = normalizeReadingRef(ref);
  const disposition = READING_DISPOSITIONS[normalized];
  if (!disposition || !Object.hasOwn(READING_DISPOSITIONS, normalized)) {
    throw new Error(`Unclassified campaign reading ref "${ref}" (normalized: "${normalized}")`);
  }
  return disposition;
}

export function isStoryReading(ref: string): boolean {
  return getReadingDisposition(ref) === "story";
}
