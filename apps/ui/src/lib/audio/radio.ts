import type { PlayerView } from "@repo/game";
import type { CharacterId } from "#lib/characters/cast.ts";
import type { FoleyCue, StingerKind } from "./contract.ts";

export type Handler = Exclude<CharacterId, "narrator">;

export function liveHandler(campaign: Pick<PlayerView["campaign"], "month" | "branch" | "readings">): Handler | null {
  const { month, branch, readings } = campaign;
  const heard = (ref: string) => readings.some(r => r.ref === ref);
  if (branch === "sabik") {
    return month >= 11 && heard("operations/76") && heard("legacy/sealed-11-03") && !heard("debrief/158")
      ? "sabik"
      : null;
  }
  if (month >= 5) return heard("legacy/05-01") ? "morris" : null;
  return heard("legacy/00-01") || heard("legacy/01-01") ? "coop" : null;
}

export const RADIO_LINES = {
  escalation: {
    coop: "They’re turning up the heat.",
    morris: "Threat level rising.",
    sabik: "They’re tightening the net.",
  },
  incident: {
    coop: "We’ve got an incident.",
    morris: "Incident confirmed.",
    sabik: "That’ll draw attention.",
  },
  outbreak: {
    coop: "It’s spreading. Move!",
    morris: "Outbreak confirmed.",
    sabik: "It’s getting out.",
  },
  cover: {
    coop: "Watch that cover, kid.",
    morris: "Your cover’s wearing thin.",
    sabik: "Keep your head down.",
  },
  burned: {
    coop: "That name’s no good now.",
    morris: "Identity compromised.",
    sabik: "They know that name.",
  },
  objective: {
    coop: "Nice work. That’s one down.",
    morris: "Objective secured.",
    sabik: "Good. That’s done.",
  },
  entry: { morris: "You’re in. Radio silence.", sabik: "You’re inside. Easy now." },
  discovery: { morris: "New access confirmed.", sabik: "Another way through." },
  satellite: { morris: "Satellite in orbit.", sabik: "Satellite overhead." },
  sabotage: { morris: "Target disabled.", sabik: "That did it." },
} satisfies Record<string, Partial<Record<Handler, string>>>;

export type RadioCall = keyof typeof RADIO_LINES;

export type Milestone = RadioCall | "scratch" | "offline" | "funding" | "tribunal" | "resolved";

export const MILESTONES: Record<Milestone, { label: string; foley?: FoleyCue; stinger?: StingerKind }> = {
  escalation: { label: "Escalation revealed", stinger: "escalation" },
  incident: { label: "Incident lands", foley: "incident-hit", stinger: "incident" },
  outbreak: { label: "Outbreak", foley: "outbreak-surge", stinger: "outbreak" },
  scratch: { label: "Scratch cover", foley: "foil-scratch" },
  cover: { label: "Cover running low", foley: "foil-scratch" },
  burned: { label: "Alias burned", foley: "stamp-thump", stinger: "alias-burned" },
  objective: { label: "Objective completed", stinger: "objective-complete" },
  entry: { label: "Enter site", foley: "pawn-place" },
  discovery: { label: "Discover passage", foley: "door-peel" },
  satellite: { label: "Satellite launch", foley: "radar-ping" },
  offline: { label: "Satellite disabled", foley: "radio-click" },
  sabotage: { label: "Sabotage complete", stinger: "objective-complete" },
  funding: { label: "Funding changed", foley: "action-token-clink" },
  tribunal: { label: "Undo vote opens", foley: "consensus-vote" },
  resolved: { label: "Undo vote closes", foley: "ui-confirm" },
};

export function radioLine(event: Milestone, handler: Handler | null) {
  if (!handler || !Object.hasOwn(RADIO_LINES, event)) return;
  const lines: Partial<Record<Handler, string>> = RADIO_LINES[event as RadioCall];
  return lines[handler];
}
