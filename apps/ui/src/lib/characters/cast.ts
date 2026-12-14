export type CharacterId = "coop" | "morris" | "sabik" | "narrator";
export type StationeryKind = "coop-memo" | "morris-update" | "sabik-note" | "debrief-tape";

export type CharacterPoseMap = {
  coop: "commanding" | "warm" | "grim";
  morris: "clinical" | "stern" | "impressed";
  sabik: "shadowed" | "bitter" | "intense";
  narrator: never;
};

export type PoseFor<C extends CharacterId> = CharacterPoseMap[C];
export type PoseId = CharacterPoseMap[CharacterId];

export type SpeakerPose = {
  [C in CharacterId]: [PoseFor<C>] extends [never]
    ? { speaker: C; pose?: undefined }
    : { speaker: C; pose?: PoseFor<C> };
}[CharacterId];

export type CharacterPose<P extends PoseId = PoseId> = {
  id: P;
  label: string;
  src: string;
};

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

export type CharacterBeat<P extends PoseId = PoseId> = {
  id: string;
  month: string;
  code: string;
  title: string;
  line: string;
  direction: string;
  pose?: P;
  unmasked?: boolean;
};

export type CastMemberFor<C extends CharacterId> = {
  id: C;
  name: string;
  callsign: string;
  side: "left" | "right" | "center";
  stationery: StationeryKind;
  portraitUrl?: string;
  cutoutUrl?: string;
  unmaskedPortraitUrl?: string;
  unmaskedCutoutUrl?: string;
  poses?: readonly CharacterPose<PoseFor<C>>[];
  speechRate: number;
  speechPitch: number;
  voiceBrief: VoiceBrief;
  beats: readonly CharacterBeat<PoseFor<C>>[];
};

export type CastMember = { [C in CharacterId]: CastMemberFor<C> }[CharacterId];

export function characterPoseFor(actor: CastMember, poseId: PoseId | undefined, ref: string) {
  if (actor.id === "narrator" && poseId === undefined) return undefined;
  const pose = actor.poses?.find((entry) => entry.id === poseId);
  if (!pose?.src) throw new Error(`Missing pose "${poseId ?? "unspecified"}" for ${actor.id} in ${ref}`);
  return pose;
}

/**
 * Canonical 1962 cast metadata: distinct stationery, visual silhouettes, pose sets, and brisk voice briefs.
 */
