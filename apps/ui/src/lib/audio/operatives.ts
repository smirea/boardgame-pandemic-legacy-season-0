import type { Affiliation, Person } from "@repo/game";

export const deliveries = {
  select: ["Selection", "a personal calling card, quietly winning over your new partner"],
  greet: ["Rendezvous", "spot a familiar face in a crowd, warm surprise"],
  again: ["Reunion", "tease a friend you keep running into, under your breath"],
  leave: ["Parting", "a casual goodbye over the shoulder, already moving"],
  thanks: ["Intel received", "grateful aside as a colleague slips you a card"],
  danger: ["Danger", "warn your partner urgently without attracting attention"],
  switch: ["New cover", "trying on a new identity with private satisfaction"],
  scratch: ["Cover lost", "sharp intake of breath, someone nearly recognized you"],
  burned: ["Burned", "the name you lived under is gone, a controlled flash of grief"],
  upgrade: ["New asset", "pleased surprise at a useful new resource"],
  clear: ["Last agent gone", "an involuntary exclamation of relief, exhale"],
  turn: ["Taking the lead", "a brisk aside to your partner as you take charge"],
} as const;

export type Reaction = keyof typeof deliveries;
export const reactions = Object.keys(deliveries) as Reaction[];
export type OperativeLine = { person: Person; affiliation: Affiliation; reaction: Reaction };

type Profile = {
  character: string;
  american: string;
  european: string;
  lines: Record<Reaction, string>;
};

