import type { Decision, RuleId } from "@repo/game";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import type { Topic } from "./topics.ts";

export const ruleNotes = {
  A: "restrictions", B: "infection", C: "intensity", D: "satellite", E: "actionTokens",
  F: "exposure", G: "intensity", H: "symptoms", J: "contamination", K: "pursuit", L: "trial",
  M: "change", N: "checkpoint", O: "treatment", P: "infiltration", Q: "security", R: "pearl",
  S: "tunnel", T: "disable", U: "unlock", V: "infiltration", W: "satellite", X: "pursuit",
  Y: "infection", Z: "outbreak", AA: "outbreak", BB: "aftermath",
} as const satisfies Record<RuleId, Topic>;

export const symbolNotes: Partial<Record<AnySymbolId, Topic>> = {
  allied: "map", neutral: "map", soviet: "map", agent: "agents", safehouse: "safehouse",
  surveillance: "surveillance", medusa: "infection", incident: "incident", outbreak: "outbreak",
  "van-allied": "teams", "van-neutral": "teams", "van-soviet": "teams", "action-token": "actionTokens",
  pursuit: "pursuit", satellite: "satellite", "control-center": "bugs", bug: "bugs", checkpoint: "checkpoint",
  exposed: "exposure", contaminated: "contamination", "chronic-infection": "chronic", cover: "cover",
  tunnel: "tunnel", target: "mission", briefcase: "briefcase", quarantine: "quarantine", relapse: "relapse",
};

export const decisionNotes: Partial<Record<Decision["t"], Topic>> = {
  "hand-limit": "hand",
  "cover-mitigation": "cover",
  "choose-liability": "cover",
  "remove-safehouse": "safehouse",
  "place-counter-surveillance": "counter",
  "door14-briefcase": "briefcase",
  "free-infrared-goggles": "assets",
  "distribute-action-tokens": "actionTokens",
  "choose-return-symptom": "symptoms",
  "remove-agents-board": "agents",
  "reveal-pearl-tokens": "security",
  "place-free-checkpoint": "checkpoint",
  "border-security": "checkpoint",
  "pick-temp-alias": "temporary",
  "psych-questions": "assessment",
  escalation: "escalation",
};
