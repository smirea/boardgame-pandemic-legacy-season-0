import type { BarkTrigger, RadioBark, SpeakerId } from "../contracts.ts";

export function activeHandlerFor(month: number, branch: "cia" | "sabik"): SpeakerId {
  if (month <= 4) return "cooper";
  if (branch === "sabik" && month >= 11) return "sabik";
  return "morris";
}

export const RADIO_BARKS: readonly RadioBark[] = [
  /* ------------------------------------------------------------------------ */
  /* JOHN COOPER ("COOP") — Prologue through April (Months 0–4)               */
  /* ------------------------------------------------------------------------ */
  {
    id: "bark_coop_turn_01",
    trigger: "turn-start",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Coffee's hot and the board's yours — keep an eye on the Soviet corridors.",
    delivery: "warm brisk radio check-in, easygoing practical tone",
  },
  {
    id: "bark_coop_turn_02",
    trigger: "turn-start",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Your move, agent. Let your teams clear the weeds where you can.",
    delivery: "friendly brisk handler prompt, conversational confidence",
  },
  {
    id: "bark_coop_incident_01",
    trigger: "incident",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Whoa — KGB tripped an incident out there. Keep your cover buttoned up.",
    delivery: "alert warm urgency, quick practical warning",
  },
  {
    id: "bark_coop_incident_02",
    trigger: "incident",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "That city just lit up. Patch the leak before their sleepers wake up.",
    delivery: "brisk focused concern, grounded handler cadence",
  },
  {
    id: "bark_coop_outbreak_01",
    trigger: "outbreak",
    speaker: "cooper",
    minMonth: 3,
    maxMonth: 4,
    text: "MEDUSA just jumped city lines — treat it fast before it chains across the map.",
    delivery: "sober urgent warmth, brisk steady tempo",
  },
  {
    id: "bark_coop_outbreak_02",
    trigger: "outbreak",
    speaker: "cooper",
    minMonth: 3,
    maxMonth: 4,
    text: "Contamination's spreading. You're doctors first, spies second — go stabilize 'em.",
    delivery: "rallying brisk urgency, lived-in mentor steel",
  },
  {
    id: "bark_coop_escalation_01",
    trigger: "escalation",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Threat level's climbin' — Moscow just reshuffled the hot cities back on top.",
    delivery: "sharp brisk heads-up, calm veteran poise",
  },
  {
    id: "bark_coop_escalation_02",
    trigger: "escalation",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Escalation on the wire. Tighten the perimeter before things shake loose.",
    delivery: "fast practical warning, zero panic",
  },
  {
    id: "bark_coop_cover_low_01",
    trigger: "cover-low",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Your passport's wearing mighty thin — duck into a safehouse if you've got one.",
    delivery: "warm protective caution, brisk clipped delivery",
  },
  {
    id: "bark_coop_burned_01",
    trigger: "alias-burned",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Alias burned! Ditch the passport, grab a temp cover, and get off that street.",
    delivery: "urgent decisive veteran bark, fast clear cadence",
  },
  {
    id: "bark_coop_obj_01",
    trigger: "objective-complete",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Clean sweep! File that intel and roll straight into the next target.",
    delivery: "warm pleased chuckle, snappy energetic beat",
  },
  {
    id: "bark_coop_obj_02",
    trigger: "objective-complete",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Now that's textbook field work — knew I picked the right crew.",
    delivery: "affectionate brisk praise, upbeat conversational rhythm",
  },
  {
    id: "bark_coop_win_01",
    trigger: "month-win",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Mission clear, everybody home. Grab a drink — next month won't be any quieter.",
    delivery: "warm relieved sign-off, crisp easygoing grin",
  },
  {
    id: "bark_coop_loss_01",
    trigger: "month-loss",
    speaker: "cooper",
    minMonth: 0,
    maxMonth: 4,
    text: "Rough break out there. Shake it off, patch your gear, and hit 'em back next run.",
    delivery: "steady supportive pragmatism, brisk encouraging tone",
  },

  /* ------------------------------------------------------------------------ */
  /* DR. HELEN MORRIS — May through December, CIA Branch (Months 5–12)        */
  /* ------------------------------------------------------------------------ */
  {
    id: "bark_morris_turn_01",
    trigger: "turn-start",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Your turn. Prioritize the primary objectives and conserve your cover.",
    delivery: "clipped brisk executive direction, cool alto precision",
  },
  {
    id: "bark_morris_turn_02",
    trigger: "turn-start",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Clock is moving, agent. Execute cleanly.",
    delivery: "razor-short brisk command, zero wasted breath",
  },
  {
    id: "bark_morris_incident_01",
    trigger: "incident",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Hostile incident confirmed. Contain the sector before surveillance spirals.",
    delivery: "cool urgent alto, clipped tactical authority",
  },
  {
    id: "bark_morris_incident_02",
    trigger: "incident",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "We just absorbed an incident we could have prevented. Correct it immediately.",
    delivery: "sharp controlled disapproval, brisk incisive pace",
  },
  {
    id: "bark_morris_outbreak_01",
    trigger: "outbreak",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "MEDUSA outbreak in progress. Dispatch treatment before the chain escalates.",
    delivery: "taut clinical urgency, crisp rapid enunciation",
  },
  {
    id: "bark_morris_outbreak_02",
    trigger: "outbreak",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Contamination threshold breached. Stabilize that cluster now.",
    delivery: "icy concise command, brisk high-stakes clarity",
  },
  {
    id: "bark_morris_escalation_01",
    trigger: "escalation",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Escalation confirmed. Expect intensified Soviet activity across prior flashpoints.",
    delivery: "cool brisk briefing cadence, composed tension",
  },
  {
    id: "bark_morris_escalation_02",
    trigger: "escalation",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Threat level raised — watch the pursuit corridors and check your checkpoints.",
    delivery: "clipped sharp alert, efficient executive tempo",
  },
  {
    id: "bark_morris_cover_low_01",
    trigger: "cover-low",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Your current identity is nearly spent. Rotate passports at the nearest safehouse.",
    delivery: "crisp pragmatic warning, cool composed alto",
  },
  {
    id: "bark_morris_burned_01",
    trigger: "alias-burned",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Identity burned. Drop the passport at once and fall back on temporary cover.",
    delivery: "sharp decisive crisis control, zero panic",
  },
  {
    id: "bark_morris_satellite_01",
    trigger: "satellite",
    speaker: "morris",
    minMonth: 7,
    branch: "cia",
    text: "Soviet satellite overhead — every street in that region just turned hostile.",
    delivery: "cool tense technical warning, brisk precision",
  },
  {
    id: "bark_morris_satellite_02",
    trigger: "satellite",
    speaker: "morris",
    minMonth: 7,
    branch: "cia",
    text: "Orbital pass locked. Elevated surveillance active across the entire sector.",
    delivery: "clipped rapid telemetry alert, crisp alto",
  },
  {
    id: "bark_morris_infil_01",
    trigger: "infiltration-enter",
    speaker: "morris",
    minMonth: 6,
    branch: "cia",
    text: "You are inside the perimeter. No team backup — read the locks and exit before Mop Up.",
    delivery: "low crisp operational focus, brisk surgical tone",
  },
  {
    id: "bark_morris_infil_02",
    trigger: "infiltration-enter",
    speaker: "morris",
    minMonth: 6,
    branch: "cia",
    text: "Breach confirmed. Leave zero trace on the way out.",
    delivery: "terse icy approval, rapid clean delivery",
  },
  {
    id: "bark_morris_obj_01",
    trigger: "objective-complete",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Objective secured. Efficient work — proceed to the next priority.",
    delivery: "crisp understated respect, cool brisk tempo",
  },
  {
    id: "bark_morris_obj_02",
    trigger: "objective-complete",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Clean execution. Perhaps Cooper trained you better than I gave him credit for.",
    delivery: "razor-dry half-second wit and grudging respect, crisp alto",
  },
  {
    id: "bark_morris_win_01",
    trigger: "month-win",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Month closed within parameters. Commendable discipline — debrief at zero-six-hundred.",
    delivery: "composed satisfied approval, brisk executive close",
  },
  {
    id: "bark_morris_loss_01",
    trigger: "month-loss",
    speaker: "morris",
    minMonth: 5,
    branch: "cia",
    text: "Unacceptable slippage. Regroup immediately — we cannot afford a second failure.",
    delivery: "stern icy urgency without shouting, clipped brisk tempo",
  },

  /* ------------------------------------------------------------------------ */
  /* AGENT CHARLES SABIK — November & December, Sabik Branch (Months 11–12)   */
  /* ------------------------------------------------------------------------ */
  {
    id: "bark_sabik_turn_01",
    trigger: "turn-start",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "You're up — move fast while Doc Morris is looking the other way.",
    delivery: "raspy wired conspiratorial nudge, punchy brisk pace",
  },
  {
    id: "bark_sabik_turn_02",
    trigger: "turn-start",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "Clock's ticking. Hit what matters and ignore Langley's noise.",
    delivery: "taut urgent veteran bark, crisp frayed edge",
  },
  {
    id: "bark_sabik_incident_01",
    trigger: "incident",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "KGB just tripped the wire — sweep it clean before Moscow locks the grid.",
    delivery: "sharp raspy alarm, rapid punchy clauses",
  },
  {
    id: "bark_sabik_outbreak_01",
    trigger: "outbreak",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "MEDUSA's breaking loose! Kill that outbreak — there's no cure waiting in Siberia.",
    delivery: "wired haunted urgency, raspy fast punch",
  },
  {
    id: "bark_sabik_escalation_01",
    trigger: "escalation",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "Escalation! The heat's spiking — stay two steps ahead of both agencies.",
    delivery: "taut high-adrenaline warning, clipped urgent tempo",
  },
  {
    id: "bark_sabik_cover_low_01",
    trigger: "cover-low",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "Cover's almost shredded — swap passports before somebody recognizes your face.",
    delivery: "raspy urgent heads-up with dark wry edge, fast pace",
  },
  {
    id: "bark_sabik_burned_01",
    trigger: "alias-burned",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "Cover's blown! Toss the booklet, stay dark, and keep moving.",
    delivery: "jagged decisive street-spy urgency, brisk clip",
  },
  {
    id: "bark_sabik_satellite_01",
    trigger: "satellite",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "Satellite's tracking overhead — hit PEARL's Control Room if you want it blind.",
    delivery: "sharp insider tactical tip, raspy taut pace",
  },
  {
    id: "bark_sabik_infil_01",
    trigger: "infiltration-enter",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "You're past the door — I memorized these locks the hard way. Grab it and run.",
    delivery: "raspy tense gallows grit, brisk tight delivery",
  },
  {
    id: "bark_sabik_obj_01",
    trigger: "objective-complete",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "Nice work! That's one more piece off Moscow's board — keep pushing.",
    delivery: "wired sharp satisfaction, brisk punchy approval",
  },
  {
    id: "bark_sabik_obj_02",
    trigger: "objective-complete",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "Clean hit. Told you we work better without a leash.",
    delivery: "raspy wry grin, snappy urgent cadence",
  },
  {
    id: "bark_sabik_win_01",
    trigger: "month-win",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "We pulled it off — and Morris hasn't got a clue. Catch your breath while you can.",
    delivery: "relieved taut triumph with sharp conspiratorial edge, brisk close",
  },
  {
    id: "bark_sabik_loss_01",
    trigger: "month-loss",
    speaker: "sabik",
    minMonth: 11,
    branch: "sabik",
    text: "Damn it — too close. Reset the board; we don't get many swings left.",
    delivery: "frayed urgent grit, brisk clipped resolve",
  },
];