export const profiles: Record<Person, Profile> = {
  marcel: {
    character: "A smooth, intimate mid-baritone of thirty-five, velvet with a trace of nasal brass. Buoyant pickup, lets the last word fall away like the end of a private joke. A charming cardsharp.",
    american: "American from Baltimore",
    european: "French from Paris",
    lines: {
      select: "I can get us a table.",
      greet: "Well, there's a face I trust.",
      again: "Well, aren't we lucky?",
      leave: "Save my seat.",
      thanks: "I owe you dinner.",
      danger: "Easy. We're drawing a crowd.",
      switch: "Ask for me by name.",
      scratch: "Oh, he knows me.",
      burned: "So much for that gentleman.",
      upgrade: "Now that's an ace.",
      clear: "Ha! Just us.",
      turn: "I'll open.",
    },
  },
  helen: {
    character: "A native Midwestern American woman, forty years old. Unmistakable Chicago vowels, fully voiced American R sounds, clear firm low contralto. The quick wry delivery of a Chicago newspaper editor who catches everything.",
    american: "American from Chicago",
    european: "Austrian from Vienna",
    lines: {
      select: "I made the reservations yesterday.",
      greet: "Ah. Right on the minute.",
      again: "We must stop meeting like this.",
      leave: "Give me a minute's start.",
      thanks: "Precisely what I wanted. Thank you.",
      danger: "Don't turn around.",
      switch: "My references are impeccable.",
      scratch: "That was indiscreet.",
      burned: "Strike that name from the list.",
      upgrade: "Oh, how very useful.",
      clear: "And that's the last of them.",
      turn: "Allow me.",
    },
  },
  grant: {
    character: "A thirty-year-old track coach, high bright tenor, forward and ringing, little catches of breath between fast bursts. Eager to be first out of the car, bravado just barely covering his nerves.",
    american: "American from Minnesota",
    european: "Swedish from Stockholm",
    lines: {
      select: "I can be packed in five.",
      greet: "Hey! You made it!",
      again: "How'd you beat me here?",
      leave: "Race you back!",
      thanks: "Boy, did I need that.",
      danger: "Hold it! Too many eyes.",
      switch: "Go on, try to place me.",
      scratch: "Yikes! That close?",
      burned: "I liked that name.",
      upgrade: "Can I try it now?",
      clear: "Woo! We're clear!",
      turn: "I'm up? Good!",
    },
  },
  walter: {
    character: "A fifty-eight-year-old analyst with a reedy, slightly pinched upper baritone, dry papery grain and precise little pauses. Quietly delighted by a pattern, even in trouble. A hesitant start and a very certain finish.",
    american: "American from Philadelphia",
    european: "Swiss German from Zurich",
    lines: {
      select: "I brought the original figures.",
      greet: "Oh, good. A second opinion.",
      again: "Statistically rather unlikely.",
      leave: "I'll send you my notes.",
      thanks: "Ah! The missing page.",
      danger: "I count three. At least.",
      switch: "Even the dates agree.",
      scratch: "I miscalculated.",
      burned: "Well. Close that file.",
      upgrade: "That simplifies things.",
      clear: "Zero. Lovely number.",
      turn: "By my reckoning...",
    },
  },
  simone: {
    character: "A thirty-two-year-old night owl with a smoky mezzo voice, soft husky edges, lazy swing and sudden bright melodic leaps. Speaks like a jazz pianist who knows the value of a rest. Enjoys danger a little too much.",
    american: "American from New Orleans",
    european: "Italian from Milan",
    lines: {
      select: "I do my best work after midnight.",
      greet: "Oh, look what the tide brought in.",
      again: "Back for an encore?",
      leave: "Keep the music playing.",
      thanks: "You're a peach.",
      danger: "Smile. We've got an audience.",
      switch: "A new name, same old tune.",
      scratch: "Ooh. That stung.",
      burned: "Last dance for that one.",
      upgrade: "Oh, I can work with this.",
      clear: "Listen to that quiet.",
      turn: "My solo.",
    },
  },
  frank: {
    character: "A big-hearted man of thirty-eight, round booming bass-baritone, a bright toothy grin audible above the chest resonance. Quick chuckle in the onset, conspiratorial warmth, fearless comic timing even when speaking softly.",
    american: "American from Brooklyn, New York",
    european: "Greek from Athens",
    lines: {
      select: "Who do I have to charm?",
      greet: "Hey, there's my favorite accomplice!",
      again: "You following me, pal?",
      leave: "Stay out of trouble for two minutes.",
      thanks: "You beautiful human being!",
      danger: "Pal, we got company.",
      switch: "Even my mother wouldn't know me.",
      scratch: "Ow! Easy there.",
      burned: "Don't tell Ma how that ended.",
      upgrade: "Ha! Christmas came early.",
      clear: "That's it, fellas. Show's over.",
      turn: "Stand back a little.",
    },
  },
  otto: {
    character: "A weathered man in his early sixties. Low narrow bass, bone dry, a fine sandpaper rasp with very little air. Speaks in short level strokes. A veteran watchmaker with an unexpectedly tender way of saying ordinary things.",
    american: "American from rural Maine",
    european: "German from Hamburg",
    lines: {
      select: "Still got steady hands.",
      greet: "Good to see you whole.",
      again: "There you are again.",
      leave: "Mind how you go.",
      thanks: "Much obliged.",
      danger: "Keep low. Eyes up.",
      switch: "That'll pass inspection.",
      scratch: "Hmph. Slipping.",
      burned: "Put that one to rest.",
      upgrade: "Good workmanship.",
      clear: "There. Quiet again.",
      turn: "My watch.",
    },
  },
  sylvie: {
    character: "An American woman in her early thirties with a distinct native New York City accent. Bright bell-like high soprano, quick dancing changes of pitch. A Broadway box office girl all grown up, socially fearless and politely wicked.",
    american: "American from Manhattan, New York",
    european: "Belgian French from Brussels",
    lines: {
      select: "Let's give them an entrance.",
      greet: "Oh, what a lovely surprise!",
      again: "Well, look who’s here. Again.",
      leave: "Oh, excuse me.",
      thanks: "How thoughtful of you!",
      danger: "We seem to be terribly popular.",
      switch: "A pleasure to meet you.",
      scratch: "How embarrassing!",
      burned: "Nobody ask for me again.",
      upgrade: "Oh, you shouldn't have!",
      clear: "Finally, a little privacy.",
      turn: "Shall I?",
    },
  },
  ellis: {
    character: "A thoughtful man in his early forties, exceptionally rich, rounded low bass with a resonant hum on voiced consonants. Unhurried legato phrasing, a little smile in the middle of the sentence. A natural listener.",
    american: "American from Memphis, Tennessee",
    european: "Portuguese from Lisbon",
    lines: {
      select: "Tell me what they left out.",
      greet: "Now, that's a welcome sight.",
      again: "Must be a small world.",
      leave: "Catch me up later.",
      thanks: "Mm. That fills in a blank.",
      danger: "Hear those footsteps?",
      switch: "I've got the story straight.",
      scratch: "They heard something.",
      burned: "That's a hard name to lose.",
      upgrade: "Well, that opens a door.",
      clear: "Just my own footsteps.",
      turn: "Let me have a look.",
    },
  },
  june: {
    character: "A woman of thirty-three, compact, punchy alto with a bright forward buzz and a little rasp on the attack. Rapid and practical like a gifted mechanic. A surprised laugh breaks through when something works.",
    american: "American from Detroit, Michigan",
    european: "Dutch from Amsterdam",
    lines: {
      select: "I can fix that.",
      greet: "Hey! Gimme a hand?",
      again: "You're getting good at finding me.",
      leave: "I've got a train to catch.",
      thanks: "Perfect fit. Thanks!",
      danger: "Brake! Company up ahead.",
      switch: "Fits like a glove.",
      scratch: "Ouch! That left a mark.",
      burned: "Scrap it. I'll start over.",
      upgrade: "Oh, let me at it!",
      clear: "Ha! That did it!",
      turn: "Pass me the keys.",
    },
  },
  ken: {
    character: "A meticulous man of forty-five, clean light lyric tenor with a soft airy edge and long smooth vowels. A patient photographer who speaks in a near murmur until his sudden sharp flashes of excitement.",
    american: "American from coastal California",
    european: "Danish from Copenhagen",
    lines: {
      select: "I have an eye for faces.",
      greet: "I'd know that walk anywhere.",
      again: "Wait. I've seen this picture.",
      leave: "I'll slip out of frame.",
      thanks: "Ah, much clearer. Thank you.",
      danger: "Watch the windows.",
      switch: "Same smile, different picture.",
      scratch: "They got a look.",
      burned: "They'll have my photograph.",
      upgrade: "Look at the detail!",
      clear: "Beautiful. All clear.",
      turn: "Hold still a second.",
    },
  },
  vera: {
    character: "A woman in her late thirties with a dark, firm chest register, strikingly focused and almost metallic in resonance. Short decisive beats, surprising deadpan humor. The calmest person on a turbulent flight.",
    american: "American from west Texas",
    european: "Spanish from Madrid",
    lines: {
      select: "I know a shorter way.",
      greet: "Good. You came alone.",
      again: "One of us is lost.",
      leave: "See you on the other side.",
      thanks: "You just saved me a trip.",
      danger: "Heads down. Now.",
      switch: "You can forget the old name.",
      scratch: "That was too close.",
      burned: "That door's shut.",
      upgrade: "I know where this goes.",
      clear: "Clear. Breathe.",
      turn: "Follow my lead.",
    },
  },
};

