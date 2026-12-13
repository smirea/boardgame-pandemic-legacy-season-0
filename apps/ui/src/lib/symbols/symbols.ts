import { TRACED_ICONS, type TracedIconId } from "./tracedIcons.generated.ts";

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

export type ExtendedSymbolId =
  | "checkpoint"
  | "control-center"
  | "exposed"
  | "contaminated"
  | "tunnel"
  | "bug"
  | "briefcase"
  | "action-token"
  | "chronic-infection"
  | "quarantine"
  | "relapse";

export type AnySymbolId = SymbolId | ExtendedSymbolId;

export type FieldSymbolId = AnySymbolId | "map" | "player-card" | "threat-card";

export type SymbolSpec<TId extends string = SymbolId> = {
  id: TId;
  tracedIcon: TracedIconId;
  label: string;
  group: "affiliation" | "board" | "hazard" | "campaign";
  tokenHint: string;
  meaning: string;
};

export const SYMBOLS: readonly SymbolSpec<SymbolId>[] = [
  { id: "allied", tracedIcon: "allied", label: "Allied", group: "affiliation", tokenHint: "--affiliation-allied", meaning: "Western Bloc city, passport, or team." },
  { id: "neutral", tracedIcon: "neutral", label: "Neutral", group: "affiliation", tokenHint: "--affiliation-neutral", meaning: "Non-aligned city, passport, or team." },
  { id: "soviet", tracedIcon: "soviet", label: "Soviet", group: "affiliation", tokenHint: "--affiliation-soviet", meaning: "Eastern Bloc city, passport, or team." },
  { id: "agent", tracedIcon: "agent", label: "Enemy Agent", group: "board", tokenHint: "--signal-espionage", meaning: "4th agent in a city triggers an Incident." },
  { id: "van-allied", tracedIcon: "van", label: "Allied Team", group: "board", tokenHint: "--affiliation-allied", meaning: "Allied team van for acquiring targets." },
  { id: "van-neutral", tracedIcon: "van", label: "Neutral Team", group: "board", tokenHint: "--affiliation-neutral", meaning: "Neutral team van for acquiring targets." },
  { id: "van-soviet", tracedIcon: "van", label: "Soviet Team", group: "board", tokenHint: "--affiliation-soviet", meaning: "Soviet team van for acquiring targets." },
  { id: "safehouse", tracedIcon: "safehouse", label: "Safehouse", group: "board", tokenHint: "--surface-manila", meaning: "Enables Identify Target, Assemble Team, and Change Alias." },
  { id: "surveillance", tracedIcon: "surveillance", label: "Surveillance", group: "hazard", tokenHint: "--signal-espionage", meaning: "At the start of your turn, lose one cover per surveillance symbol unless there is a safehouse in your city." },
  { id: "target", tracedIcon: "target", label: "Target", group: "campaign", tokenHint: "--signal-espionage", meaning: "Marks an Objective target city or asset." },
  { id: "cover", tracedIcon: "cover", label: "Cover Pip", group: "campaign", tokenHint: "--surface-cover-foil", meaning: "Scratch-off foil protecting an active alias." },
  { id: "medusa", tracedIcon: "medusa", label: "MEDUSA Cube", group: "hazard", tokenHint: "--signal-medusa", meaning: "4th cube in a city triggers an Outbreak." },
  { id: "incident", tracedIcon: "incident", label: "Incident", group: "hazard", tokenHint: "--signal-espionage", meaning: "Placed when enemy agents overflow a city." },
  { id: "outbreak", tracedIcon: "outbreak", label: "Outbreak", group: "hazard", tokenHint: "--signal-medusa", meaning: "Spreads MEDUSA cubes to connected cities." },
  { id: "pursuit", tracedIcon: "pursuit", label: "Pursuit", group: "hazard", tokenHint: "--signal-classified", meaning: "Move a team into the city or assemble one there. A team matching the city’s affiliation clears the token immediately. On Escalation, Pursuit spreads one step. Checkpoints block routes and active teams protect their cities." },
  { id: "satellite", tracedIcon: "satellite", label: "Satellite", group: "hazard", tokenHint: "--signal-blueprint", meaning: "Adds 1 surveillance in each city of its region, up to 3 per city." },
  { id: "action", tracedIcon: "action", label: "Action", group: "board", tokenHint: "--signal-attention", meaning: "One action during the Do Actions step of your turn." },
  { id: "debrief", tracedIcon: "debrief", label: "Debrief Ref", group: "campaign", tokenHint: "--signal-classified", meaning: "A numbered entry in the Debrief Book, such as D123." },
] as const;

