type Section = {
  slug: string;
  kind: "subsystem";
  status: "ready" | "in-progress";
  title: string;
  principles: readonly [string, string, ...string[]];
};

export const DEBUG_ENDPOINTS = [
  {
    slug: "beacons", kind: "subsystem", status: "ready", title: "Beacons",
    principles: ["Trace the target’s actual edge.", "At rest, mark only the active hand.", "Loop while focused. Pause on blur. Scale intensity with risk."],
  },
  {
    slug: "actions", kind: "subsystem", status: "ready", title: "Actions",
    principles: ["Aim on the map, pay in hand and take from the floating discard.", "Check costs and blocked moves on hover.", "Reset repeats this case without touching a campaign."],
  },
  {
    slug: "originals", kind: "subsystem", status: "ready", title: "Originals",
    principles: ["Full archive · spoilers.", "Search the print and its description.", "Inspect every face outside the campaign."],
  },
  {
    slug: "cards", kind: "subsystem", status: "ready", title: "Cards",
    principles: ["Keep every family in view together.", "Turn the same card over.", "Fit markings without covering rules."],
  },
  {
    slug: "events", kind: "subsystem", status: "ready", title: "Events",
    principles: ["Deal at table to aim on the map. Only the holder plays the card.", "Keep valid picks when a teammate acts.", "Keep hidden cards sealed until play."],
  },
  {
    slug: "files", kind: "subsystem", status: "ready", title: "Field Files",
    principles: ["File only what the group keeps.", "Mark a single shared answer.", "Find rules and evidence without seeing ahead."],
  },
  {
    slug: "decks", kind: "subsystem", status: "ready", title: "Decks",
    principles: ["Keep the printed order.", "Take one card at a time.", "Show only the hovered pile’s cards and odds.", "Share known threats with the team."],
  },
  {
    slug: "box", kind: "subsystem", status: "ready", title: "Box & Dossiers",
    principles: ["Keep seals intact until handled.", "Follow each item to its destination.", "Match the city to its Infection card. Press the Control Center before its Bug.", "Require a deliberate gesture for a permanent loss."],
  },
  {
    slug: "pieces", kind: "subsystem", status: "ready", title: "Pieces & Vehicles",
    principles: ["Recognize every seat and finish.", "Conceal facedown results.", "Trace each print to its supply."],
  },
  {
    slug: "infiltration", kind: "subsystem", status: "ready", title: "Infiltration",
    principles: ["Keep sealed rooms secret.", "Trace every crossing and its cost.", "Keep discoveries when security resets."],
  },
  {
    slug: "wardrobe", kind: "subsystem", status: "ready", title: "Wardrobe",
    principles: ["Keep the portrait clear and show names on hover.", "Compare every compatible hairline, ear and brim.", "Edit the alias in its passport and return to the same outfit."],
  },
  {
    slug: "passports", kind: "subsystem", status: "ready", title: "Passports",
    principles: ["Browse and dress an alias without switching identities.", "Reveal only the authorized mark.", "Keep visits with their booklet."],
  },
  {
    slug: "travel-rewards", kind: "subsystem", status: "ready", title: "Travel Rewards",
    principles: ["Stamp the traveling booklet quietly.", "Celebrate the region once.", "Give the complete outfit the stage."],
  },
  {
    slug: "symbology", kind: "subsystem", status: "ready", title: "Symbology",
    principles: ["Pair color with shape.", "Explain symbols on hover.", "Keep marks distinct at reading size."],
  },
  {
    slug: "tutorials", kind: "subsystem", status: "ready", title: "Tutorials",
    principles: ["Show the rule beside the object.", "Follow the speaker. Keep every term inspectable.", "Help is local and never advances play."],
  },
  {
    slug: "story", kind: "subsystem", status: "ready", title: "Story & Sound",
    principles: ["Show only the current evidence.", "Keep the same operative across accents. Let contacts recognize the person behind a new alias. Use one radio report per sweep. Leave room for a reply only while the table is still. Let dialogue take priority over table chatter.", "Match the voice and caption. Follow the line with the action.", "Anyone seated can advance dialogue. The Narration Master leads reveals and handoffs."],
  },
  {
    slug: "renderer", kind: "subsystem", status: "ready", title: "Renderer",
    principles: ["Hover a city for its route and cost. Click it to act.", "Keep routes and shared cities legible. Follow each print.", "Show the cause before the pieces move.", "Hover the Game End pile to fan out its cards."],
  },
  {
    slug: "table", kind: "subsystem", status: "in-progress", title: "Table & Turns",
    principles: ["Keep your hand and the current orders in view.", "Zoom with the wheel, pan by dragging or using WASD or arrows, and press R to fit.", "Read the active portrait and follow each action.", "Click a city to act or compare routes. Inspect unavailable orders on demand.", "Deal into the hand. Read Threats beside the deck before placing pieces.", "Follow Escalation through the shuffle. Mark each Incident on landing."],
  },
  {
    slug: "campaign", kind: "subsystem", status: "in-progress", title: "Campaign",
    principles: ["Use isolated saves and rooms.", "Press Tab to ping at the pointer. Use Space to advance a sequence.", "Click the active eraser to clear your drawings.", "Resume at the last shared step."],
  },
] as const satisfies readonly Section[];

export const sections = DEBUG_ENDPOINTS.map((entry) => ({
  ...entry,
  href: `/debug/${entry.slug}`,
}));