export function operativeId({ person, affiliation, reaction }: OperativeLine) {
  return `${person}-${affiliation}-${reaction}`;
}

const greetings: Record<Person, [neutral: string, soviet: string]> = {
  marcel: ["Bonjour!", "Привет!"],
  helen: ["Grüß Gott.", "Добрый день."],
  grant: ["Hej!", "Привет!"],
  walter: ["Grüezi.", "Здравствуйте."],
  simone: ["Ciao!", "Привет!"],
  frank: ["Γεια σου!", "Здорово!"],
  otto: ["Moin.", "Здравствуй."],
  sylvie: ["Bonsoir!", "Добрый вечер!"],
  ellis: ["Olá.", "Здравствуй."],
  june: ["Hoi!", "Привет!"],
  ken: ["Hej.", "Добрый день."],
  vera: ["Hola.", "Привет."],
};

const neutralAsides: Partial<Record<Person, Partial<Record<Reaction, string>>>> = {
  grant: { thanks: "Tack! Boy, did I need that.", switch: "Varsågod. Try to place me.", clear: "Så där! We're clear!" },
  ken: { thanks: "Tak. Much clearer.", switch: "Værsgo. Same smile, different picture.", clear: "Smukt. All clear." },
  june: { thanks: "Perfect fit. Dank je!", switch: "Kijk. Fits like a glove.", clear: "Gelukt! That did it!" },
};

export function operativeText({ person, affiliation, reaction }: OperativeLine) {
  const line = (affiliation === "neutral" ? neutralAsides[person]?.[reaction] : undefined) ?? profiles[person].lines[reaction];
  if (reaction !== "greet" || affiliation === "allied") return line;
  return greetings[person][affiliation === "neutral" ? 0 : 1] + " " + line;
}
