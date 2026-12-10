export type CharacterId = "coop" | "morris" | "sabik" | "narrator";
export type StationeryKind = "coop-memo" | "morris-update" | "sabik-note" | "debrief-tape";

export type VoiceBrief = {
  label: string;
  displayName: string;
  gender: "male" | "female";
  languageCode: string;
  accent: string;
  tone: string;
  designPrompt: string;
  defaultDelivery: string;
  radioEffect?: boolean;
};

export type CharacterBeat = {
  id: string;
  month: string;
  code: string;
  title: string;
  line: string;
  direction: string;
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
  cutoutUrl?: string;
  unmaskedPortraitUrl?: string;
  unmaskedCutoutUrl?: string;
  silhouette: string;
  vocalRegister: string;
  deliveryPace: string;
  speechRate: number;
  speechPitch: number;
  voiceBrief: VoiceBrief;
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
    role: "Initial CIA Case Management Officer & desk chief",
    eraSpan: "PROLOGUE – APRIL",
    stationery: "coop-memo",
    stationeryLabel: "Coffee-ringed manila briefing card with paper-clipped warm portrait",
    portraitUrl: "/art/characters/coop.webp",
    cutoutUrl: "/art/characters/coop-cutout.webp",
    silhouette: "Late 40s–50s · flat-top crew cut with silver temples, crisp mustache, rolled sleeves, suspenders, unlit cigar",
    vocalRegister: "Barkeeping 1960s newsroom baritone — punchy, staccato, cigar-gravel edge",
    deliveryPace: "Rapid-fire desk-chief bark (classic J. Jonah Jameson snap) with dry loyalty underneath",
    speechRate: 1.15,
    speechPitch: 0.9,
    voiceBrief: {
      label: "Staccato 1962 Desk Chief",
      displayName: "PLS0 John Cooper",
      gender: "male",
      languageCode: "en-US",
      accent: "New York American",
      tone: "gruff rapid-fire gravelly mid-baritone office chief with punchy staccato energy",
      designPrompt:
        "A boisterous, gruff American man in his early 50s with a gravelly, booming mid-baritone voice and crisp New York / Mid-Atlantic snap. Fast staccato newsroom-editor cadence, sharp humorous impatience, emphatic punch on key words, and warm fiercely protective loyalty beneath a loud exterior.",
      defaultDelivery:
        "rapid-fire staccato chief bark, punchy gravelly emphasis, energetic brisk phrasing, never slow",
    },
    traits: [
      "Blustery, cigar-chewing desk chief who snaps at red tape while quietly sliding off-the-books safehouse money to his rookies.",
      "Hardened post-war utilitarian underneath — cancelled Sabik's 1961 Siberian extraction for cold strategic math.",
    ],
    beats: [
      {
        id: "coop-prologue",
        month: "PROLOGUE",
        code: "00-01",
        title: "Welcome to Desk Four",
        line: "Coffee's burnt, accounting lost your clearances again, and Moscow's already moving pieces in Prague! Keep your passports dry, call me Coop, and get on that plane before brass changes their mind!",
        direction:
          "Brisk, barky, impatient desk chief barking orders across a cluttered 1962 office with gruff affectionate energy",
      },
      {
        id: "coop-budget",
        month: "MARCH",
        code: "03-07",
        title: "Off-the-Books Discretionary Budget",
        line: "Don't ask accounting where this cash came from — just buy yourselves a safehouse where the Soviets aren't looking! I'll chew out a Senate committee before I read your names on a casualty slip.",
        direction:
          "Conspiratorial gruff growl rising into fierce loyal bark, fast emphatic rhythm",
      },
      {
        id: "coop-d123",
        month: "AUGUST",
        code: "D123",
        title: "Cancelled Extraction Memo",
        line: "Request to extract Agent C. Sabik from Novosibirsk sector is hereby denied. Asset value inside Soviet lab exceeds recovery odds. Risk deemed acceptable, given the time of great need.",
        direction:
          "Sober, clipped, flatly official dictation — all bluster stripped away into cold quiet steel",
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
    cutoutUrl: "/art/characters/morris-cutout.webp",
    silhouette: "Mid 40s · sculpted silver-streaked chignon, tortoiseshell cat-eye frames, tailored charcoal blazer, pearl pin",
    vocalRegister: "Razor-crisp cool alto; immaculate East Coast academic precision, icy dry wit",
    deliveryPace: "Surgical & clipped — Hitchcock-cool authority that never raises its voice",
    speechRate: 1.14,
    speechPitch: 1.04,
    voiceBrief: {
      label: "Surgical 1962 Directorate Alto",
      displayName: "PLS0 Dr Helen Morris",
      gender: "female",
      languageCode: "en-US",
      accent: "Mid-Atlantic American",
      tone: "cool incisive Mid-Atlantic alto with razor-dry composed executive authority",
      designPrompt:
        "A poised, formidable American woman in her mid-40s with a smooth, cool, impeccably articulated Mid-Atlantic alto voice. Crisp academic precision, understated executive command, calm surgical rhythm, and razor-dry wit without ever raising her volume.",
      defaultDelivery:
        "brisk clipped surgical precision, crisp rapid executive diction, zero hesitation or heavy breathing, subtle dry wit",
    },
    traits: [
      "Formidable executive scientist who torches Cooper's slush fund on day one and runs operations like an operating theater.",
      "Fiercely competent under catastrophe with understated respect for results — undone by technocratic hubris over COdA.",
    ],
    beats: [
      {
        id: "morris-may",
        month: "MAY",
        code: "05-01",
        title: "UPDATE: Change of Command",
        line: "Cooper's sentimental improvisations conclude this morning. Langley has been breached, a rogue asset is loose, and you have three objectives before month's end. I suggest you stop blinking and get to work.",
        direction:
          "Brisk, clipped, rapid executive command delivered cleanly with zero long pauses or heavy inhales, sharp dry sting on the close",
      },
      {
        id: "morris-oct",
        month: "OCTOBER",
        code: "10-06",
        title: "Authorization: Infrared Goggles",
        line: "Your field discipline in Leningrad was, unexpectedly, thorough. I have personally signed off on prototype night optics for your dossier. Do not give me cause to regret expediting them.",
        direction:
          "Brisk, clipped executive poise with zero drawn-out pauses or audible inhales, concise measured approval turning into a crisp warning",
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
    cutoutUrl: "/art/characters/sabik-hidden-cutout.webp",
    unmaskedPortraitUrl: "/art/characters/sabik-unmasked.webp",
    unmaskedCutoutUrl: "/art/characters/sabik-unmasked-cutout.webp",
    silhouette: "Late 30s · shadowed trenchcoat & damp fedora in winter snow → gaunt translucent skin & haunted eyes Nov+",
    vocalRegister: "Raspy, smoke-frayed tenor-baritone; wired lucidity & dark gallows humor",
    deliveryPace: "Taut & urgent — quiet coiled intensity with sudden biting flashes",
    speechRate: 1.12,
    speechPitch: 0.94,
    voiceBrief: {
      label: "Haunted Wired Cold War Rogue",
      displayName: "PLS0 Agent Charles Sabik",
      gender: "male",
      languageCode: "en-US",
      accent: "American",
      tone: "raspy frayed tenor-baritone carrying taut sardonic wit and haunted resolve",
      designPrompt:
        "A weathered, intense American man in his late 30s with a low, raspy, winter-frayed tenor-baritone voice. Close-mic coiled urgency, bitter dry gallows humor, sharp lucid delivery, and raw haunted grit from surviving years in isolation.",
      defaultDelivery:
        "taut close-mic rasp, coiled urgent intensity, bitter sardonic bite, haunted lucidity",
    },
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
        line: "Check the dates on your Langley cables before you salute Doc Morris. MEDUSA isn't a flu — it's an iron cage, and good old Coop signed the lock. Meet me alone. I'd like to talk.",
        direction:
          "Low urgent whisper-rasp from the shadows, sardonic sting on 'good old Coop', taut warning",
        unmasked: false,
      },
      {
        id: "sabik-unmasked",
        month: "NOVEMBER",
        code: "OPS 76",
        title: "AN OFFER · COdA Unmasking",
        line: "Go ahead — stare at this pretty face. That's what Siberian 'research' buys when Langley cancels your ticket home. Help me burn PEARL to ash, or get out of my way.",
        direction:
          "Bitter dark laugh on the opening line turning into raw fierce resolve on the ultimatum",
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
    silhouette: "Unseen — physical Nagra III tape-reel plate & archive typescript (never competes with cast portraits)",
    vocalRegister: "Crisp 1962 Nagra III archival briefing voice — warm broadcast neutrality",
    deliveryPace: "Measured-brisk — clean intelligence-tape clarity with zero melodrama",
    speechRate: 1.12,
    speechPitch: 0.98,
    voiceBrief: {
      label: "1962 Nagra III Archive Tape",
      displayName: "PLS0 Debrief Narrator",
      gender: "male",
      languageCode: "en-US",
      accent: "Transatlantic American",
      tone: "restrained crisp 1960s archival documentary narrator with broadcast clarity",
      designPrompt:
        "A composed, clear American male documentary narrator in his late 40s with clean mid-century broadcast baritone diction. Calm, objective, crisp articulation with understated gravitas, sounding like a classic 1960s archival tape briefing.",
      defaultDelivery:
        "brisk crisp 1962 archival dictation, tight clean broadcast cadence around 180 words per minute, zero long pauses or dead air",
      radioEffect: true,
    },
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
        line: "August 10, 1961. Testing of Chuma Zero, codename COdA. Subject Alpha: Sabik. American. Day thirty, trial three: near complete transparentization of dermis. Proceed with pathogen retrieved from Lake Baikal for Projekt Medusa.",
        direction:
          "Brisk, clipped, matter-of-fact 1962 magnetic-tape archival dictation at a brisk steady broadcast tempo with zero drawn-out pauses between sentences",
      },
    ],
  },
] as const;
