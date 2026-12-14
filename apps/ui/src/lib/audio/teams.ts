import type { Affiliation } from "@repo/game";

export const teamDeliveries = {
  muster: ["Assembled", "checking in with headquarters for the first time"],
  arrive: ["Arrival", "confirm arrival from the front seat of the van"],
  clear: ["Mop Up", "report a successful sweep with quiet satisfaction"],
  recall: ["Recall", "acknowledge an urgent recall, cool under pressure"],
} as const;

type TeamReaction = keyof typeof teamDeliveries;
export const teamReactions = Object.keys(teamDeliveries) as TeamReaction[];
export type TeamLine = { team: Affiliation; reaction: TeamReaction };

type RadioOperator = {
  name: string;
  accent: string;
  gender: "female" | "male";
  voice: string;
  lines: Record<TeamReaction, string>;
};

export const teams: Record<Affiliation, RadioOperator> = {
  allied: {
    name: "Bluebird",
    accent: "American from Colorado",
    gender: "male",
    voice: "A confident thirty-year-old pilot. Bright, athletic baritone with a grin behind his crisp radio diction. A little too sure of himself.",
    lines: {
      muster: "Bluebird here. Everybody's aboard.",
      arrive: "Bluebird in position. Beat the traffic.",
      clear: "Clean sweep. You can thank us later.",
      recall: "Copy. Bluebird heading home.",
    },
  },
  neutral: {
    name: "Kestrel",
    accent: "Swiss French from Geneva",
    gender: "female",
    voice: "A resourceful dispatcher in her forties. Warm, low, flinty alto with a lilting onset and bone-dry comic timing.",
    lines: {
      muster: "Kestrel here. Found us a van.",
      arrive: "Kestrel here. Parked, more or less.",
      clear: "All quiet. Even the pigeons left.",
      recall: "Understood. We'll take the long way back.",
    },
  },
  soviet: {
    name: "Volna",
    accent: "Russian from Moscow",
    gender: "female",
    voice: "A disciplined radio operator in her mid-thirties. Clear, ringing mezzo-soprano. Deliberate measured cadence with a firm downward finish, understated warmth.",
    lines: {
      muster: "Volna reporting. Full complement.",
      arrive: "Volna in position. Standing by.",
      clear: "Sector clear. All accounted for.",
      recall: "Recall received. Returning to Washington.",
    },
  },
};