export const EXTENDED_SYMBOLS: readonly SymbolSpec<ExtendedSymbolId>[] = [
  { id: "checkpoint", tracedIcon: "checkpoint", label: "Checkpoint", group: "board", tokenHint: "--signal-espionage", meaning: "Blocks Pursuit movement along a route (Box 0004)." },
  { id: "control-center", tracedIcon: "control-center", label: "Control Center", group: "hazard", tokenHint: "--affiliation-soviet", meaning: "A region with a Control Center can receive a Satellite card during setup." },
  { id: "exposed", tracedIcon: "exposed", label: "Exposed", group: "hazard", tokenHint: "--signal-medusa", meaning: "City exposed to MEDUSA human trials." },
  { id: "contaminated", tracedIcon: "contaminated", label: "Contaminated", group: "hazard", tokenHint: "--signal-medusa", meaning: "Entering a contaminated city gives you one Symptom card in addition to any from Disease cubes." },
  { id: "tunnel", tracedIcon: "tunnel", label: "Tunnel", group: "campaign", tokenHint: "--signal-blueprint", meaning: "Unlocks a sealed PEARL Compound hatchway." },
  { id: "bug", tracedIcon: "bug", label: "Listening Bug", group: "board", tokenHint: "--signal-classified", meaning: "A bugged Control Center lets you disable the region’s satellite." },
  { id: "briefcase", tracedIcon: "briefcase", label: "Briefcase", group: "campaign", tokenHint: "--signal-classified", meaning: "Black briefcase marked with the New Zealand flag (Door 14)." },
  { id: "action-token", tracedIcon: "action-token", label: "Action Token", group: "board", tokenHint: "--signal-attention", meaning: "Spendable bonus action coin (Box 0007)." },
  { id: "chronic-infection", tracedIcon: "chronic-infection", label: "Chronic Infection", group: "hazard", tokenHint: "--signal-medusa", meaning: "Permanent MEDUSA exposure on agent passport (D105)." },
  { id: "quarantine", tracedIcon: "quarantine", label: "Quarantine", group: "board", tokenHint: "--signal-medusa", meaning: "After a successful quarantine, destroy the city’s Infection card and remove or cross out its Exposed City sticker." },
  { id: "relapse", tracedIcon: "relapse", label: "Relapse", group: "hazard", tokenHint: "--signal-medusa", meaning: "Each player takes two Symptom cards per Chronic Infection sticker on their passport (09-11)." },
] as const;

export const ALL_SYMBOLS: readonly SymbolSpec<AnySymbolId>[] = [
  ...SYMBOLS,
  ...EXTENDED_SYMBOLS,
] as const;

for (const { id, tracedIcon } of ALL_SYMBOLS) {
  if (!TRACED_ICONS[tracedIcon]?.d.trim()) throw new Error(`Missing glyph ${tracedIcon} for symbol ${id}`);
}

export const SYMBOL_BY_ID: Record<SymbolId, SymbolSpec<SymbolId>> = Object.fromEntries(
  SYMBOLS.map((spec) => [spec.id, spec]),
) as Record<SymbolId, SymbolSpec<SymbolId>>;

export const EXTENDED_SYMBOL_BY_ID: Record<ExtendedSymbolId, SymbolSpec<ExtendedSymbolId>> =
  Object.fromEntries(EXTENDED_SYMBOLS.map((spec) => [spec.id, spec])) as Record<
    ExtendedSymbolId,
    SymbolSpec<ExtendedSymbolId>
  >;