const BARKS_BY_ID = new Map<string, RadioBark>(RADIO_BARKS.map((bark) => [bark.id, bark]));

export function barkById(id: string): RadioBark | null {
  return BARKS_BY_ID.get(id) ?? null;
}

export type BarkContext = {
  month: number;
  branch: "cia" | "sabik";
};

export function matchingBarks(trigger: BarkTrigger, ctx: BarkContext): RadioBark[] {
  const handler = activeHandlerFor(ctx.month, ctx.branch);
  return RADIO_BARKS.filter((bark) => {
    if (bark.trigger !== trigger) return false;
    if (bark.speaker !== handler) return false;
    if (bark.minMonth !== undefined && ctx.month < bark.minMonth) return false;
    if (bark.maxMonth !== undefined && ctx.month > bark.maxMonth) return false;
    if (bark.branch !== undefined && bark.branch !== ctx.branch) return false;
    return true;
  });
}

/**
 * Picks a non-repeating bark matching the current trigger, month, and campaign branch.
 * Falls back to the full matching pool once every candidate has been heard recently.
 */
export function pickBark(
  trigger: BarkTrigger,
  ctx: BarkContext,
  recentIds: readonly string[] = [],
  cursor = 0,
): RadioBark | null {
  const candidates = matchingBarks(trigger, ctx);
  if (candidates.length === 0) return null;
  const recent = new Set(recentIds);
  const fresh = candidates.filter((bark) => !recent.has(bark.id));
  const pool = fresh.length > 0 ? fresh : candidates;
  const idx = ((cursor % pool.length) + pool.length) % pool.length;
  return pool[idx] ?? null;
}
