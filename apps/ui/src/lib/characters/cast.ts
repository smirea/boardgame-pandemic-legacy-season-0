export type CharacterId = "coop" | "morris" | "sabik" | "narrator";
export type StationeryKind = "coop-memo" | "morris-update" | "sabik-note" | "debrief-tape";

export type CharacterBeat = {
  id: string;
  month: string;
  code: string;
  title: string;
  line: string;
  unmasked?: boolean;
};

export type CastMember = {
  id: CharacterId;
  name: string;
  callsign: string;
  role: string;
  eraSpan: string;
  stationery: StationeryKind;
  stationeryLabel: string;
  portraitUrl?: string;
  unmaskedPortraitUrl?: string;
  silhouette: string;
  vocalRegister: string;
  deliveryPace: string;
  speechRate: number;
  speechPitch: number;
  traits: readonly [string, string];
  beats: readonly CharacterBeat[];
};

/**
 * Canonical 1962 cast metadata strictly synchronized with `docs/CHARACTERS.md` and `docs/game/records/`.
 */
export const CAST_ROSTER: readonly CastMember[] = [
  {
    id: "coop",
    name: 'John Cooper ("Coop")',
    callsign: "CMO · LANGLEY DESK 4",
    role: "Initial CIA Case Management Officer & mentor",
    eraSpan: "PROLOGUE – APRIL",
    stationery: "coop-memo",
    stationeryLabel: "Coffee-ringed manila briefing card with paper-clipped warm portrait",
    portraitUrl: "/art/characters/coop.webp",
    silhouette: "Late 40s–50s · rumpled tweed, modest bowtie, thick mustache, kindly tired eyes",
    vocalRegister: "Warm mid-baritone, subtle Mid-Atlantic / Heartland gravel",
    deliveryPace: "Conversational-brisk — easygoing hallway handler, never drawls",
    speechRate: 1.08,
    speechPitch: 0.88,
    traits: [
      "Avuncular mentor who shields rookies from Langley red tape and slips off-the-books budget.",
      "Hardened post-war utilitarian underneath — cancelled Sabik's 1961 Siberian extraction for cold strategic math.",
    ],
    beats: [
      {
        id: "coop-prologue",
        month: "PROLOGUE",
        code: "00-01",
        title: "Welcome to Desk Four",
        line: "Coffee's burnt and Langley forgot your clearances again, so keep your passports dry and watch Prague. Call me Coop — let's get you kids into the field before brass changes their mind.",
      },
      {
        id: "coop-budget",
        month: "MARCH",
        code: "03-07",
        title: "Off-the-Books Discretionary Budget",
        line: "Don't tell accounting where this came from. Buy yourselves a safehouse or two where the Soviets aren't looking — I'd rather take heat from a committee than read your names on a casualty slip.",
      },
      {
        id: "coop-d123",
        month: "AUGUST",
        code: "D123",
        title: "Cancelled Extraction Memo",
        line: "Request to extract Agent C. Sabik from Novosibirsk sector is hereby denied. Asset value inside Soviet lab exceeds recovery odds. Risk deemed acceptable, given the time of great need.",
      },
    ],
  },
  {
    id: "morris",
    name: "Dr. Helen Morris",
    callsign: "DIRECTORATE · OPERATIONS COMMAND",
    role: "Senior CIA handler & scientist-administrator assuming command in May",
    eraSpan: "MAY – DECEMBER",
    stationery: "morris-update",
    stationeryLabel: "Immaculate manila UPDATE with crimson hairline rule & crisp red-framed portrait",
    portraitUrl: "/art/characters/morris.webp",
    silhouette: "Mid 40s · tailored dark blazer, neat 1962 bob, pearl studs, resolute observant gaze",
    vocalRegister: "Crisp, cool alto; precise East Coast academic diction, zero filler",
    deliveryPace: "Clipped & brisk — economical authority, never wastes a syllable",
    speechRate: 1.16,
    speechPitch: 1.06,
    traits: [
      "Formidable executive scientist who burns Cooper's slush fund on day one and demands discipline.",
      "Fiercely competent under catastrophe with razor-dry respect for results — undone by technocratic hubris over COdA.",
    ],
    beats: [
      {
        id: "morris-may",
        month: "MAY",
        code: "05-01",
        title: "UPDATE: Change of Command",
        line: "Cooper's informal arrangements end today. Langley has been breached, a rogue operative is loose, and you have three objectives this month. Be aware that I have high expectations.",
      },
      {
        id: "morris-oct",
        month: "OCTOBER",
        code: "10-06",
        title: "Authorization: Infrared Goggles",
        line: "Your field discipline in Leningrad was commendable. I have personally signed off on prototype night optics for your dossier — do not make me regret expediting them.",
      },
    ],
  },
  {
    id: "sabik",
    name: "Agent Charles Sabik",
    callsign: "EX-CIA · DEAD-DROP ROGUE",
    role: "Former decorated CIA operative scarred by PEARL COdA human trials",
    eraSpan: "UNSEEN EARLY · AUG–DEC",
    stationery: "sabik-note",
    stationeryLabel: "Creased folded dead-drop paper, bare dark ink script — face unseen until November Ops 76",
    portraitUrl: "/art/characters/sabik-hidden.webp",
    unmaskedPortraitUrl: "/art/characters/sabik-unmasked.webp",
    silhouette: "Late 30s · unseen early dead-drop notes → gaunt translucent skin & visible veins Nov+",
    vocalRegister: "Raspy, taut tenor-baritone; frayed edges, dry cough early, wired lucidity",
    deliveryPace: "Urgent & tight — punchy clauses, brief tense stops only on shock lines",
    speechRate: 1.12,
    speechPitch: 0.94,
    traits: [
      "Volatile one-man wrecking crew willing to torch Langley stockpiles to stop MEDUSA.",
      "Lucid veteran tactician carrying bitter gallows humor and raw human grief over Cooper's betrayal.",
    ],
    beats: [
      {
        id: "sabik-hidden",
        month: "JULY",
        code: "DEAD DROP",
        title: "Folded Note Under Door",
        line: "Check the dates on your Langley cables before you trust Doc Morris. MEDUSA isn't a flu — it's an iron cage, and your good buddy Coop signed the lock. Please meet me. I'd like to talk.",
        unmasked: false,
      },
      {
        id: "sabik-unmasked",
        month: "NOVEMBER",
        code: "OPS 76",
        title: "AN OFFER · COdA Unmasking",
        line: "Go ahead — stare at this pretty face. That's what Siberian 'research' buys when Langley cancels your ticket home. Help me burn PEARL to ash, or step aside.",
        unmasked: true,
      },
    ],
  },
  {
    id: "narrator",
    name: "Station / Debrief Narrator",
    callsign: "DEBRIEF BOOK · N4245.4",
    role: "Neutral 1962 intelligence archive voice for Debrief Book readings & rulings",
    eraSpan: "FULL CAMPAIGN",
    stationery: "debrief-tape",
    stationeryLabel: "Nagra III field reel-to-reel plate paired with Debrief Book N4245.4 newsprint",
    silhouette: "Unseen — physical tape-reel plate & archive typescript (never competes with cast portraits)",
    vocalRegister: "Clean, understated mid-century intelligence-tape / newsreel neutrality",
    deliveryPace: "Crisp & brisk — clear, matter-of-fact tempo that gets out of the way",
    speechRate: 1.14,
    speechPitch: 0.98,
    traits: [
      "Restrained archival clarity keeping mechanical rulings and debrief consequences crystal clear.",
      "Zero theatrical melodrama — lets character voices and table silence carry the dramatic peaks.",
    ],
    beats: [
      {
        id: "narrator-d182",
        month: "SEPTEMBER",
        code: "D182",
        title: "PEARL Clinical Log · Subject Alpha",
        line: "August 10, 1961. Testing of Chuma 0 (COdA). Subject Alpha: Sabik. American. Day 30, trial 3: near complete transparentization of dermis. Proceed with pathogen retrieved from Lake Baikal for PROJEKT MEDUSA.",
      },
    ],
  },
] as const;