export const ALL_SYMBOL_BY_ID: Record<AnySymbolId, SymbolSpec<AnySymbolId>> = Object.fromEntries(
  ALL_SYMBOLS.map((spec) => [spec.id, spec]),
) as Record<AnySymbolId, SymbolSpec<AnySymbolId>>;

export const TRACED_ICON_BY_SYMBOL: Record<AnySymbolId, TracedIconId> = Object.fromEntries(
  ALL_SYMBOLS.map((spec) => [spec.id, spec.tracedIcon]),
) as Record<AnySymbolId, TracedIconId>;

export type RulesSegment =
  | { kind: "text"; text: string }
  | { kind: "symbol"; id: AnySymbolId }
  | { kind: "debrief"; code: string };

const TOKEN_RE = /\{(debrief:[A-Z]?\d+|[a-z-]+)\}/g;

const AUTO_TERM_RULES: readonly [RegExp, AnySymbolId][] = [
  [/\bAllied\b/, "allied"],
  [/\bNeutral\b/i, "neutral"],
  [/\bSoviet\b/, "soviet"],
  [/\bDisease cubes?\b/i, "medusa"],
  [/\bIncident tokens?\b/i, "incident"],
  [/\bAction tokens?\b/i, "action-token"],
  [/\bSatellites?\b/, "satellite"],
  [/\bSurveillance\b/, "surveillance"],
  [/\bsafehouses?\b/i, "safehouse"],
  [/\bagents?\b/i, "agent"],
  [/\bcover\b/i, "cover"],
];

const COMBINED_AUTO_RE =
  /\b(Debrief\s+\d{3}|D\d{3}|Allied|Neutral|Soviet|Disease cubes?|Incident tokens?|Action tokens?|Satellites?|Surveillance|safehouses?|agents?|cover)\b/gi;

function autoAnnotateText(text: string, symbols: boolean): RulesSegment[] {
  const out: RulesSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(symbols ? COMBINED_AUTO_RE : /\b(?:Debrief\s+\d{3}|D\d{3})\b/gi)) {
    const start = match.index ?? 0;
    const raw = match[0];
    if (/^agents?$/i.test(raw)) {
      const before = text.slice(0, start);
      const after = text.slice(start + raw.length);
      if (/^agent$/i.test(raw) && /^\s+(?:passport\b|Sabik|Cooper|(?:C\.|Charles)\s+Sabik)/i.test(after)) continue;
      // A briefing can address the operatives and mention Soviet agents in the same passage.
      if (/\b(?:field|full|junior|dedicated|loyal|my|(?:every|for) new)\s+$/i.test(before)) continue;
      if (/\b(?:hello|welcome|greetings|probationary period,|(?:development|further|improvement) as)\s+$/i.test(before)) continue;
      if (/\bnot every\s+$/i.test(before) && /^\s+is as trustworthy\b/i.test(after)) continue;
      if (/^(?:: it['’]s time to head out| assigned to the MEDUSA operation| within this organization)\b/i.test(after)) continue;
    }
    if (/^cover$/i.test(raw) && (/\b(?:front|back|passport|book)\s+$/i.test(text.slice(0, start)) ||
      /^\s+of (?:their|your|the|a) passport\b/i.test(text.slice(start + raw.length)))) continue;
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
export function parseRulesCopy(source: string, symbols = true): RulesSegment[] {
  if (!source.includes("{")) {
    return autoAnnotateText(source, symbols);
  }
  const out: RulesSegment[] = [];
  let cursor = 0;
  for (const match of source.matchAll(TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > cursor) out.push({ kind: "text", text: source.slice(cursor, start) });
    const raw = match[1]!;
    if (raw.startsWith("debrief:")) {
      out.push({ kind: "debrief", code: raw.slice("debrief:".length) });
    } else if (Object.hasOwn(ALL_SYMBOL_BY_ID, raw)) {
      out.push({ kind: "symbol", id: raw as AnySymbolId });
    } else {
      out.push({ kind: "text", text: match[0] });
    }
    cursor = start + match[0].length;
  }
  if (cursor < source.length) out.push({ kind: "text", text: source.slice(cursor) });
  return out;
}
