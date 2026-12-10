export type SymbolId =
  | "allied"
  | "neutral"
  | "soviet"
  | "agent"
  | "van-allied"
  | "van-neutral"
  | "van-soviet"
  | "safehouse"
  | "surveillance"
  | "target"
  | "cover"
  | "medusa"
  | "incident"
  | "outbreak"
  | "pursuit"
  | "satellite"
  | "action"
  | "debrief";

export type SymbolSpec = {
  id: SymbolId;
  label: string;
  group: "affiliation" | "board" | "hazard" | "campaign";
  tokenHint: string;
  meaning: string;
};

export const SYMBOLS: readonly SymbolSpec[] = [
  {
    id: "allied",
    label: "Allied",
    group: "affiliation",
    tokenHint: "--affiliation-allied",
    meaning: "Western Bloc territory, city card, passport, or team (compass-star medallion).",
  },
  {
    id: "neutral",
    label: "Neutral",
    group: "affiliation",
    tokenHint: "--affiliation-neutral",
    meaning: "Non-aligned territory, city card, passport, or team (globe medallion).",
  },
  {
    id: "soviet",
    label: "Soviet",
    group: "affiliation",
    tokenHint: "--affiliation-soviet",
    meaning: "Eastern Bloc territory, city card, passport, or team (hammer-and-sickle medallion).",
  },
  {
    id: "agent",
    label: "Enemy Agent",
    group: "board",
    tokenHint: "--signal-espionage",
    meaning: "Hostile operative in a city; a fourth triggers an Incident.",
  },
  {
    id: "van-allied",
    label: "Allied Team",
    group: "board",
    tokenHint: "--affiliation-allied",
    meaning: "Assembled Allied operational van deployed to acquire targets.",
  },
  {
    id: "van-neutral",
    label: "Neutral Team",
    group: "board",
    tokenHint: "--affiliation-neutral",
    meaning: "Assembled Neutral operational van deployed to acquire targets.",
  },
  {
    id: "van-soviet",
    label: "Soviet Team",
    group: "board",
    tokenHint: "--affiliation-soviet",
    meaning: "Assembled Soviet operational van deployed behind the Iron Curtain.",
  },
  {
    id: "safehouse",
    label: "Safehouse",
    group: "board",
    tokenHint: "--surface-manila",
    meaning: "Covert shelter enabling Identify Target, Assemble Team, and Change Alias.",
  },
  {
    id: "surveillance",
    label: "Surveillance",
    group: "hazard",
    tokenHint: "--signal-espionage",
    meaning: "Active watcher in a city; ending or starting under surveillance risks Cover.",
  },
  {
    id: "target",
    label: "Target",
    group: "campaign",
    tokenHint: "--signal-espionage",
    meaning: "Mission bullseye marking an Objective target city or asset.",
  },
  {
    id: "cover",
    label: "Cover Pip",
    group: "campaign",
    tokenHint: "--surface-cover-foil",
    meaning: "Metallic scratch-off foil pip protecting an active alias from burning.",
  },
  {
    id: "medusa",
    label: "MEDUSA Cube",
    group: "hazard",
    tokenHint: "--signal-medusa",
    meaning: "Biological pathogen cube introduced via Box 0001; fourth triggers an Outbreak.",
  },
  {
    id: "incident",
    label: "Incident",
    group: "hazard",
    tokenHint: "--signal-espionage",
    meaning: "Intelligence blowback marker placed when agents overflow a city.",
  },
  {
    id: "outbreak",
    label: "Outbreak",
    group: "hazard",
    tokenHint: "--signal-medusa",
    meaning: "Biological chain spread spilling MEDUSA cubes into adjacent cities.",
  },
  {
    id: "pursuit",
    label: "Pursuit",
    group: "hazard",
    tokenHint: "--signal-classified",
    meaning: "Hostile chase advancing toward the nearest Soviet border during Escalation.",
  },
  {
    id: "satellite",
    label: "Satellite",
    group: "hazard",
    tokenHint: "--signal-blueprint",
    meaning: "Orbital reconnaissance pass adding +1 Surveillance across an entire region.",
  },
  {
    id: "action",
    label: "Action Token",
    group: "board",
    tokenHint: "--signal-attention",
    meaning: "Bonus turn action chip unlocked via Box 0007.",
  },
  {
    id: "debrief",
    label: "Debrief Ref",
    group: "campaign",
    tokenHint: "--signal-classified",
    meaning: "Cross-reference into Debrief Book N4245.4 (e.g. D123, D182).",
  },
] as const;

