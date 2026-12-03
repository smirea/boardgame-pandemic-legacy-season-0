import type { StoryLine, StoryScene } from "../contracts.ts";

export const MONTH_LABELS: Record<number, string> = {
  [-1]: "Field Intercept",
  0: "Prologue · Late 1961",
  1: "January 1962",
  2: "February 1962",
  3: "March 1962",
  4: "April 1962",
  5: "May 1962",
  6: "June 1962",
  7: "July 1962",
  8: "August 1962",
  9: "September 1962",
  10: "October 1962",
  11: "November 1962",
  12: "December 1962",
};

export function monthLabel(month: number): string {
  return MONTH_LABELS[month] ?? `Month ${month}`;
}

export const STORY_SCENES: readonly StoryScene[] = [
  /* ------------------------------------------------------------------------ */
  /* PROLOGUE (Month 0)                                                       */
  /* ------------------------------------------------------------------------ */
  {
    id: "prologue_briefing",
    triggerRef: "legacy/00-01",
    month: 0,
    title: "Into the Cold War",
    subtitle: "Langley Desk · CMO John Cooper",
    stationery: "cooper-manila",
    tier: "setpiece",
    scenePlate: "langley-1962",
    lines: [
      {
        id: "pro_01_01",
        speaker: "cooper",
        text: "All right, agents, grab your coffee and take a seat. Everybody's a little wired on their first posting — that just means you're paying attention.",
        delivery: "warm brisk welcome, coffee-in-hand conversational rhythm, reassuring chuckle",
        musicCue: "cooper",
      },
      {
        id: "pro_01_02",
        speaker: "cooper",
        text: "Two leads to start: a Soviet courier movin' a biological sample called MEDUSA somewhere in Europe, and a confirmed sighting of our missing man, Agent Sabik, in Novosibirsk.",
        delivery: "practical field-handler cadence, crisp focus on MEDUSA and Novosibirsk, lively pace",
      },
      {
        id: "pro_01_03",
        speaker: "cooper",
        text: "Let your field teams do the heavy liftin' on Soviet agents. Allied airspace is greased, Soviet airspace ain't — keep your heads down and get home in one piece.",
        delivery: "folksy pragmatic send-off, brisk understated warmth with real stakes beneath",
      },
    ],
  },
  {
    id: "prologue_coops_notes",
    triggerRef: "legacy/00-05",
    month: 0,
    title: "Coop's Notes",
    subtitle: "Intelligence File · First Entry",
    stationery: "cooper-manila",
    tier: "beat",
    lines: [
      {
        id: "pro_05_01",
        speaker: "cooper",
        text: "Oh — one last thing before you catch your flight. Folks around Langley love to poke fun at 'Coop's notes,' but tuck this in your Intelligence File anyway.",
        delivery: "self-deprecating warm grin, brisk hallway-advice cadence",
        musicCue: "cooper",
      },
      {
        id: "pro_05_02",
        speaker: "cooper",
        text: "Two columns, seven questions: what MEDUSA does and how they plan to drop it — and what Sabik learned in captivity, and whether we can still trust him.",
        delivery: "steady matter-of-fact focus, brisk clarity, slight sober drop on the final question",
      },
    ],
  },
  {
    id: "prologue_not_coda",
    triggerRef: "debrief/160",
    month: 0,
    title: "Not COdA",
    subtitle: "Debrief 160 · Lab Analysis",
    stationery: "debrief-tape",
    tier: "beat",
    lines: [
      {
        id: "pro_160_01",
        speaker: "narrator",
        text: "Debrief one-sixty. Courier intercepted and MEDUSA sample secured; subject bit a cyanide capsule before questioning could begin.",
        delivery: "crisp 1962 intelligence-tape dispatch, brisk neutral precision",
        musicCue: "reveal",
      },
      {
        id: "pro_160_02",
        speaker: "narrator",
        text: "Langley pathology confirms a live biological agent unlike any catalogued strain. Not COdA. Not smallpox. Not anthrax.",
        delivery: "clipped dry clinical emphasis on the three negatives, brisk clean delivery",
      },
      {
        id: "pro_160_03",
        speaker: "cooper",
        text: "Cyanide for a courier means Moscow's keeping this locked tight. Good catch, team — now let's find out what the hell they built.",
        delivery: "warmth cooling briefly into veteran seriousness, brisk pragmatic punch",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* JANUARY (Month 1)                                                        */
  /* ------------------------------------------------------------------------ */
  {
    id: "jan_first_passport",
    triggerRef: "legacy/01-01",
    month: 1,
    title: "Your First Passport",
    subtitle: "January Briefing · Forged Allied Cover",
    stationery: "cooper-manila",
    tier: "showstopper",
    scenePlate: "langley-1962",
    lines: [
      {
        id: "jan_01_01",
        speaker: "cooper",
        text: "Happy New Year, rookies — say hello to the new you. Fresh Allied passports, clean visas, and a cover occupation that won't turn heads at customs.",
        delivery: "upbeat warm conversational-brisk tone, dry amusement sliding passports across a desk",
        musicCue: "cooper",
      },
      {
        id: "jan_01_02",
        speaker: "cooper",
        text: "Pick a name, doctor the photo with a disguise, and keep your story straight. Once you're comfortable in this skin, we'll see about what comes next.",
        delivery: "practical brisk mentorship, easy unhurried confidence without dragging",
      },
      {
        id: "jan_01_03",
        speaker: "cooper",
        text: "Sabik's still tucked away somewhere in Asia, and two MEDUSA scientists just surfaced in South America. Bring Sabik in if you can — and grab whatever those scientists know.",
        delivery: "sharp operational pivot, crisp brisk pacing",
      },
    ],
  },
  {
    id: "jan_bunker_sabik",
    triggerRef: "debrief/210",
    month: 1,
    title: "The Unheated Bunker",
    subtitle: "Debrief 210 · First Contact with Sabik",
    stationery: "sabik-note",
    tier: "setpiece",
    scenePlate: "siberian-bunker",
    lines: [
      {
        id: "jan_210_01",
        speaker: "narrator",
        text: "Debrief two-ten. Target located inside an unheated concrete bunker — heavy overcoat, scarf pulled high, gloved hands, breathing ragged in the cold.",
        delivery: "crisp brisk field-report cadence, spare atmospheric clarity",
        musicCue: "sabik",
      },
      {
        id: "jan_210_02",
        speaker: "sabik",
        text: "Coop wants me to come in? Heh — I bet he does. Look, you're green, so take one free lesson before Langley burns through you.",
        delivery: "raspy dry bitter laugh, sharp tight urgent cadence, frayed breath",
      },
      {
        id: "jan_210_03",
        speaker: "sabik",
        text: "Don't trust anyone. Not me, not the Agency, and definitely not your buddy Coop. If you've got any sense, you won't even tell 'em you found me.",
        delivery: "taut wired warning, punchy incisive stress on 'definitely not your buddy Coop', brisk exit",
      },
    ],
  },
  {
    id: "jan_first_report",
    triggerRef: "operations/60",
    month: 1,
    title: "First Field Report",
    subtitle: "Operations 60 / 61 · What Langley Hears",
    stationery: "debrief-tape",
    tier: "beat",
    lines: [
      {
        id: "jan_60_01",
        speaker: "narrator",
        text: "January Field Report ready for signature. Two drafts sit on the desk — one cites Sabik's warning verbatim; the other leaves it out completely.",
        delivery: "crisp understated intelligence-tape tone, brisk tension",
      },
      {
        id: "jan_60_02",
        speaker: "cooper",
        text: "Standard paperwork, kids — file what belongs in the folder and shred the scratch copy. Langley likes clean margins.",
        delivery: "casual breezy warmth that subtly lands heavier after Sabik's warning, brisk pace",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* FEBRUARY (Month 2)                                                       */
  /* ------------------------------------------------------------------------ */
  {
    id: "feb_trials_begin",
    triggerRef: "legacy/02-01",
    month: 2,
    title: "The Trials Begin",
    subtitle: "February Briefing · Live Human Testing",
    stationery: "cooper-manila",
    tier: "setpiece",
    lines: [
      {
        id: "feb_01_01",
        speaker: "cooper",
        text: "Listen up, team. First, Soviet scientists are nosin' around our own soil — find out what they're shopping for and shut it down.",
        delivery: "brisk focused handler briefing, sharp urgency under friendly timbre",
        musicCue: "cooper",
      },
      {
        id: "feb_01_02",
        speaker: "cooper",
        text: "Second: the lab thinks MEDUSA's current strain is non-lethal, but Moscow ain't stoppin' there. They're running live field trials on civilians in three cities.",
        delivery: "sober urgent delivery, crisp steady tempo, zero melodrama",
      },
      {
        id: "feb_01_03",
        speaker: "cooper",
        text: "Stop all three if you can. Just... out in the field, things shake loose. Sometimes you can't save everybody — rememberin' that savin' one city beats savin' none.",
        delivery: "brief quieter pragmatic candor, subtle glimpse of hardened utilitarian triage beneath the warmth, still brisk",
      },
    ],
  },
  {
    id: "feb_park_trials",
    triggerRef: "debrief/174",
    month: 2,
    title: "Around the City Parks",
    subtitle: "Debrief 174 · Trial Sweep",
    stationery: "debrief-tape",
    tier: "beat",
    lines: [
      {
        id: "feb_174_01",
        speaker: "narrator",
        text: "Debrief one-seventy-four. Soviet trial teams folded quickly — they did not anticipate field opposition.",
        delivery: "brisk clean archival readout, understated precision",
      },
      {
        id: "feb_174_02",
        speaker: "narrator",
        text: "Site logs show every dispersal point positioned beside open city parks. Field teams flag outdoor air currents and botanical vectors for follow-up.",
        delivery: "matter-of-fact clinical clarity with subtle ominous detail, crisp tempo",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* MARCH (Month 3)                                                          */
  /* ------------------------------------------------------------------------ */
  {
    id: "mar_briefing",
    triggerRef: "legacy/03-01",
    month: 3,
    title: "Leaks in Prague",
    subtitle: "March Briefing · Treatment Online",
    stationery: "cooper-manila",
    tier: "setpiece",
    lines: [
      {
        id: "mar_01_01",
        speaker: "cooper",
        text: "I really hoped we could settle things quiet with Sabik, but he's got a broker in Prague hawking CIA secrets. We can't let that slide.",
        delivery: "regretful yet decisive conversational-brisk tone, pragmatic edge",
        musicCue: "cooper",
      },
      {
        id: "mar_01_02",
        speaker: "cooper",
        text: "While you handle Prague, Soviet engineers are poking around industrial manufacturing sites — track 'em down before they scale up.",
        delivery: "brisk operational tempo, clear and focused",
      },
      {
        id: "mar_01_03",
        speaker: "cooper",
        text: "One scrap of good news: the lab cooked up a partial treatment for MEDUSA, and just in time. Crack open Box zero-zero-zero-one.",
        delivery: "relief mixed with urgency, snappy cue to open Box 0001",
      },
    ],
  },
  {
    id: "mar_box_0001",
    triggerRef: "box/0001",
    month: 3,
    title: "The Plague Arrives",
    subtitle: "Safe Deposit Box 0001 · MEDUSA Flareups",
    stationery: "cooper-manila",
    tier: "setpiece",
    scenePlate: "medusa-outbreak",
    lines: [
      {
        id: "mar_b01_01",
        speaker: "cooper",
        text: "Plague flareups just hit the trial cities. Hey — y'all were recruited as doctors first, remember? Time to put that bedside manner to work.",
        delivery: "dry urgent warmth, brisk rallying energy",
        musicCue: "reveal",
      },
      {
        id: "mar_b01_02",
        speaker: "narrator",
        text: "Box zero-zero-zero-one logged. Disease supply and medical treatment protocols authorized; uncontrolled flareups will now trigger cascading outbreaks and permanent contamination.",
        delivery: "crisp urgent archive telemetry, clean rapid delivery",
      },
    ],
  },
  {
    id: "mar_charles_bridge",
    triggerRef: "debrief/114",
    month: 3,
    title: "Three A.M. on Charles Bridge",
    subtitle: "Debrief 114 · Stolen Schematics",
    stationery: "debrief-tape",
    tier: "beat",
    lines: [
      {
        id: "mar_114_01",
        speaker: "narrator",
        text: "Debrief one-fourteen. Sabik's broker cornered on Charles Bridge at zero-three-hundred. Recovered copies of Cooper's briefings and dossiers on your active aliases.",
        delivery: "crisp nocturnal debrief precision, brisk matter-of-fact tempo",
      },
      {
        id: "mar_114_02",
        speaker: "narrator",
        text: "Also seized in the briefcase: stolen Soviet schematics for orbital reconnaissance satellites, stamped with a July launch schedule.",
        delivery: "sharp emphasis on 'July launch schedule', clean brisk finish",
      },
    ],
  },
  {
    id: "mar_discretionary_budget",
    triggerRef: "legacy/03-07",
    month: 3,
    title: "Off the Books",
    subtitle: "March Aftermath · Coop's Discretionary Budget",
    stationery: "cooper-manila",
    tier: "beat",
    lines: [
      {
        id: "mar_07_01",
        speaker: "cooper",
        text: "I appreciate what y'all are pulling off out there. I tapped into a... somewhat idle internal fund — extra event gear whenever you need it.",
        delivery: "conspiratorial warm undertone, wry amused inflection on 'somewhat idle', brisk pace",
        musicCue: "cooper",
      },
      {
        id: "mar_07_02",
        speaker: "cooper",
        text: "Just don't bring it up with the seventh-floor accountants, all right? This ain't strictly by the book.",
        delivery: "quick affectionate wink in the voice, casual brisk send-off",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* APRIL (Month 4)                                                          */
  /* ------------------------------------------------------------------------ */
  {
    id: "apr_transmission_report",
    triggerRef: "legacy/04-01",
    month: 4,
    title: "Transmission Method Report",
    subtitle: "April Briefing · Intelligence Assessment",
    stationery: "cooper-manila",
    tier: "beat",
    lines: [
      {
        id: "apr_01_01",
        speaker: "cooper",
        text: "The eggheads down in pathology are still arguing over how Moscow plans to spread MEDUSA — airborne, waterborne, saliva, or animal contact.",
        delivery: "practical brisk conversational tone, slight dry amusement at lab politics",
        musicCue: "cooper",
      },
      {
        id: "apr_01_02",
        speaker: "cooper",
        text: "You've actually had boots in the trial zones. Check one box for the Intelligence File and point 'em in the right direction.",
        delivery: "grounded trusting cadence, crisp quick prompt",
      },
    ],
  },
  {
    id: "apr_box_0007",
    triggerRef: "box/0007",
    month: 4,
    title: "A Second Identity",
    subtitle: "Safe Deposit Box 0007 · Neutral Passport Reveal",
    stationery: "cooper-manila",
    tier: "showstopper",
    lines: [
      {
        id: "apr_b07_01",
        speaker: "cooper",
        text: "Open Box zero-zero-zero-seven — we forged you a brand-new set of Neutral passports. Congratulations, you just got hired by an international construction firm.",
        delivery: "warm playful reveal, brisk lively rhythm",
        musicCue: "reveal",
      },
      {
        id: "apr_b07_02",
        speaker: "cooper",
        text: "Shame about the salary — I hear they pay next to nothin'. Duck into any safehouse and you can swap passports mid-operation without losing stride.",
        delivery: "dry chuckle then crisp practical briefing, conversational-brisk",
      },
      {
        id: "apr_b07_03",
        speaker: "cooper",
        text: "New cover, new disguise, plus fresh Action tokens to buy yourself a second wind when the heat picks up. Make 'em count.",
        delivery: "confident brisk mentor cadence, clean energetic wrap",
      },
    ],
  },
  {
    id: "apr_symptoms",
    triggerRef: "legacy/04-03",
    month: 4,
    title: "MEDUSA's Toll",
    subtitle: "April Escalation · Physical Symptoms",
    stationery: "cooper-manila",
    tier: "setpiece",
    scenePlate: "medusa-outbreak",
    lines: [
      {
        id: "apr_03_01",
        speaker: "cooper",
        text: "Bad news from medical. Every new MEDUSA strain hits harder — lab calls it 'mild paralysis of autonomous functions.' Breathing, muscle control, memory.",
        delivery: "jokes gone, steady sober warmth, brisk clear urgency",
        musicCue: "cooper",
      },
      {
        id: "apr_03_02",
        speaker: "cooper",
        text: "Our treatment only slows the spread, and Moscow just stood up their first Control Center in Europe. Avoid exposure — I need my agents healthy out there.",
        delivery: "genuine protective concern under crisp operational steel, understated weight",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* ANYTIME — NEW ZEALAND BRIEFCASE (Month -1)                               */
  /* ------------------------------------------------------------------------ */
  {
    id: "anytime_door_14",
    triggerRef: "door/14",
    month: -1,
    title: "A Knock at the Door",
    subtitle: "Door 14 · Unclaimed Briefcase",
    stationery: "debrief-tape",
    tier: "setpiece",
    lines: [
      {
        id: "any_14_01",
        speaker: "narrator",
        text: "Unscheduled intercept. Three sharp knocks at the safehouse door — when you pull it open, the corridor is empty.",
        delivery: "taut crisp 1962 thriller narration, brisk suspenseful pace",
        musicCue: "reveal",
      },
      {
        id: "any_14_02",
        speaker: "narrator",
        text: "Resting on the threshold: one black leather briefcase marked with a New Zealand flag. Open the clasps, detonate it outside, or leave it untouched.",
        delivery: "clean matter-of-fact dilemma framing, sharp brisk stop",
      },
    ],
  },
  {
    id: "anytime_door_19",
    triggerRef: "door/19",
    month: -1,
    title: "Pounds and Opals",
    subtitle: "Door 19 · Briefcase Opened",
    stationery: "debrief-tape",
    tier: "beat",
    lines: [
      {
        id: "any_19_01",
        speaker: "narrator",
        text: "Door nineteen. Clasps snap clear with no tripwire. Inside: crisp stacks of New Zealand pounds and a velvet pouch of uncut opals.",
        delivery: "crisp relieved intelligence-tape readout, brisk tempo",
      },
      {
        id: "any_19_02",
        speaker: "narrator",
        text: "No return address, no cipher. Six extra budgetary units credited for end-of-month allocation.",
        delivery: "dry understated precision, clean brisk finish",
      },
    ],
  },
  {
    id: "anytime_door_24",
    triggerRef: "door/24",
    month: -1,
    title: "Smoldering Bugs",
    subtitle: "Door 24 · Controlled Detonation",
    stationery: "debrief-tape",
    tier: "beat",
    lines: [
      {
        id: "any_24_01",
        speaker: "narrator",
        text: "Door twenty-four. Controlled blast shreds the leather lining, scattering singed banknotes and miniature radio transmitters across the gravel.",
        delivery: "sharp brisk debrief cadence, crisp tactile clarity",
      },
      {
        id: "any_24_02",
        speaker: "narrator",
        text: "The case was wired for acoustic surveillance. Counter-surveillance measures authorized for immediate deployment.",
        delivery: "cool approving archival precision, brisk tempo",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* MAY (Month 5) — DR. MORRIS TONAL SNAP                                    */
  /* ------------------------------------------------------------------------ */
  {
    id: "may_morris_snap",
    triggerRef: "legacy/05-01",
    month: 5,
    title: "UPDATE: Change of Command",
    subtitle: "May Briefing · Dr. Helen Morris",
    stationery: "morris-update",
    tier: "showstopper",
    scenePlate: "langley-raid",
    lines: [
      {
        id: "may_01_01",
        speaker: "morris",
        text: "Greetings, agents. I am Dr. Helen Morris. You may call me Dr. Morris, and I bring tragic news.",
        delivery: "icy composed alto, razor-crisp East Coast enunciation, sudden stark authority",
        musicCue: "silence",
      },
      {
        id: "may_01_02",
        speaker: "morris",
        text: "Former Agent Charles Sabik raided Langley last night for files and ordnance. Several personnel were killed — including your Case Management Officer, John Cooper.",
        delivery: "clipped devastating economy, cool steady control, brisk tempo without lingering",
        musicCue: "morris",
      },
      {
        id: "may_01_03",
        speaker: "morris",
        text: "Destroy Cooper's unauthorized Discretionary Budget immediately. He and I rarely agreed on protocol, yet he was deeply loyal. He will be missed.",
        delivery: "surgical command followed by one crisp sincere beat of institutional respect",
      },
      {
        id: "may_01_04",
        speaker: "morris",
        text: "This operation now falls to me. You have three objectives this month, and I have high expectations. Do not waste time.",
        delivery: "brisk incisive executive close, razor focus",
      },
    ],
  },
  {
    id: "may_box_0004",
    triggerRef: "box/0004",
    month: 5,
    title: "On the Run",
    subtitle: "Safe Deposit Box 0004 · Pursuit & Checkpoints",
    stationery: "morris-update",
    tier: "setpiece",
    lines: [
      {
        id: "may_b04_01",
        speaker: "morris",
        text: "Open Box zero-zero-zero-four. Subtlety is over — our targets now know they are hunted and are running for Soviet borders.",
        delivery: "clipped brisk command, sharp clarity",
        musicCue: "morris",
      },
      {
        id: "may_b04_02",
        speaker: "morris",
        text: "Seal the transit routes with Checkpoints and move your teams fast. If a pursuit crosses into Soviet territory, we lose them.",
        delivery: "economical high-pressure direction, brisk crisp finish",
      },
    ],
  },
  {
    id: "may_sabik_denial",
    triggerRef: "debrief/223",
    month: 5,
    title: "Acceptable, Given the Need",
    subtitle: "Debrief 223 · Note from Sabik",
    stationery: "sabik-note",
    tier: "setpiece",
    lines: [
      {
        id: "may_223_01",
        speaker: "narrator",
        text: "Debrief two-twenty-three. Stolen Langley explosives disarmed near Istanbul and Peking before detonation. Days later, a folded handwritten note reaches your desk.",
        delivery: "crisp matter-of-fact transition, brisk pace",
        musicCue: "sabik",
      },
      {
        id: "may_223_02",
        speaker: "sabik",
        text: "Great job wrecking my op. I'm trying to stop a plague that'll kill millions — so yeah, I'll steal CIA bombs, and no, I won't lose sleep over collateral damage.",
        delivery: "raspy taut biting sarcasm turning fiercely urgent, brisk punchy cadence",
      },
      {
        id: "may_223_03",
        speaker: "sabik",
        text: "Wasn't it your buddy Coop who called it 'acceptable, given the time of great need'? And for the record, I didn't kill him — ask Langley what happens when Coop misuses company funds.",
        delivery: "sharp bitter mockery on Coop's quote, then taut pointed insinuation, brisk exit",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* JUNE (Month 6)                                                           */
  /* ------------------------------------------------------------------------ */
  {
    id: "jun_morris_review",
    triggerRef: "legacy/06-01",
    month: 6,
    title: "We Need to Talk",
    subtitle: "June Briefing · Reviewing Your May Report",
    stationery: "morris-update",
    tier: "beat",
    lines: [
      {
        id: "jun_01_01",
        speaker: "morris",
        text: "Close the door. I spent the morning reviewing your May field report on Sabik's operatives.",
        delivery: "cool clipped executive precision, quiet surgical scrutiny",
        musicCue: "morris",
      },
      {
        id: "jun_01_02",
        speaker: "morris",
        text: "Before I issue June's directives, I have questions about what you chose to put on the record.",
        delivery: "measured incisive tension, brisk crisp cadence",
      },
    ],
  },
  {
    id: "jun_edited_report",
    triggerRef: "debrief/189",
    month: 6,
    title: "Rising Instability",
    subtitle: "Debrief 189 · Edited Report Filed",
    stationery: "morris-update",
    tier: "beat",
    lines: [
      {
        id: "jun_189_01",
        speaker: "morris",
        text: "Civilian bombings on that scale, after raiding Langley and killing Cooper — Sabik is unraveling faster than projected. Thank you for the clean report.",
        delivery: "cool analytical authority, crisp economical approval",
        musicCue: "morris",
      },
      {
        id: "jun_189_02",
        speaker: "narrator",
        text: "When you return to your own desk down the hall, a folded sheet in black ink sits squarely beside your blotter. Operations card eighty-one.",
        delivery: "dry crisp suspenseful beat, brisk delivery",
      },
    ],
  },
  {
    id: "jun_honest_report",
    triggerRef: "debrief/200",
    month: 6,
    title: "Commendable Integrity",
    subtitle: "Debrief 200 · Full Report Filed",
    stationery: "morris-update",
    tier: "beat",
    lines: [
      {
        id: "jun_200_01",
        speaker: "morris",
        text: "Your unedited report was valuable. Sabik's accusations are noise — I assure you he was involved in Cooper's death — yet reporting them took discipline.",
        delivery: "cool composure with a rare razor-thin flash of genuine professional respect, brisk pace",
        musicCue: "morris",
      },
      {
        id: "jun_200_02",
        speaker: "morris",
        text: "Your integrity is commendable. Budgets are stretched thin, but good judgment gets rewarded — I am raising your funding by one.",
        delivery: "crisp dry approval, decisive executive cadence",
      },
    ],
  },
  {
    id: "jun_help_from_sabik",
    triggerRef: "operations/81",
    month: 6,
    title: "Help from Sabik",
    subtitle: "Operations 81 · Unlisted Desk Note",
    stationery: "sabik-note",
    tier: "beat",
    lines: [
      {
        id: "jun_81_01",
        speaker: "sabik",
        text: "My eyes inside Langley tell me you trimmed your May report. Smart move — nice to see somebody looking out for their own necks.",
        delivery: "raspy pleased dry smirk, tight conspiratorial pace",
        musicCue: "sabik",
      },
      {
        id: "jun_81_02",
        speaker: "sabik",
        text: "Need a hand sidestepping Doc Morris's red tape? Check a box and I'll clear a restriction for your turn. No strings attached.",
        delivery: "wired wry generosity, brisk punchy sign-off",
      },
    ],
  },
  {
    id: "jun_box_0006",
    triggerRef: "box/0006",
    month: 6,
    title: "Solo Infiltration",
    subtitle: "Safe Deposit Box 0006 · Sabik's Mexico City Safehouse",
    stationery: "morris-update",
    tier: "setpiece",
    lines: [
      {
        id: "jun_b06_01",
        speaker: "morris",
        text: "Open Box zero-zero-zero-six. We located Sabik's safehouse in Mexico City — delicate work, highest operational security.",
        delivery: "clipped crisp mission briefing, focused urgency",
        musicCue: "morris",
      },
      {
        id: "jun_b06_02",
        speaker: "morris",
        text: "No field teams inside. You go in personally under matching cover, read the security locks room by room, and get out before Mop Up.",
        delivery: "razor-clean tactical instructions, brisk decisive close",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* JULY (Month 7)                                                           */
  /* ------------------------------------------------------------------------ */
  {
    id: "jul_legacy_part2",
    triggerRef: "legacy/07-01",
    month: 7,
    title: "Eyes in the Sky",
    subtitle: "July Briefing · Legacy Deck Part 2",
    stationery: "morris-update",
    tier: "setpiece",
    lines: [
      {
        id: "jul_01_01",
        speaker: "morris",
        text: "Right on the Prague schedule: Soviet control centers just placed reconnaissance satellites into orbit. Elevated monitoring puts every alias at risk.",
        delivery: "cool taut urgency, crisp East Coast precision",
        musicCue: "morris",
      },
      {
        id: "jul_01_02",
        speaker: "morris",
        text: "Apprehend the American defectors and plant a wire on their next control center. Meanwhile, Sabik has resurfaced hunting the Soviet officers who held him.",
        delivery: "brisk economical command, subtle sharp impatience on Sabik's recklessness",
      },
      {
        id: "jul_01_03",
        speaker: "morris",
        text: "His vendetta will draw Moscow's spotlight straight onto our grid. Open Box zero-zero-zero-eight.",
        delivery: "incisive authoritative cue, zero wasted syllables",
      },
    ],
  },
  {
    id: "jul_box_0008",
    triggerRef: "box/0008",
    month: 7,
    title: "A Watchful Sky",
    subtitle: "Safe Deposit Box 0008 · Orbital Surveillance",
    stationery: "morris-update",
    tier: "setpiece",
    lines: [
      {
        id: "jul_b08_01",
        speaker: "morris",
        text: "Whenever a Satellite locks over a region, every city beneath it takes heightened surveillance. Assume open streets are photographed.",
        delivery: "crisp clinical warning, cool steady tempo",
        musicCue: "morris",
      },
      {
        id: "jul_b08_02",
        speaker: "narrator",
        text: "Box zero-zero-zero-eight active. Five orbital Satellite tokens and twelve additional Disease cubes added to the campaign supply.",
        delivery: "brisk clean archival telemetry, matter-of-fact weight",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* AUGUST (Month 8)                                                         */
  /* ------------------------------------------------------------------------ */
  {
    id: "aug_box_0002",
    triggerRef: "box/0002",
    month: 8,
    title: "Belly of the Beast",
    subtitle: "Safe Deposit Box 0002 · Soviet Passport Reveal",
    stationery: "morris-update",
    tier: "showstopper",
    lines: [
      {
        id: "aug_b02_01",
        speaker: "morris",
        text: "We found Sabik's primary headquarters in Leningrad. Open Box zero-zero-zero-two — you are going behind the Iron Curtain.",
        delivery: "clipped electrifying gravity, crisp executive focus",
        musicCue: "reveal",
      },
      {
        id: "aug_b02_02",
        speaker: "morris",
        text: "Inside are crimson Soviet passports with Deep Cover training. Forge your third identity cleanly — you will need it to cross Leningrad's threshold.",
        delivery: "precise brisk authority, commanding clarity",
      },
      {
        id: "aug_b02_03",
        speaker: "morris",
        text: "Find what Sabik is hiding and bring him in if you have the shot. I recommend you practice your Russian.",
        delivery: "razor-dry half-second wit on the last sentence, brisk sign-off",
      },
    ],
  },
  {
    id: "aug_cooper_memo",
    triggerRef: "debrief/123",
    month: 8,
    title: "June 18, 1961",
    subtitle: "Debrief 123 · Cooper's Memo & Sabik at Gunpoint",
    stationery: "sabik-note",
    tier: "showstopper",
    scenePlate: "sabik-hq-memo",
    lines: [
      {
        id: "aug_123_01",
        speaker: "cooper",
        text: "June eighteenth, nineteen sixty-one. Top Secret. Cancel retrieval of Agent Sabik from Siberia. Too valuable on the inside — risk he might not make it, but acceptable, given the time of great need.",
        delivery: "calm flat official dictation — the warm folksy facade stripped down to cold utilitarian steel, crisp and chilling",
        musicCue: "silence",
      },
      {
        id: "aug_123_02",
        speaker: "sabik",
        text: "Now you see why I can't go back. Your buddy Coop left me to rot and expected me to stay on mission. Guess I still am — just off their payroll.",
        delivery: "raspy tense voice from the doorway, bundled in summer heat, bitter controlled venom, tight brisk pace",
        musicCue: "sabik",
      },
      {
        id: "aug_123_03",
        speaker: "sabik",
        text: "The world's burning, the CIA's no cleaner than the damn Soviets, and you waste months chasing me instead of fighting MEDUSA!",
        delivery: "jagged surging anger, frayed tremor in the breath, punchy urgent outburst",
      },
      {
        id: "aug_123_04",
        speaker: "sabik",
        text: "Look — I'm lowering the gun. Good faith: they're building MEDUSA where they held me. Siberia. A place called PEARL Compound. Now get out.",
        delivery: "sharp exhaled drop from rage back to lucid veteran spy, brisk pointed parting line",
      },
    ],
  },
  {
    id: "aug_deployment_report",
    triggerRef: "legacy/08-10",
    month: 8,
    title: "MEDUSA Deployment Report",
    subtitle: "August Aftermath · Connecting the Clues",
    stationery: "morris-update",
    tier: "beat",
    lines: [
      {
        id: "aug_10_01",
        speaker: "morris",
        text: "Langley needs your assessment on how Moscow intends to disperse MEDUSA: jellyfish, Sabik, pollen, or still unknown.",
        delivery: "crisp focused inquiry, zero filler",
        musicCue: "morris",
      },
      {
        id: "aug_10_02",
        speaker: "morris",
        text: "Mark your answer and file it in the Intelligence Folder. We will run down whichever lead you give us.",
        delivery: "economical authoritative close, brisk tempo",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* SEPTEMBER (Month 9) — THE FALSE BOTTOM & COdA                            */
  /* ------------------------------------------------------------------------ */
  {
    id: "sep_pearl_false_bottom",
    triggerRef: "box/0003",
    month: 9,
    title: "The False Bottom — PEARL",
    subtitle: "Box 0003 · Beneath the Tray",
    stationery: "morris-update",
    tier: "showstopper",
    scenePlate: "pearl-compound",
    lines: [
      {
        id: "sep_b03_01",
        speaker: "narrator",
        text: "Safe Deposit Box zero-zero-zero-three is missing from the tray. Lift the insert, pry open the false bottom of the Game Box, and unfold the hidden dossier.",
        delivery: "crisp taut reveal cadence, clear tactile direction with quiet awe",
        musicCue: "pearl",
      },
      {
        id: "sep_b03_02",
        speaker: "morris",
        text: "PEARL Compound, on the edge of Lake Baikal — the heart of Soviet MEDUSA production, and the exact prison where Sabik was held.",
        delivery: "cool steady gravity, crisp precise diction",
      },
      {
        id: "sep_b03_03",
        speaker: "morris",
        text: "Use your Soviet cover, leave zero trace, and expect to return for months. First priority: breach the Records Room and find out what broke Charles Sabik.",
        delivery: "incisive commanding pace, razor focus",
      },
    ],
  },
  {
    id: "sep_coda_log",
    triggerRef: "debrief/182",
    month: 9,
    title: "Subject Alpha: Chuma 0",
    subtitle: "Debrief 182 · PEARL Clinical Log",
    stationery: "debrief-tape",
    tier: "showstopper",
    scenePlate: "pearl-compound",
    lines: [
      {
        id: "sep_182_01",
        speaker: "narrator",
        text: "August tenth, nineteen sixty-one. Testing of Chuma Zero — COdA. Subject Alpha: Sabik, American. Collagen gene trial targeting dermal translucence.",
        delivery: "stark cold clinical intelligence tape, brisk unblinking precision",
        musicCue: "silence",
      },
      {
        id: "sep_182_02",
        speaker: "narrator",
        text: "Day thirty, two hundred cc. Cardiac arrest; subject revived. Near-complete dermal transparency exposing arteries across face and hands — meeting the KGB's request for a 'sufficiently horrific appearance.'",
        delivery: "chillingly flat documentary accuracy, crisp pace that lets the clinical horror speak for itself",
        musicCue: "pearl",
      },
      {
        id: "sep_182_03",
        speaker: "narrator",
        text: "Day forty: COdA suspended — decades from weaponization. Lab ordered to pivot immediately to the Lake Baikal pathogen: Project MEDUSA.",
        delivery: "clean cold archival close, brisk matter-of-fact tempo",
      },
    ],
  },
  {
    id: "sep_chronic_infection",
    triggerRef: "debrief/105",
    month: 9,
    title: "Personal Cost",
    subtitle: "Debrief 105 · PEARL Loading Dock",
    stationery: "debrief-tape",
    tier: "setpiece",
    lines: [
      {
        id: "sep_105_01",
        speaker: "narrator",
        text: "Debrief one-oh-five. You smashed the outbound MEDUSA shipment on the Loading Dock before it reached North America — and inhaled the aerosol doing it.",
        delivery: "taut sober archival readout, crisp brisk pace",
        musicCue: "pearl",
      },
      {
        id: "sep_105_02",
        speaker: "narrator",
        text: "Press a Chronic Infection marker onto your passport cover. No immediate symptoms — for now.",
        delivery: "dry ominous beat on 'for now', clean tight finish",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* OCTOBER (Month 10)                                                       */
  /* ------------------------------------------------------------------------ */
  {
    id: "oct_cuba_distraction",
    triggerRef: "legacy/10-01",
    month: 10,
    title: "Cuba Is a Distraction",
    subtitle: "October Briefing · Brink of Crisis",
    stationery: "morris-update",
    tier: "setpiece",
    lines: [
      {
        id: "oct_01_01",
        speaker: "morris",
        text: "Ignore the front pages. The missiles in Cuba are a distraction — stay locked on your real targets.",
        delivery: "ice-cold executive clarity, clipped brisk authority",
        musicCue: "morris",
      },
      {
        id: "oct_01_02",
        speaker: "morris",
        text: "Interrogate the KGB chief running their satellite grid, and trace a British exporter moving suspicious cargo.",
        delivery: "incisive rapid-fire orders, zero wasted words",
      },
      {
        id: "oct_01_03",
        speaker: "morris",
        text: "Then go back into PEARL's Medical Ward. Moscow must have developed a cure before deploying MEDUSA — find out how far along they are.",
        delivery: "composed certainty with high stakes underneath, crisp tempo",
      },
    ],
  },
  {
    id: "oct_no_cure",
    triggerRef: "debrief/180",
    month: 10,
    title: "No Cure for Anyone",
    subtitle: "Debrief 180 · PEARL Medical Ward",
    stationery: "debrief-tape",
    tier: "showstopper",
    scenePlate: "pearl-compound",
    lines: [
      {
        id: "oct_180_01",
        speaker: "narrator",
        text: "Debrief one-eighty. Inside PEARL's Medical Ward you find filing cabinets full of empty promises mailed to the Kremlin — zero data, zero samples, zero progress.",
        delivery: "stark brisk documentary delivery, sudden cold dread",
        musicCue: "silence",
      },
      {
        id: "oct_180_02",
        speaker: "narrator",
        text: "The scientists are hiding their failure to stay alive. Moscow cannot shield even its own population.",
        delivery: "tight clipped gravity, clear and swift",
        musicCue: "pearl",
      },
      {
        id: "oct_180_03",
        speaker: "narrator",
        text: "If the Soviets launch the weaponized MEDUSA strain, there will be no cure. For anyone.",
        delivery: "measured cold precision on the final two-word sentence, brief crisp stop",
      },
    ],
  },
  {
    id: "oct_lions_tooth",
    triggerRef: "debrief/222",
    month: 10,
    title: "Operation LION'S TOOTH",
    subtitle: "Debrief 222 · KGB Interrogation",
    stationery: "debrief-tape",
    tier: "beat",
    lines: [
      {
        id: "oct_222_01",
        speaker: "narrator",
        text: "Debrief two-twenty-two. Under questioning, the KGB satellite chief broke into a smile — you misread the Control Centers completely.",
        delivery: "crisp tight debrief tempo, sharp revelation",
      },
      {
        id: "oct_222_02",
        speaker: "narrator",
        text: "They are not surveillance hubs. They are the launch backbone for Moscow's global dispersal plan: Operation LION'S TOOTH.",
        delivery: "clean incisive emphasis on 'Operation LION'S TOOTH', brisk finish",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* NOVEMBER (Month 11) — THE GREAT SCHISM                                   */
  /* ------------------------------------------------------------------------ */
  {
    id: "nov_bare_desk_note",
    triggerRef: "legacy/11-01",
    month: 11,
    title: "A Folded Sheet",
    subtitle: "November · No CIA Briefing",
    stationery: "sabik-note",
    tier: "setpiece",
    scenePlate: "november-offer",
    lines: [
      {
        id: "nov_01_01",
        speaker: "narrator",
        text: "November arrives with no red-ruled Langley memo on your desk — only bare wood and one creased note in black ink.",
        delivery: "quiet crisp suspense, stripped-down brisk cadence",
        musicCue: "silence",
      },
      {
        id: "nov_01_02",
        speaker: "sabik",
        text: "Please meet me. I'd like to talk. — Sabik.",
        delivery: "low raspy directness, unexpectedly calm, short and stripped bare",
        musicCue: "sabik",
      },
    ],
  },
  {
    id: "nov_sabik_offer",
    triggerRef: "operations/76",
    month: 11,
    title: "An Offer",
    subtitle: "Operations 76 · Sabik Unmasks",
    stationery: "sabik-note",
    tier: "showstopper",
    scenePlate: "november-offer",
    unmaskedSabik: true,
    lines: [
      {
        id: "nov_76_01",
        speaker: "narrator",
        text: "Sabik pulls back the scarf and collar. Translucent skin stretches over pulsing veins; he catches your stare and cracks a crooked smile.",
        delivery: "stark clean observation, brisk taut stillness",
        musicCue: "silence",
      },
      {
        id: "nov_76_02",
        speaker: "sabik",
        text: "This pretty face? Just a memento of my time in Soviet hands. Look — I'm not your enemy, and neither of us has weeks to waste.",
        delivery: "raspy gallows humor snapping straight into lucid veteran urgency, brisk punchy tempo",
        musicCue: "sabik",
      },
      {
        id: "nov_76_03",
        speaker: "sabik",
        text: "Work with me. Stop burning turns chasing ghosts, I'll get you clear of Langley's bureaucrats, and we kill MEDUSA together.",
        delivery: "tight earnest pitch, frayed coiled energy, crisp clear persuasion",
      },
      {
        id: "nov_76_04",
        speaker: "sabik",
        text: "We won't always follow Doc Morris's rulebook — I won't lie to you. But we'll get the job done. Are you in, or are you theirs?",
        delivery: "sharp direct challenge, taut final question",
      },
    ],
  },
  {
    id: "nov_accept_offer",
    triggerRef: "debrief/242",
    month: 11,
    title: "Crossing the Line",
    subtitle: "Debrief 242 · Open Box 0005",
    stationery: "sabik-note",
    tier: "showstopper",
    unmaskedSabik: true,
    lines: [
      {
        id: "nov_242_01",
        speaker: "sabik",
        text: "Good... good. I swear you won't regret this. Pull Box zero-zero-zero-five out of the tray and get ready to burn the Agency's script.",
        delivery: "sharp relieved exhale shifting immediately into taut operational momentum, brisk pace",
        musicCue: "sabik",
      },
      {
        id: "nov_242_02",
        speaker: "sabik",
        text: "From here on, smile for Doc Morris, play it cool, and follow my cards. Let's get to work.",
        delivery: "raspy focused camaraderie, crisp decisive send-off",
      },
    ],
  },
  {
    id: "nov_decline_offer",
    triggerRef: "debrief/139",
    month: 11,
    title: "Just Like Them",
    subtitle: "Debrief 139 · CIA Branch Locked",
    stationery: "sabik-note",
    tier: "showstopper",
    unmaskedSabik: true,
    lines: [
      {
        id: "nov_139_01",
        speaker: "sabik",
        text: "You're just like them. Every damn word out of Langley's mouth — I swear you'll regret this.",
        delivery: "clenched teeth, raspy flushing fury, tight sharp bite",
        musicCue: "sabik",
      },
      {
        id: "nov_139_02",
        speaker: "narrator",
        text: "Before sunrise, one of your field contacts is found dead. Cross them permanently out of your passport.",
        delivery: "cold crisp debrief verdict, stark and fast",
      },
      {
        id: "nov_139_03",
        speaker: "morris",
        text: "Yes, we were watching you — do not look surprised. You made the right call. Probation is over; shred every Restriction and destroy Box zero-zero-zero-five unopened.",
        delivery: "cool vindicated authority with subtle dry approval, clipped brisk command",
        musicCue: "morris",
      },
    ],
  },
  {
    id: "nov_sabik_sealed_cover",
    triggerRef: "legacy/sealed-11-01",
    month: 11,
    title: "Play It Cool",
    subtitle: "Box 0005 · Double-Crossing Langley",
    stationery: "morris-update",
    tier: "showstopper",
    lines: [
      {
        id: "nov_s01_01",
        speaker: "morris",
        text: "Congratulations are evidently in order — someone upstairs ended your probation over my objections. Also, one of our loyal agents killed Charles Sabik last night.",
        delivery: "frosty clipped irritation masked by executive poise, brisk precise rhythm",
        musicCue: "morris",
      },
      {
        id: "nov_s01_02",
        speaker: "morris",
        text: "I would have preferred him alive, yet it cannot be helped. Destroy your Restrictions and pivot entirely to PEARL and Operation LION'S TOOTH.",
        delivery: "crisp unsentimental pivot to business, tight efficient pace",
      },
      {
        id: "nov_s01_03",
        speaker: "sabik",
        text: "Nice obituary, right? While Morris thinks I'm on a slab, she sent another team into PEARL to grab COdA for Langley — so we're breaking into CIA Headquarters to take it first.",
        delivery: "raspy wicked grin shifting into daring heist urgency, brisk punchy delivery",
        musicCue: "sabik",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* DECEMBER (Month 12) — ONE CHANCE ONLY & CLIMAX                           */
  /* ------------------------------------------------------------------------ */
  {
    id: "dec_cia_finale",
    triggerRef: "legacy/12-01",
    month: 12,
    title: "One Chance Only",
    subtitle: "December Briefing · CIA Branch",
    stationery: "morris-update",
    tier: "showstopper",
    scenePlate: "december-standoff",
    lines: [
      {
        id: "dec_01_01",
        speaker: "morris",
        text: "The clock has run out. Breach PEARL's Laboratory and steal the MEDUSA genome so Moscow can never manufacture another drop.",
        delivery: "taut high-stakes executive command, clipped relentless urgency",
        musicCue: "finale",
      },
      {
        id: "dec_01_02",
        speaker: "morris",
        text: "Simultaneously, stop Operation LION'S TOOTH — one Soviet control center is preparing to launch weather balloons packed with MEDUSA-coated ragweed pollen.",
        delivery: "razor-clear crisis briefing, brisk intense pace",
      },
      {
        id: "dec_01_03",
        speaker: "morris",
        text: "And one final disclosure: John Cooper is alive. Sabik has held him hostage in San Francisco for six months, and now he is fleeing toward Soviet territory with Cooper in tow.",
        delivery: "controlled shock dropped clean and fast, zero melodrama",
      },
      {
        id: "dec_01_04",
        speaker: "morris",
        text: "Bring Sabik down and rescue Cooper if you can. There is no second half of December — you have one chance. Good luck.",
        delivery: "rare stark human weight beneath steel composure, crisp definitive send-off",
      },
    ],
  },
  {
    id: "dec_sabik_finale",
    triggerRef: "legacy/sealed-12-01",
    month: 12,
    title: "One Last Favor",
    subtitle: "December Briefing · Sabik Branch",
    stationery: "sabik-note",
    tier: "showstopper",
    scenePlate: "december-standoff",
    unmaskedSabik: true,
    lines: [
      {
        id: "dec_s01_01",
        speaker: "morris",
        text: "Steal the MEDUSA genome from PEARL and stop LION'S TOOTH's pollen balloons before launch. One chance — fail and there is nothing left to salvage.",
        delivery: "clipped midnight-crisis authority, brisk razor tempo",
        musicCue: "finale",
      },
      {
        id: "dec_s01_02",
        speaker: "sabik",
        text: "Hit MEDUSA and LION'S TOOTH first, no question. But if you can spare the moves, I'm asking one personal favor.",
        delivery: "raspy tense quiet urgency, stripped of sarcasm",
        musicCue: "sabik",
      },
      {
        id: "dec_s01_03",
        speaker: "sabik",
        text: "John Cooper isn't dead. Langley hid your good buddy Coop in protective custody in San Francisco — either to keep him from me or to frame me for his murder.",
        delivery: "taut simmering bitterness, fast punchy clarity",
      },
      {
        id: "dec_s01_04",
        speaker: "sabik",
        text: "Bring him to me. I'm not asking to hurt him — I just... I need him to look at my face and know what his memo did.",
        delivery: "raw human crack underneath the weathered rasp, urgent and vulnerable without slowing down",
      },
    ],
  },
  {
    id: "dec_pearl_lab",
    triggerRef: "debrief/107",
    month: 12,
    title: "The MEDUSA Genome",
    subtitle: "Debrief 107 · PEARL Laboratory",
    stationery: "debrief-tape",
    tier: "setpiece",
    scenePlate: "pearl-compound",
    lines: [
      {
        id: "dec_107_01",
        speaker: "narrator",
        text: "Debrief one-oh-seven. The fatal MEDUSA genome is sealed for deep storage at the CDC; everything left in PEARL's Laboratory burns behind you.",
        delivery: "crisp triumphant crisis readout, brisk urgent pace",
        musicCue: "reveal",
      },
      {
        id: "dec_107_02",
        speaker: "narrator",
        text: "On the way out, lab manifests flag the exact LION'S TOOTH launch coordinates inside the Records Room. Open Door forty-one.",
        delivery: "sharp urgent directive, rapid crisp close",
      },
    ],
  },
  {
    id: "dec_lions_tooth_stopped",
    triggerRef: "debrief/155",
    month: 12,
    title: "Grounded Before Launch",
    subtitle: "Debrief 155 · Operation LION'S TOOTH Halted",
    stationery: "debrief-tape",
    tier: "setpiece",
    lines: [
      {
        id: "dec_155_01",
        speaker: "narrator",
        text: "Debrief one-fifty-five. Your team breached the launch deck minutes before release and neutralized every pollen-loaded weather balloon on the pad.",
        delivery: "clean exhilarated archival dispatch, crisp brisk pace",
        musicCue: "reveal",
      },
      {
        id: "dec_155_02",
        speaker: "narrator",
        text: "Operation LION'S TOOTH is dead. Distribute two Action tokens across the team and finish the mission.",
        delivery: "decisive energetic close, clean tempo",
      },
    ],
  },
  {
    id: "dec_standoff_cia",
    triggerRef: "debrief/181",
    month: 12,
    title: "The Syringe",
    subtitle: "Debrief 181 · Final Confrontation (CIA Branch)",
    stationery: "sabik-note",
    tier: "showstopper",
    scenePlate: "december-standoff",
    unmaskedSabik: true,
    lines: [
      {
        id: "dec_181_01",
        speaker: "narrator",
        text: "Cooper sags half-conscious in Sabik's grip. Wounded and cornered, Sabik presses a loaded syringe toward Cooper's neck, veins pulsing beneath translucent temples.",
        delivery: "taut low-voiced urgency, crisp tense clarity",
        musicCue: "silence",
      },
      {
        id: "dec_181_02",
        speaker: "sabik",
        text: "Listen to me! I was set up — Langley hid him the whole time so you'd never trust me! They betrayed me and they'll betray you too!",
        delivery: "desperate frayed outburst, breathless urgent edge, coiled terror and rage",
        musicCue: "finale",
      },
      {
        id: "dec_181_03",
        speaker: "cooper",
        text: "Charlie... please... I thought we could pull you out in the summer...",
        delivery: "hoarse drugged whisper, guilty worn-out plea, brief and broken",
      },
      {
        id: "dec_181_04",
        speaker: "sabik",
        text: "Look at me — LOOK WHAT THEY DID TO ME! Stop him by force, or try to talk him down. Decide now.",
        delivery: "raw jagged scream snapping into stark silence, fast knife-edge tension",
      },
    ],
  },
  {
    id: "dec_standoff_sabik",
    triggerRef: "debrief/184",
    month: 12,
    title: "You Need to Understand",
    subtitle: "Debrief 184 · Final Confrontation (Sabik Branch)",
    stationery: "sabik-note",
    tier: "showstopper",
    scenePlate: "december-standoff",
    unmaskedSabik: true,
    lines: [
      {
        id: "dec_184_01",
        speaker: "sabik",
        text: "Coop... I spent a year wondering what I'd say if we ever stood in the same room. What you signed off on is unforgivable.",
        delivery: "low raspy trembling quiet, tight restrained intensity",
        musicCue: "silence",
      },
      {
        id: "dec_184_02",
        speaker: "cooper",
        text: "Charlie, God — I didn't know about COdA! You were our only eyes inside Siberia, I made the call I had to make — please!",
        delivery: "shaken defensive plea cracking through his old composure, fast breathless urgency",
      },
      {
        id: "dec_184_03",
        speaker: "sabik",
        text: "No... seeing it isn't enough, is it? You need to really understand.",
        delivery: "chillingly sudden calm as he draws a vial into a syringe, taut crisp pace",
        musicCue: "finale",
      },
      {
        id: "dec_184_04",
        speaker: "sabik",
        text: "This is COdA, Coop. Steady hand. This is what you did to me.",
        delivery: "ice-quiet raspy finality, eerie steadiness, crisp stop before the players choose",
      },
    ],
  },
  {
    id: "dec_cia_force",
    triggerRef: "debrief/144",
    month: 12,
    title: "End of Pursuit",
    subtitle: "Debrief 144 · Force Used",
    stationery: "debrief-tape",
    tier: "setpiece",
    lines: [
      {
        id: "dec_144_01",
        speaker: "narrator",
        text: "Debrief one-forty-four. One shot ends the standoff. Charles Sabik falls — whatever Siberia broke inside him never truly came home.",
        delivery: "stark spare archival finality, brisk sober cadence",
      },
      {
        id: "dec_144_02",
        speaker: "narrator",
        text: "John Cooper is returned to Langley medical. Doctors expect a full physical recovery.",
        delivery: "dry understated close, crisp matter-of-fact tempo",
      },
    ],
  },
  {
    id: "dec_cia_talked_down",
    triggerRef: "debrief/164",
    month: 12,
    title: "Syringe on the Floor",
    subtitle: "Debrief 164 · Sabik Surrenders",
    stationery: "debrief-tape",
    tier: "setpiece",
    lines: [
      {
        id: "dec_164_01",
        speaker: "narrator",
        text: "Debrief one-sixty-four. Twice his thumb tightens on the plunger — then Sabik drops his head, sets the syringe down, and lets Cooper go.",
        delivery: "quiet taut relief, crisp clean documentary clarity",
      },
      {
        id: "dec_164_02",
        speaker: "narrator",
        text: "Before custody takes him, Sabik hands over his last security routes through PEARL. Cooper goes to medical; Sabik goes quietly.",
        delivery: "sober respectful archival cadence, brisk finish",
      },
    ],
  },
  {
    id: "dec_sabik_allowed",
    triggerRef: "debrief/138",
    month: 12,
    title: "Closed Door",
    subtitle: "Debrief 138 · You Walked Out",
    stationery: "sabik-note",
    tier: "setpiece",
    unmaskedSabik: true,
    lines: [
      {
        id: "dec_138_01",
        speaker: "narrator",
        text: "Debrief one-thirty-eight. You shut the door and walked away without looking back. Nothing further is ever logged on John Cooper.",
        delivery: "stark cold archival detachment, brisk clean delivery",
      },
      {
        id: "dec_138_02",
        speaker: "sabik",
        text: "Yeah — I know that wasn't what I promised. Things got raw, and now it's finished. You did good, and I owe you one. I'll be in touch.",
        delivery: "raspy quieter aftermath, unsentimental brisk candor",
      },
    ],
  },
  {
    id: "dec_sabik_stopped",
    triggerRef: "debrief/158",
    month: 12,
    title: "Clean Cover Story",
    subtitle: "Debrief 158 · Sabik Eliminated",
    stationery: "debrief-tape",
    tier: "setpiece",
    lines: [
      {
        id: "dec_158_01",
        speaker: "narrator",
        text: "Debrief one-fifty-eight. Vengeance blinded him to the bigger board — you stop Sabik permanently before the needle touches skin.",
        delivery: "cold crisp field-report tone, brisk pace",
      },
      {
        id: "dec_158_02",
        speaker: "narrator",
        text: "Lying to Langley comes effortlessly now. Dr. Morris suspects the truth, yet you hold every back channel Sabik built — there is little she can touch.",
        delivery: "dry icy intrigue, crisp final beat",
      },
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* EPILOGUES (Debrief 243–252)                                              */
  /* ------------------------------------------------------------------------ */
  {
    id: "epilogue_world_saved",
    triggerRef: "debrief/243",
    month: 12,
    title: "Epilogue: Quiet Skies",
    subtitle: "Debrief 243 · MEDUSA Stopped",
    stationery: "debrief-tape",
    tier: "showstopper",
    lines: [
      {
        id: "epi_243_01",
        speaker: "narrator",
        text: "With the MEDUSA genome captured and LION'S TOOTH grounded, the world rolled into nineteen sixty-three never knowing how close the edge came.",
        delivery: "composed luminous 1962 newsreel clarity, crisp brisk cadence",
        musicCue: "reveal",
      },
      {
        id: "epi_243_02",
        speaker: "narrator",
        text: "The last fatal sample rests beneath the CDC in Atlanta — buried so deep someone would have to blow up the entire building just to find it.",
        delivery: "dry knowing archival precision, understated ominous irony, brisk close",
      },
    ],
  },
  {
    id: "epilogue_partial_plague",
    triggerRef: "debrief/244",
    month: 12,
    title: "Epilogue: A Rare Flu",
    subtitle: "Debrief 244 · Partial Containment",
    stationery: "debrief-tape",
    tier: "showstopper",
    lines: [
      {
        id: "epi_244_01",
        speaker: "narrator",
        text: "Contaminated pollen drifted out on the winter winds — rural towns first, then major cities. Millions died, yet your year's sabotage limited the launch and spared the species.",
        delivery: "sober crisp documentary weight, clean brisk pace",
        musicCue: "pearl",
      },
      {
        id: "epi_244_02",
        speaker: "narrator",
        text: "Washington called it a rare strain of influenza, and Moscow never contradicted the lie. Neither superpower wanted the truth on the wire.",
        delivery: "dry chilling Cold War irony, crisp finish",
      },
    ],
  },
  {
    id: "epilogue_1963_collapse",
    triggerRef: "debrief/250",
    month: 12,
    title: "Epilogue: The Fall of '63",
    subtitle: "Debrief 250 · Global Dispersal",
    stationery: "debrief-tape",
    tier: "showstopper",
    lines: [
      {
        id: "epi_250_01",
        speaker: "narrator",
        text: "In nineteen sixty-three, the world tore open. LION'S TOOTH blanketed every continent, and Moscow pushed troops into the chaos — only for MEDUSA to rebound across its own borders with no cure.",
        delivery: "stark relentless 1962 chronicle tone, crisp devastating economy",
        musicCue: "silence",
      },
      {
        id: "epi_250_02",
        speaker: "narrator",
        text: "More than seventy million died before the final strain burned itself out and the surviving nations began rebuilding from ash.",
        delivery: "quiet dry gravity, crisp clean stop",
      },
    ],
  },
  {
    id: "epilogue_cia_coda",
    triggerRef: "debrief/249",
    month: 12,
    title: "Epilogue: Under Lock and Key",
    subtitle: "Debrief 249 · CIA Branch Finale",
    stationery: "morris-update",
    tier: "showstopper",
    lines: [
      {
        id: "epi_249_01",
        speaker: "narrator",
        text: "Years later, MEDUSA's stray trial strains evolve into four distinct global diseases. The CDC begins assembling rapid crisis teams to keep the new world from falling.",
        delivery: "crisp brisk archival bridge into Pandemic history, clean clarity",
        musicCue: "morris",
      },
      {
        id: "epi_249_02",
        speaker: "morris",
        text: "As a precaution, Langley secured a sample of Moscow's other bioweapon — COdA — under maximum lockdown for thorough study.",
        delivery: "cool razor-composed technocratic certainty, brisk chilling elegance",
      },
      {
        id: "epi_249_03",
        speaker: "morris",
        text: "If anyone ever attempts to weaponize it again, we will be ready. Dismissed, agents.",
        delivery: "clipped serene hubris, crisp haunting final note",
      },
    ],
  },
  {
    id: "epilogue_zodiac",
    triggerRef: "debrief/251",
    month: 12,
    title: "Epilogue: ZODIAC",
    subtitle: "Debrief 251 · Sabik Branch Finale",
    stationery: "sabik-note",
    tier: "showstopper",
    unmaskedSabik: true,
    lines: [
      {
        id: "epi_251_01",
        speaker: "narrator",
        text: "The scattered MEDUSA trial strains mutate into four distinct diseases worldwide, pushing the CDC to build emergency teams for a fragile new era.",
        delivery: "crisp brisk intelligence-tape clarity",
        musicCue: "sabik",
      },
      {
        id: "epi_251_02",
        speaker: "narrator",
        text: "You stayed inside the CIA — only now Sabik's contacts, slush funds, and back channels belong to you. These days, you practically run the building.",
        delivery: "dry sleek Cold War thriller cadence, brisk confident beat",
      },
      {
        id: "epi_251_03",
        speaker: "sabik",
        text: "Inside the system, outside the rules — whatever keeps the lights on. Hell, our little circle even has a name now: ZODIAC.",
        delivery: "raspy wickedly assured parting grin, crisp unforgettable punch on 'ZODIAC'",
      },
    ],
  },
];

/** Maps twin / alternate engine reading refs onto their canonical StoryScene triggerRef. */
const SCENE_REF_ALIASES: Record<string, string> = {
  "operations/61": "operations/60",
  "legacy/01-02": "legacy/01-01",
  "legacy/05-02": "legacy/05-01",
  "legacy/08-01": "box/0002",
  "legacy/09-01": "box/0003",
  "legacy/11-02": "debrief/139",
  "legacy/sealed-11-02": "legacy/sealed-11-01",
  "legacy/12-02": "legacy/12-01",
  "legacy/sealed-12-02": "legacy/sealed-12-01",
  "debrief/245": "debrief/244",
  "debrief/246": "debrief/243",
  "debrief/247": "debrief/244",
  "debrief/248": "debrief/244",
  "debrief/252": "debrief/250",
};

const BY_TRIGGER = new Map<string, StoryScene>(
  STORY_SCENES.map((scene) => [scene.triggerRef, scene]),
);

const BY_ID = new Map<string, StoryScene>(STORY_SCENES.map((scene) => [scene.id, scene]));

export function sceneForReading(ref: string): StoryScene | null {
  const canonical = SCENE_REF_ALIASES[ref] ?? ref;
  return BY_TRIGGER.get(canonical) ?? null;
}

export function sceneById(id: string): StoryScene | null {
  return BY_ID.get(id) ?? null;
}

export function scenesForMonth(month: number): StoryScene[] {
  return STORY_SCENES.filter((scene) => scene.month === month);
}

export function allStoryLines(): { scene: StoryScene; line: StoryLine }[] {
  const out: { scene: StoryScene; line: StoryLine }[] = [];
  for (const scene of STORY_SCENES) {
    for (const line of scene.lines) {
      out.push({ scene, line });
    }
  }
  return out;
}
