import type { RuleId } from "@repo/game";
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
  pursuit: "pursuit", satellite: "satellite", "control-center": "satellite", bug: "disable", checkpoint: "checkpoint",
  exposed: "exposure", contaminated: "contamination", "chronic-infection": "chronic", cover: "cover",
  tunnel: "tunnel", target: "mission", briefcase: "briefcase", quarantine: "quarantine", relapse: "relapse",
};