export const SYMBOL_BY_ID: Record<SymbolId, SymbolSpec> = Object.fromEntries(
  SYMBOLS.map((spec) => [spec.id, spec]),
) as Record<SymbolId, SymbolSpec>;

export type RulesSegment =
  | { kind: "text"; text: string }
  | { kind: "symbol"; id: SymbolId }
  | { kind: "debrief"; code: string };

const TOKEN_RE = /\{(debrief:[A-Z]?\d+|[a-z-]+)\}/g;

const AUTO_TERM_RULES: readonly [RegExp, SymbolId][] = [
  [/\bAllied\b/, "allied"],
  [/\bNeutral\b/i, "neutral"],
  [/\bSoviet\b/, "soviet"],
  [/\bDisease cubes?\b/i, "medusa"],
  [/\bIncident tokens?\b/i, "incident"],
  [/\bAction tokens?\b/i, "action"],
  [/\bSatellites?\b/, "satellite"],
  [/\bSurveillance\b/, "surveillance"],
  [/\bsafehouses?\b/i, "safehouse"],
  [/\bagents?\b/i, "agent"],
  [/\bcover\b/i, "cover"],
];

const COMBINED_AUTO_RE =
  /\b(Debrief\s+\d{3}|D\d{3}|Allied|Neutral|Soviet|Disease cubes?|Incident tokens?|Action tokens?|Satellites?|Surveillance|safehouses?|agents?|cover)\b/gi;

function autoAnnotateText(text: string): RulesSegment[] {
  const out: RulesSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(COMBINED_AUTO_RE)) {
    const start = match.index ?? 0;
    const raw = match[0];
    // Never prefix CIA proper nouns ("Agent Sabik", "Agent Cooper") with the hostile Soviet agent silhouette.
    if (/^agent$/i.test(raw) && /^\s+(?:Sabik|Cooper|C\.\s*Sabik)/i.test(text.slice(start + raw.length))) {
      continue;
    }
    if (start > cursor) out.push({ kind: "text", text: text.slice(cursor, start) });
    const debriefMatch = /^(?:D(\d{3})|[Dd]ebrief\s+(\d{3}))$/.exec(raw);
    if (debriefMatch) {
      out.push({ kind: "debrief", code: `D${debriefMatch[1] ?? debriefMatch[2]}` });
    } else {
      const rule = AUTO_TERM_RULES.find(([re]) => re.test(raw));
      if (rule) {
        out.push({ kind: "symbol", id: rule[1] });
        out.push({ kind: "text", text: ` ${raw}` });
      } else {
        out.push({ kind: "text", text: raw });
      }
    }
    cursor = start + raw.length;
  }
  if (cursor < text.length) out.push({ kind: "text", text: text.slice(cursor) });
  return out;
}

/**
 * Parses `{allied}`, `{agent}`, `{debrief:D123}` markers inside rules or status copy.
 * When raw `@repo/game` rules prose contains no explicit `{...}` tokens, automatically pairs
 * canonical game nouns with their universal inline symbology glyphs.
 */
export function parseRulesCopy(source: string): RulesSegment[] {
  if (!source.includes("{")) {
    return autoAnnotateText(source);
  }
  const out: RulesSegment[] = [];
  let cursor = 0;
  for (const match of source.matchAll(TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > cursor) out.push({ kind: "text", text: source.slice(cursor, start) });
    const raw = match[1]!;
    if (raw.startsWith("debrief:")) {
      out.push({ kind: "debrief", code: raw.slice("debrief:".length) });
    } else if (raw in SYMBOL_BY_ID) {
      out.push({ kind: "symbol", id: raw as SymbolId });
    } else {
      out.push({ kind: "text", text: match[0] });
    }
    cursor = start + match[0].length;
  }
  if (cursor < source.length) out.push({ kind: "text", text: source.slice(cursor) });
  return out;
}
