import type { FieldNote, FieldSymbolId, Illustration } from "./topics.ts";

function steps(...items: [FieldSymbolId, string, number?][]): Illustration {
  return { kind: "steps", steps: items.map(([symbol, label, copies]) => ({ symbol, label, copies })) };
}

export const discoveries = {
  city: {
    title: "City cards", symbol: "player-card",
    figure: steps(["allied", "Fly there"], ["safehouse", "Build there"], ["van-allied", "Collect a set"]),
    points: [
      "Keep an Allied card after flying there. Discard it there to build a safehouse or fly anywhere.",
      "Collect five cards with the same badge to assemble a team.",
    ],
  },
  drive: {
    title: "Drive or ferry", symbol: "action",
    figure: steps(["action", "One action"], ["target", "One connection"]),
    points: [
      "Follow a printed route to a neighboring city. A sea route costs the same.",
      "You can also move a team one connection, wherever you are.",
    ],
  },
  teamMove: {
    title: "Active vs. inactive teams", symbol: "van-neutral",
    figure: { kind: "active-team" },
    points: [
      "A team is active only in a city matching its affiliation; in any other city it is inactive.",
      "Only an active team can complete objectives or clear all Soviet agents in its city during Mop Up.",
      "Any player can spend 1 action to move any team 1 connection along the map, from anywhere.",
    ],
  },
  hand: {
    title: "Your hand", symbol: "player-card",
    figure: steps(["player-card", "Draw two", 2], ["player-card", "Usually keep 7", 7]),
    points: [
      "Make room by playing Events or discarding down to your limit. Check your alias for exceptions.",
      "If there aren’t two player cards to draw, the game ends.",
    ],
  },
  mission: {
    title: "Mission objectives", symbol: "target",
    figure: steps(["target", "Check the task"], ["action", "Resolve it"], ["debrief", "Read the result"]),
    points: [
      "Each objective gives its own conditions. Resolve its debrief as soon as you succeed or fail.",
      "The game ends when all objectives are resolved, or sooner if supplies run out.",
    ],
  },
  debrief: {
    title: "Debrief entries", symbol: "debrief",
    figure: steps(["target", "Result"], ["debrief", "Matching entry"]),
    points: [
      "A numbered reference sends you to one entry. Read only the result you earned.",
      "You can look back at earlier readings without changing the game.",
    ],
  },
  funding: {
    title: "Event funding", symbol: "action",
    figure: steps(["target", "Evaluation"], ["action", "Funding"], ["player-card", "Player deck", 3]),
    points: [
      "Your evaluation adjusts funding for the next mission. Succeeding −1, Adequate +1, Failing +2. Funding stays between 1 and 10.",
      "At setup, choose one Event per funding point from the pool. Shuffle those Events into the player deck.",
      "New Events join the pool. They still cost funding.",
    ],
  },
  budget: {
    title: "Spend the budget", symbol: "action",
    figure: steps(["action", "1 per operative"], ["target", "+1 for all goals"], ["safehouse", "Upgrades"]),
    points: [
      "Share one budget to improve aliases and the map. Completing every objective earns one extra unit.",
      "Spend it together now. Unused units expire.",
    ],
  },
  discretionary: {
    title: "Discretionary budget", symbol: "action",
    requires: "discretionary",
    figure: steps(["action", "Check one box"], ["player-card", "One extra Event"]),
    points: [
      "At setup, add one extra Event for each box you check. Your funding stays the same.",
      "You have three boxes for the whole campaign. Destroy this card after using the last one.",
    ],
  },
  assessment: {
    title: "Personnel forms", symbol: "debrief",
    figure: steps(["action", "Discuss"], ["debrief", "File one answer"]),
    points: [
      "Agree on one answer per question as a team.",
      "Find the completed form in the Personnel file.",
    ],
  },
  annual: {
    title: "Annual review", symbol: "debrief", requires: "annual",
    figure: steps(["target", "Results"], ["debrief", "Bonuses"], ["exposed", "City penalties"]),
    points: [
      "Count January through December. A failed first attempt still costs 40 points after a successful retry.",
      "Add any mission bonuses you earned. Subtract 10 per exposed city and 10 per contaminated city.",
    ],
  },
  assets: {
    title: "Assets & contacts", symbol: "cover",
    figure: steps(["action", "End of game"], ["cover", "Attach to alias"], ["map", "Contacts anywhere"]),
    points: [
      "At the end of each campaign game, spend budget on assets — gadgets, contacts, and visas — for any created alias.",
      "You can buy assets for any alias, but you can only use assets attached to your current active alias.",
      "Contacts know one of your aliases and do favors from any city on the board (unless stated otherwise).",
    ],
  },
  creatingAlias: {
    title: "Creating aliases", symbol: "allied",
    figure: steps(["allied", "Name & look"], ["action", "Occupation"], ["cover", "Cover track"]),
    points: [
      "In January you create permanent Allied aliases for your passports (unassigned reserve passports are filled automatically).",
      "Choose a name and cover occupation — Allied occupations match the Prologue’s temporary aliases and grant a special ability while active. Specialization unlocks later.",
      "Customizing your operative’s wardrobe and disguise is purely cosmetic — have fun with it!",
    ],
  },
  temporary: {
    title: "Temporary aliases", symbol: "cover",
    figure: steps(["action", "Occupation"], ["surveillance", "Lose cover"], ["player-card", "Discard card"]),
    points: [
      "During the Prologue — or after an alias is burned — you play with a temporary alias that gives you a cover occupation ability.",
      "Temporary aliases have no cover track: whenever you would lose cover, discard 1 Player card instead (if you have any).",
    ],
  },
  cover: {
    title: "Losing cover, liabilities & getting burned", symbol: "cover",
    figure: { kind: "cover-marks" },
    points: [
      "Your alias is precious. Losing cover — usually from Surveillance — scratches the leftmost foil circle on your active alias’s cover track.",
      "Discard: discard 1 Player card (if able). Liability: choose an available liability for this alias only (other aliases aren’t affected).",
      "Burned: permanently lost for the rest of the campaign — discard your whole hand, lose remaining actions, move to Washington, and pick a temporary alias next turn.",
    ],
  },
  counter: {
    title: "Counter surveillance", symbol: "surveillance",
    figure: steps(["surveillance", "Choose an eye"], ["cover", "Protect cover"]),
    points: [
      "Cover one visible eye in a city to reduce its surveillance by one.",
      "The sticker stays on the map for future games.",
    ],
  },
  permanent: {
    title: "Permanent safehouses", symbol: "safehouse",
    figure: { kind: "city", city: "washington", pieces: ["safehouse"] },
    points: [
      "Upgrade a city that already has a safehouse at the end of the game.",
      "It starts each new game with a safehouse, just like Washington.",
    ],
  },
  briefcase: {
    title: "The briefcase", symbol: "briefcase", requires: "briefcase",
    figure: steps(["briefcase", "Decide together"], ["action", "Act or put aside"]),
    points: [
      "Open it, destroy it or leave it in reserve. The table must agree.",
      "Putting it aside lets you decide later.",
    ],
  },
  restrictions: {
    title: "Restrictions", symbol: "action", requires: "restrictions",
    figure: steps(["action", "Check Operations"], ["target", "Apply the change"]),
    points: [
      "Each issued Restriction stays in Operations during setup.",
      "Check its wording before spending cards or actions.",
    ],
  },
  actionTokens: {
    title: "Action tokens", symbol: "action-token", requires: "E",
    figure: steps(["action-token", "Spend one"], ["action", "One extra action"]),
    points: [
      "Use a token during your actions to take one more.",
      "At the end of Mop Up, keep at most three tokens.",
    ],
  },
  change: {
    title: "Change alias", symbol: "cover", requires: "M",
    figure: steps(["safehouse", "At a safehouse"], ["cover", "Switch pages"]),
    points: [
      "Spend an action to switch to another identity in your passport.",
      "Your hand stays. Use the new alias’s occupation, abilities and liabilities.",
    ],
  },
  exposure: {
    title: "Exposed cities", symbol: "exposed", requires: "F",
    figure: steps(["exposed", "Mark the city"], ["medusa", "Card filed"]),
    points: [
      "An exposure leaves a sticker on the city and creates a matching Infection card.",
      "The card stays in the Game End area for now.",
    ],
  },
  infection: {
    title: "Infection cards", symbol: "medusa", requires: "Y",
    figure: { kind: "city", city: "paris", pieces: ["medusa"] },
    points: [
      "Named Infection cards start in the Threat discard. Intensify puts them into circulation.",
      "Add a cube to the city drawn. At three cubes, trigger an Outbreak instead.",
    ],
  },
  intensity: {
    title: "Starting intensity", symbol: "exposed", requires: "C",
    figure: { kind: "city", city: "paris", pieces: ["exposed", "medusa", "medusa"] },
    points: [
      "The number on an exposed city sets its starting cubes each game.",
      "For example, a 2 means two cubes before anyone takes a turn.",
    ],
  },
  outbreak: {
    title: "Outbreaks", symbol: "outbreak", requires: "Z",
    figure: steps(["medusa", "Would be fourth"], ["outbreak", "Mark here"], ["medusa", "1 per neighbor"]),
    points: [
      "Leave three cubes. Add one to each connected city. A full neighbor can trigger another Outbreak.",
      "Each city can erupt only once per card. Outbreaks and Incidents share a supply.",
    ],
  },
  treat: {
    title: "Treat disease", symbol: "medusa", requires: "Y",
    figure: steps(["allied", "Allied alias"], ["action", "One action"], ["medusa", "Remove one"]),
    points: [
      "Your Allied specialization lets you remove one cube from your city.",
      "Return it to the supply. Running short when you need a cube ends the game.",
    ],
  },
  trial: {
    title: "Disrupt trials", symbol: "exposed", requires: "L",
    figure: steps(["van-allied", "Position teams"], ["action", "Disrupt together"]),
    points: [
      "Meet the objective’s minimum. If it says “all”, cover every remaining trial city.",
      "You get one Disrupt action. It stops trials wherever you have a matching team.",
    ],
  },
  quarantine: {
    title: "Quarantine", symbol: "quarantine", requires: "F",
    figure: steps(["exposed", "Exposed city"], ["quarantine", "Remove exposure"]),
    points: [
      "Follow the objective or debrief to quarantine a city.",
      "Remove its exposure mark and retire its Infection card.",
    ],
  },
  symptoms: {
    title: "Symptoms", symbol: "medusa", requires: "H",
    figure: { kind: "city", city: "cairo", pieces: ["medusa", "medusa"] },
    points: [
      "Enter a city with any cubes and take one Symptom card. Two cubes still cost just one card.",
      "It occupies hand space and can’t be discarded to meet the limit.",
    ],
  },
  contamination: {
    title: "Contamination", symbol: "contaminated", requires: "J",
    figure: { kind: "city", city: "paris", pieces: ["contaminated", "medusa"] },
    points: [
      "Entering a city with a contamination sticker gives you a Symptom card, even without cubes.",
      "Sticker and cubes together give you two.",
    ],
  },
  aftermath: {
    title: "After an Outbreak", symbol: "contaminated", requires: "BB",
    figure: steps(["outbreak", "Outbreak here"], ["contaminated", "One lasting mark"]),
    points: [
      "At cleanup, mark cities with Outbreak tokens as contaminated while stickers last.",
      "A city can have only one such sticker, however many Outbreaks it had.",
    ],
  },
  treatment: {
    title: "Get treatment", symbol: "quarantine", requires: "O",
    figure: steps(["safehouse", "At a safehouse"], ["action", "Spend one action"]),
    points: [
      "Return one Symptom card from your hand to the supply.",
      "Repeat the action to free more hand space.",
    ],
  },
  pursuit: {
    title: "Pursuit", symbol: "pursuit", requires: "X",
    figure: steps(["pursuit", "Escalation"], ["checkpoint", "Block routes"], ["van-allied", "Clear tokens"]),
    points: [
      "At Escalation, Pursuit spreads one connection. Checkpoints and active teams block it.",
      "Move or build a matching team there to clear it. Reaching a Soviet city or needing an unavailable token fails the pursuit.",
    ],
  },
  checkpoint: {
    title: "Checkpoints", symbol: "checkpoint", requires: "N",
    figure: steps(["player-card", "Match badge"], ["checkpoint", "Block one route"]),
    points: [
      "Discard a City card matching the badge where you are. Block Pursuit along one connected route.",
      "If all twelve are out, move one from elsewhere.",
    ],
  },
  bugs: {
    title: "Control centers", symbol: "bug", requires: "bugs",
    figure: steps(["control-center", "Mark the city"], ["bug", "Place a bug"]),
    points: [
      "A Control Center sticker marks its city on the map.",
      "When instructed, place a Bug sticker there. These marks stay between games.",
    ],
  },
  satellite: {
    title: "Satellites", symbol: "satellite", requires: "W",
    figure: steps(["control-center", "Region"], ["satellite", "Satellite"], ["surveillance", "+1 eye"]),
    points: [
      "A region with a Control Center may have a Satellite card in the player deck.",
      "Drawing it adds one eye to every city there, up to three per city.",
    ],
  },
  disable: {
    title: "Disable a satellite", symbol: "satellite", requires: "T",
    figure: steps(["control-center", "Reach the center"], ["bug", "Check for a bug"], ["satellite", "Remove satellite"]),
    points: [
      "Use an action in a city with a bugged Control Center.",
      "The satellite stops watching the region for the rest of this game.",
    ],
  },
  deepCover: {
    title: "Deep Cover", symbol: "soviet", requires: "deepCover",
    figure: { kind: "city", city: "cairo", pieces: ["soviet", "agent", "agent", "agent"] },
    points: [
      "Use your Soviet alias to neutralize agents.",
      "A single action removes every agent in your city.",
    ],
  },
  transport: {
    title: "Transport Crew", symbol: "neutral", requires: "M",
    figure: steps(["neutral", "Neutral alias"], ["van-neutral", "Take teams along"]),
    points: [
      "When you move to a new city on your turn, you may bring teams from your city along.",
      "Check the destination’s badge to see which vans will be active.",
    ],
  },
  infiltration: {
    title: "Enter a site", symbol: "target", requires: "P",
    figure: steps(["cover", "Match the city"], ["action", "Enter"], ["target", "Reveal security"]),
    points: [
      "Use an alias matching the city. Spend an action to move to the entrance and reveal nearby security.",
      "Inside, you can only infiltrate or exit. After Mop Up you return to the city.",
    ],
  },
  security: {
    title: "Pass security", symbol: "target", requires: "Q",
    figure: steps(["target", "Pick a doorway"], ["player-card", "Show symbols"], ["action", "Move one room"]),
    points: [
      "Show cards matching the security between rooms. Keep those cards.",
      "Entering a room reveals the security around it. A revealed token stays in place.",
    ],
  },
  pearl: {
    title: "Explore the compound", symbol: "target", requires: "R",
    figure: steps(["player-card", "One City card"], ["target", "Several symbols"]),
    points: [
      "Use the same card’s region, badge and keypad number together to cross security.",
      "Open a new area only as you enter it. Rooms under one door may be separate.",
    ],
  },
  unlock: {
    title: "Unlock a hatchway", symbol: "tunnel", requires: "U",
    figure: steps(["action", "Choose a hatch"], ["target", "Keypads ≥ 10"], ["tunnel", "Add tunnel"]),
    points: [
      "Choose a hatchway in your room. Discard City cards with keypad numbers totaling at least ten.",
      "Place a tunnel between the rooms. Moving through it is a separate action.",
    ],
  },
  tunnel: {
    title: "Use a tunnel", symbol: "tunnel", requires: "S",
    figure: steps(["tunnel", "Marked hatch"], ["player-card", "Show one card"], ["action", "Cross"]),
    points: [
      "Find a hatchway with a tunnel sticker beside it.",
      "Show any one City card to infiltrate the room on the other side. Keep the card.",
    ],
  },
  chronic: {
    title: "Chronic infection", symbol: "chronic-infection", requires: "chronic",
    figure: steps(["chronic-infection", "Mark passport"], ["cover", "All aliases"]),
    points: [
      "The sticker belongs to the passport. Changing your alias won’t remove it.",
      "Keep the mark between games.",
    ],
  },
  relapse: {
    title: "Relapse", symbol: "relapse", requires: "relapse",
    figure: steps(["chronic-infection", "One sticker"], ["relapse", "Two Symptoms"]),
    points: [
      "Everyone checks their own passport when this card appears.",
      "Take two Symptom cards for each Chronic Infection sticker on it.",
    ],
  },
} as const satisfies Record<string, FieldNote>;
