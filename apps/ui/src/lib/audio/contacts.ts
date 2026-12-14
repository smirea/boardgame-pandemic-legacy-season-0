import { pack, type AssetId } from "@repo/game";

export const contactDeliveries = {
  greet: ["Greeting", "welcome a trusted friend back with warmth"],
  again: ["Return visit", "gently tease an old friend"],
  disguise: ["Another alias", "you recognize your friend under another name, amused and discreet"],
  visitor: ["Other operative", "quietly size up a stranger sent by a mutual friend"],
  use: ["Ability", "assure your friend as you get to work"],
  encore: ["Ability again", "report success with quiet satisfaction"],
} as const;

export type ContactReaction = keyof typeof contactDeliveries;
export const contactReactions = Object.keys(contactDeliveries) as ContactReaction[];
type Contact = { name: string; accent: string; voice: string; lines: Record<ContactReaction, string> };

export const contacts = {
  "shop-owner": {
    name: "Elias Voss",
    accent: "Viennese Austrian",
    voice: "A fastidious shopkeeper of fifty. A light reedy tenor with precise consonants and a smile tucked into the last syllable. Affectionately fussy.",
    lines: {
      greet: "Ah, my favorite bad customer!",
      again: "I saved you the heel of the loaf.",
      disguise: "New name? Same account, I'm afraid.",
      visitor: "A friend sent you? Which friend?",
      use: "Two for one. And mind the wrapping.",
      encore: "I had one left, under the counter.",
    },
  },
  "crime-boss": {
    name: "Sal Moretti",
    accent: "New York Italian American",
    voice: "A man of sixty with a low, worn gravel bass, economical and intimate. Slow, measured, quietly paternal. The whole room leans in when he speaks.",
    lines: {
      greet: "There you are. Sit by me.",
      again: "You hungry? I ordered for two.",
      disguise: "Do I kiss both cheeks, or are we strangers?",
      visitor: "I know who sent you. Sit.",
      use: "He's decided to take a little trip.",
      encore: "That corner's yours again.",
    },
  },
  politician: {
    name: "Arthur Bell",
    accent: "Virginia Tidewater American",
    voice: "A silver-haired statesman of sixty-five, rounded resonant baritone, courtly vowels. A public speaker enjoying a conspiratorial private joke. Unhurried and warm.",
    lines: {
      greet: "My dear friend! How's the family?",
      again: "You have my undivided attention. Briefly.",
      disguise: "Another name? That's two votes, then.",
      visitor: "Whose constituency are you in?",
      use: "It'll go in the diplomatic pouch.",
      encore: "Delivered. Entirely off the record.",
    },
  },
  "dr-robert": {
    name: "Dr. Robert",
    accent: "Russian from Saint Petersburg",
    voice: "Soft breathy male baritone, middle register, deliberate pauses and warm, wry inflection. Conversational and thoughtful.",
    lines: {
      greet: "Come in, my friend. The kettle's on.",
      again: "Good. I hate drinking tea alone.",
      disguise: "New spectacles? No, it's the eyebrows.",
      visitor: "You know my friend? Then you'll take tea.",
      use: "I've cleared your morning. Make it count.",
      encore: "Two more hours. Doctor's orders.",
    },
  },
  "army-doctor": {
    name: "Major Owen Price",
    accent: "Welsh from Cardiff",
    voice: "A friendly Welshman with a brisk rhythm and a steady baritone. Warm, reassuring and down to earth.",
    lines: {
      greet: "There you are. Let me look at you.",
      again: "Still in one piece, I see.",
      disguise: "Your papers have aged better than you.",
      visitor: "Who sent you to my sick bay?",
      use: "Deep breath. That's it. You're fit to travel.",
      encore: "Clean bill of health. Off you go.",
    },
  },
  "field-medic": {
    name: "Luc Bernard",
    accent: "French Canadian from Quebec",
    voice: "A thirty-year-old field medic. Bright forward tenor with a faint rasp, quick, alert and openhearted. A practical optimist who sounds as if he's always on the move.",
    lines: {
      greet: "Hey! I was getting worried about you.",
      again: "Five minutes. We can share my lunch.",
      disguise: "Oh, I know that limp anywhere.",
      visitor: "You're the relief? Grab the other end.",
      use: "I've got a bed free. Bring them in.",
      encore: "Fever's down. That's one for us!",
    },
  },
  cobbler: {
    name: "Nico Serra",
    accent: "Italian from Bologna",
    voice: "An Italian grandfather with a warm, lightly textured voice. He speaks with cheerful, unhurried musical phrasing.",
    lines: {
      greet: "My friend! How are those soles holding up?",
      again: "Back so soon? Sit. Feet up.",
      disguise: "You forgot to change your shoes.",
      visitor: "Let me guess. You're a size nine.",
      use: "New boots for the whole crew, eh?",
      encore: "There. They'll pass for locals.",
    },
  },
  "test-pilot": {
    name: "Kit Mercer",
    accent: "Australian from Adelaide",
    voice: "A wiry test pilot of twenty-eight. Clear buoyant light tenor, bright open vowels, quick attack and an irrepressible grin. Understates everything dangerous.",
    lines: {
      greet: "Hey, stranger! Fancy a spin?",
      again: "Saved you the window seat.",
      disguise: "Ha! Which passport gets the miles?",
      visitor: "You the one they warned me about?",
      use: "I've got it in sight. Going up.",
      encore: "One less blinking light up there.",
    },
  },
} satisfies Partial<Record<AssetId, Contact>>;

export type ContactId = keyof typeof contacts;
export type ContactLine = { contact: ContactId; reaction: ContactReaction };
export const contactIds = Object.keys(contacts) as ContactId[];

export function isContact(id: AssetId): id is ContactId {
  return Object.hasOwn(contacts, id);
}

for (const asset of pack.assets) {
  if ((asset.category === "contact") !== isContact(asset.id)) throw new Error("Contact cast mismatch for " + asset.id);
}

export function assetLabel(id: AssetId) {
  const role = pack.assetById[id].name;
  return isContact(id) && contacts[id].name !== role ? contacts[id].name + " · " + role : role;
}