export const CAST_ROSTER: readonly CastMember[] = [
  {
    id: "coop",
    name: 'John Cooper ("Coop")',
    callsign: "CMO · LANGLEY DESK 4",
    side: "left",
    stationery: "coop-memo",
    portraitUrl: "/art/characters/coop-cutout.webp",
    cutoutUrl: "/art/characters/coop-cutout.webp",
    poses: [
      { id: "commanding", label: "Commanding", src: "/art/characters/coop-cutout.webp" },
      { id: "warm", label: "Mentor", src: "/art/characters/coop-warm.webp" },
      { id: "grim", label: "Grim", src: "/art/characters/coop-grim.webp" },
    ],
    speechRate: 1.22,
    speechPitch: 0.92,
    voiceBrief: {
      label: "Barking Staccato Desk Chief",
      displayName: "PLS0 John Cooper Desk Chief",
      gender: "male",
      languageCode: "en-US",
      accent: "American",
      tone: "punchy, gravelly, brassy mid-baritone newsroom bark with cigar-weathered grit, sharp nasal edge, and rapid-fire staccato authority",
      designPrompt:
        "An abrasive, high-energy, fast-talking American man in his early 50s with the iconic barking voice of a cigar-chomping 1962 big-city newspaper editor and hard-boiled desk chief. Punchy, gravelly mid-baritone with a tight, brassy, slightly nasal projection that cuts across a noisy room, crisp hard consonants, and theatrical stage presence. Speaks in rapid-fire, clipped staccato bursts with zero patience and zero slow movie-trailer drawl — sudden dynamic snaps, biting dry wit, and commanding gruff authority.",
      defaultDelivery:
        "fast rapid-fire staccato newsroom-editor bark, clipped hard consonants, gravelly high-energy mid-baritone projection, brisk impatient tempo, sudden punchy emphasis, never slow or drawling",
    },
    beats: [
      {
        id: "coop-prologue",
        month: "PROLOGUE",
        code: "00-01",
        title: "Desk Four",
        pose: "commanding",
        line: "Coffee's burnt, accounting lost your clearances again, and Moscow's already moving pieces in Prague! Keep your passports dry, call me Coop, and get on that plane before brass changes their mind!",
        direction:
          "Fast, clipped, exasperated rapid-fire bark — firing complaints off like bullets, accelerating impatiently and snapping hard on 'get on that plane' with loud brassy gruff energy",
      },
      {
        id: "coop-budget",
        month: "MARCH",
        code: "03-07",
        title: "Discretionary Budget",
        pose: "warm",
        line: "Don't ask accounting where this cash came from — just buy yourselves a safehouse where the Soviets aren't looking! I'll chew out a Senate committee before I read your names on a casualty slip.",
        direction:
          "Brisk, conspiratorial gravelly growl snapping rapidly into fierce, loud desk-pounding loyalty — fast staccato rhythm, sharp sardonic bite on 'Senate committee'",
      },
      {
        id: "coop-promotion",
        month: "FIELD OFFICE",
        code: "06",
        title: "A promotion",
        pose: "warm",
        line: "Look at you. You’ve gone global! I put you in for a promotion. Headquarters sent two decks of cards. Between us, I’d take the cards. Double Agent’s yours. Mix and match now, or switch ’em any time in Settings.",
        direction: "Warm, proud, conspiratorial desk chief. Quick and conversational, a dry little pause before Headquarters, with a grin on I’d take the cards. Finish brightly, like a friendly tip.",
      },
      {
        id: "coop-d123",
        month: "AUGUST",
        code: "D123",
        title: "Extraction Denied",
        pose: "grim",
        line: "Cancel retrieval of Agent Sabik from captivity in Siberia. Sabik is too valuable as an asset on the inside. He has a front-row seat to Soviet plans and is well-versed in counter-interrogation techniques. We can pull him out in the summer of '62. It's a risk he might not make it, but acceptable, given the time of great need.",
        direction:
          "Ice-cold, deadpan, lowered grim voice — sudden chilling drop out of his usual bluster into quiet, clipped, brisk bureaucratic steel; no yelling; pronounce 'Sabik' as 'SAH-bik'",
      },
    ],
  },
  {
    id: "morris",
    name: "Dr. Helen Morris",
    callsign: "DIRECTORATE · COMMAND",
    side: "right",
    stationery: "morris-update",
    portraitUrl: "/art/characters/morris-cutout.webp",
    cutoutUrl: "/art/characters/morris-cutout.webp",
    poses: [
      { id: "clinical", label: "Clinical", src: "/art/characters/morris-cutout.webp" },
      { id: "stern", label: "Stern", src: "/art/characters/morris-stern.webp" },
      { id: "impressed", label: "Impressed", src: "/art/characters/morris-impressed.webp" },
    ],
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
    beats: [
      {
        id: "morris-may",
        month: "MAY",
        code: "05-01",
        title: "Change of Command",
        pose: "stern",
        line: "Cooper's sentimental improvisations conclude this morning. Langley has been breached, a rogue asset is loose, and you have three objectives before month's end. I suggest you stop blinking and get to work.",
        direction:
          "Brisk, clipped, rapid executive command delivered cleanly with zero long pauses or heavy inhales, sharp dry sting on the close",
      },
      {
        id: "morris-oct",
        month: "OCTOBER",
        code: "10-06",
        title: "Infrared Goggles",
        pose: "impressed",
        line: "Your field discipline in Leningrad was, unexpectedly, thorough. I have personally signed off on prototype night optics for your dossier. Do not give me cause to regret expediting them.",
        direction:
          "Brisk, clipped executive poise with zero drawn-out pauses or audible inhales, concise measured approval turning into a crisp warning",
      },
    ],
  },
  {
    id: "sabik",
    name: "Agent Charles Sabik",
    callsign: "EX-CIA · ROGUE",
    side: "left",
    stationery: "sabik-note",
    portraitUrl: "/art/characters/sabik-hidden-cutout.webp",
    cutoutUrl: "/art/characters/sabik-hidden-cutout.webp",
    unmaskedPortraitUrl: "/art/characters/sabik-bitter.webp",
    unmaskedCutoutUrl: "/art/characters/sabik-bitter.webp",
    poses: [
      { id: "shadowed", label: "Shadowed", src: "/art/characters/sabik-hidden-cutout.webp" },
      { id: "bitter", label: "Bitter", src: "/art/characters/sabik-bitter.webp" },
      { id: "intense", label: "Intense", src: "/art/characters/sabik-intense.webp" },
    ],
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
    beats: [
      {
        id: "sabik-hidden",
        month: "JULY",
        code: "DEAD DROP",
        title: "Under the Door",
        pose: "shadowed",
        line: "Check the dates on your Langley cables before you salute Doc Morris. MEDUSA isn't a flu — it's an iron cage, and good old Coop signed the lock. Meet me alone. I'd like to talk.",
        direction:
          "Low urgent whisper-rasp from the shadows, sardonic sting on 'good old Coop', taut warning",
        unmasked: false,
      },
      {
        id: "sabik-unmasked",
        month: "NOVEMBER",
        code: "OPS 76",
        title: "An Offer",
        pose: "bitter",
        line: "Go ahead — stare at this pretty face. That's what Siberian 'research' buys when Langley cancels your ticket home. Help me burn PEARL to ash, or get out of my way.",
        direction:
          "Bitter dark laugh on the opening line turning into raw fierce resolve on the ultimatum",
        unmasked: true,
      },
      {
        id: "sabik-standoff",
        month: "DECEMBER",
        code: "DEBRIEF 181",
        title: "Reckoning",
        pose: "intense",
        line: "You signed the cable, Coop! Look at what your arithmetic did to a human being — and tell these rookies who the real monster is.",
        direction:
          "Fierce desperate confrontation, voice tight and ragged with righteous fury on 'You signed the cable, Coop!', urgent dramatic pause before 'who the real monster is'",
        unmasked: true,
      },
    ],
  },
  {
    id: "narrator",
    name: "Archive Tape",
    callsign: "N4245.4 · NAGRA III",
    side: "center",
    stationery: "debrief-tape",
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
    beats: [
      {
        id: "narrator-d182",
        month: "SEPTEMBER",
        code: "D182",
        title: "Subject Alpha",
        line: "August 10, 1961. Testing of Chuma Zero, codename COdA. Subject Alpha: Sabik. American. Day thirty, trial three: near complete transparentization of dermis. Proceed with pathogen retrieved from Lake Baikal for Projekt Medusa.",
        direction:
          "Brisk, clipped, matter-of-fact 1962 magnetic-tape archival dictation at a brisk steady broadcast tempo with zero drawn-out pauses between sentences",
      },
    ],
  },
] as const;
