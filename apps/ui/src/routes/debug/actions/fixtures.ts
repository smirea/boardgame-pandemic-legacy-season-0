import { viewFor, type Action, type CityId } from "@repo/game";
import { stageAction, type ActionSetup } from "@repo/game/playtest";
import { fixture, type Scene } from "#lib/debug/infiltration.ts";

export type Kind = Action["a"];
type Case = { label: string; setup: ActionSetup | Scene; blocked?: boolean };
const crew: ActionSetup = {
  occupation: "cargo-pilot", teams: { "allied-1": "atlanta", "neutral-1": "atlanta", "soviet-1": "atlanta" },
};
const flights: CityId[] = ["new-york", "mexico-city", "havana"];
const visa: ActionSetup = { assets: [{ id: "visa-1", city: "mexico-city" }, { id: "visa-2", city: "new-york" }] };
const houses: CityId[] = ["washington", "mexico-city", "new-york"];
const full: CityId[] = [...houses, "los-angeles", "toronto", "havana", "san-francisco", "bogota"];
const together: ActionSetup = { partner: "atlanta", hand: ["atlanta", "washington", "new-york"], otherHand: ["toronto", "mexico-city"] };
const europe: ActionSetup = { objective: "europe", city: "paris", houses: ["paris"], hand: ["london", "madrid", "paris", "prague"] };
const assembly: ActionSetup = { city: "washington", hand: ["atlanta", "toronto", "washington", "new-york", "los-angeles", "san-francisco"] };
const teams: ActionSetup["teams"] = { "allied-1": "atlanta", "neutral-1": "mexico-city", "soviet-1": "havana" };
const agents = { atlanta: 3, washington: 2, "mexico-city": 1 };
const cubes = { atlanta: 3, washington: 1, "mexico-city": 2 };
const satellite: ActionSetup = { controlCenter: "bugged", satellites: ["north-america", "europe"] };
const build: ActionSetup = { hand: ["atlanta", "toronto", "new-york"] };
const checkpoint: ActionSetup = { hand: ["washington", "toronto"] };

export const cases: Record<Kind, Case[]> = {
  drive: [
    { label: "Road", setup: {} },
    { label: "Ferry", setup: { city: "mexico-city" } },
    { label: "Transport Crew", setup: crew },
    { label: "Competing flights", setup: { ...crew, ...visa, houses, hand: ["atlanta", ...flights] } },
  ],
  "commercial-flight": [
    { label: "Allied or Neutral", setup: { hand: flights } },
    { label: "Forged Papers", setup: { hand: flights, assets: [{ id: "forged-papers" }] } },
    { label: "Unpredictable", setup: { hand: flights, restrictions: ["unpredictable"] } },
    { label: "Hesitant", setup: { hand: flights, restrictions: ["hesitant"] } },
    { label: "Transport Crew", setup: { ...crew, hand: flights, restrictions: ["hesitant"] } },
    { label: "Watch List", blocked: true, setup: { hand: flights, incidents: { atlanta: 1 }, liabilities: [{ id: "watch-list" }] } },
  ],
  "unrecorded-flight": [
    { label: "Discard Atlanta", setup: { hand: ["atlanta"] } },
    { label: "Transport Crew", setup: { ...crew, hand: ["atlanta"] } },
    { label: "Airports Alerted", blocked: true, setup: { hand: ["atlanta"], liabilities: [{ id: "airports-alerted-allied" }] } },
  ],
  "share-intel": [
    { label: "Give", setup: together },
    { label: "Take", setup: { ...together, hand: ["toronto"], otherHand: ["atlanta"] } },
    { label: "Research Assistant", setup: { ...together, occupation: "research-assistant", hand: ["washington", "new-york"], otherHand: ["atlanta"] } },
    { label: "Soft", setup: { ...together, restrictions: ["soft"] } },
    { label: "Hand limit", setup: { ...together, otherHand: ["toronto", "mexico-city", "havana", "paris", "london", "madrid", "tokyo"] } },
    { label: "Apart", blocked: true, setup: { ...together, partner: "toronto" } },
  ],
  "neutralize-agent": [
    { label: "One agent", setup: { agents } },
    { label: "Gunbrella", setup: { agents, assets: [{ id: "gunbrella" }] } },
    { label: "Deep Cover", setup: { agents, occupation: "street-cleaner" } },
    { label: "Authorities Watching", blocked: true, setup: { agents, incidents: { atlanta: 1 }, liabilities: [{ id: "authorities-watching" }] } },
    { label: "Empty city", blocked: true, setup: {} },
  ],
  "build-safehouse": [
    { label: "Discard Atlanta", setup: build },
    { label: "Clinic Planner", setup: { occupation: "clinic-planner" } },
    { label: "Passive", setup: { ...build, restrictions: ["passive"] } },
    { label: "Relocate", setup: { ...build, houses: full } },
  ],
  "identify-target-city": [
    { label: "Discard", setup: europe },
    { label: "Electrician", setup: { ...europe, occupation: "electrician" } },
    { label: "Code Book", setup: { ...europe, assets: [{ id: "code-book" }] } },
    { label: "Shortwave Radio", setup: { ...europe, city: "washington", houses: ["washington"], assets: [{ id: "shortwave-radio" }] } },
    { label: "Reveal and discard", setup: { ...europe, occupation: "electrician", restrictions: ["evasive"] } },
    { label: "Evasive", setup: { ...europe, restrictions: ["evasive"] } },
  ],
  "assemble-team": [
    { label: "Five cards", setup: { ...assembly, occupation: "research-assistant" } },
    { label: "Hospital Administrator", setup: assembly },
    { label: "Arrogant", setup: { ...assembly, restrictions: ["arrogant"] } },
    { label: "Relocate", setup: { ...assembly, teams: { "allied-1": "atlanta", "allied-2": "new-york", "allied-3": "toronto" } } },
  ],
  "drive-team": [
    { label: "Three teams", setup: { teams } },
    { label: "Callous", blocked: true, setup: { teams, restrictions: ["callous"] } },
  ],
  "acquire-targets": [
    { label: "Washington covered", setup: { objective: "washington", teams: { "allied-1": "washington" } } },
    { label: "Unknown target", setup: { ...europe, teams: { "allied-1": "rome" } } },
    { label: "Control Center", setup: { objective: "bug", teams: { "allied-1": "atlanta", "allied-2": "atlanta" } } },
    { label: "Quarantine", setup: { objective: "quarantine", teams: { "allied-1": "atlanta", "allied-2": "atlanta" } } },
    { label: "Miss", setup: { ...europe, hand: [], teams: { "allied-1": "paris" } } },
  ],
  treat: [{ label: "Three cubes", setup: { cubes } }],
  "disrupt-trial": [
    { label: "Atlanta trial", setup: { objective: "trial", teams } },
    { label: "All cities", setup: { objective: "all-trials", teams } },
  ],
  "change-alias": [{ label: "Two alternatives", setup: { city: "washington" } }],
  "spend-action-token": [{ label: "Two tokens", setup: { tokens: 2 } }],
  "create-checkpoint": [
    { label: "Open routes", setup: checkpoint },
    { label: "Relocate", setup: { ...checkpoint, checkpoints: [
      ["london", "paris"], ["paris", "madrid"], ["madrid", "algiers"], ["algiers", "rome"],
      ["rome", "istanbul"], ["istanbul", "cairo"], ["cairo", "riyadh"], ["riyadh", "karachi"],
      ["karachi", "bombay"], ["bombay", "calcutta"], ["calcutta", "bangkok"], ["bangkok", "jakarta"],
    ] } },
  ],
  "get-treatment": [{ label: "Two symptoms", setup: { city: "washington", symptoms: 2 } }],
  "disable-satellite": [
    { label: "Bugged center", setup: satellite },
    { label: "No bug", blocked: true, setup: { ...satellite, controlCenter: "unbugged" } },
  ],
  "enter-infiltration": [{ label: "Outside", setup: "Deal" }, { label: "Wrong alias", setup: "Wrong alias", blocked: true }],
  "exit-infiltration": [{ label: "Entrance", setup: "Entry" }],
  infiltrate: [{ label: "Two routes", setup: "Two routes" }, { label: "Doorway", setup: "Mission" }],
  "complete-infiltration-objective": [{ label: "Objective room", setup: "Mission" }],
  "unlock-hatchway": [{ label: "Sealed hatch", setup: "Mission" }],
  "coordinator-move": [{ label: "Partner or team", setup: { occupation: "medical-conference-coordinator", teams } }],
  "clinic-planner-flight": [{ label: "Choose payment", setup: { ...build, occupation: "clinic-planner", city: "washington" } }],
  "aluminum-take": [{ label: "Partner’s hand", setup: { ...together, occupation: "aluminum-salesperson" } }],
  "cargo-pilot-flight": [
    { label: "Safehouses", setup: { houses, occupation: "cargo-pilot" } },
    { label: "Transport Crew", setup: { ...crew, houses } },
  ],
  "first-assistant-draw": [{ label: "Soviet discards", setup: { occupation: "first-assistant", discard: ["havana", "moscow"] } }],
  "visa-move": [{ label: "Two visas", setup: visa }, { label: "Transport Crew", setup: { ...crew, ...visa } }],
  "shop-owner-swap": [{ label: "Two for one", setup: { ...build, assets: [{ id: "shop-owner", city: "atlanta" }], discard: ["washington", "mexico-city"] } }],
  "crime-boss-remove": [{ label: "Local or adjacent", setup: { agents, assets: [{ id: "crime-boss", city: "atlanta" }] } }],
  "politician-give": [{ label: "Remote partner", setup: { ...build, assets: [{ id: "politician", city: "atlanta" }] } }],
  "field-medic-treat": [{ label: "Local or adjacent", setup: { cubes, assets: [{ id: "field-medic", city: "atlanta" }] } }],
  "cobbler-convert": [{ label: "Convert to Allied", setup: { ...build, teams: { "neutral-1": "atlanta" }, assets: [{ id: "cobbler", city: "atlanta" }] } }],
  "test-pilot-remove-satellite": [{ label: "Two regions", setup: { ...satellite, assets: [{ id: "test-pilot", city: "atlanta" }] } }],
  "spy-camera-draw": [{ label: "Atlanta in discard", setup: { discard: ["atlanta"], assets: [{ id: "spy-camera" }] } }],
  "auth-424-remove": [{ label: "Adjacent agents", setup: { agents, assets: [{ id: "auth-424" }] } }],
  "auth-715-clear": [{ label: "Active teams", setup: { agents, teams, assets: [{ id: "auth-715" }] } }],
  "auth-405-move-team": [{ label: "Choose team and card", setup: { ...build, teams, assets: [{ id: "auth-405" }] } }],
  "black-book-safehouse": [
    { label: "Remote build", setup: { ...build, assets: [{ id: "black-book" }] } },
    { label: "Relocate", setup: { hand: ["atlanta"], houses: full, assets: [{ id: "black-book" }] } },
  ],
  "experimental-medicine-treat": [{ label: "Three cubes", setup: { cubes, assets: [{ id: "experimental-medicine" }] } }],
  "unapproved-supplements-treat": [{ label: "Adjacent cubes", setup: { cubes, assets: [{ id: "unapproved-supplements" }] } }],
  "tracking-device-peek": [{ label: "Unknown threats", setup: { assets: [{ id: "tracking-device" }] } }],
  "use-help-from-sabik": [{ label: "Two restrictions", setup: { help: 2, restrictions: ["callous", "hesitant"], teams, hand: flights } }],
};

export function stage(kind: Kind, variant: Case) {
  const world = typeof variant.setup === "string" ? fixture("pearl", variant.setup).world : stageAction(variant.setup);
  const player = world.table.seats.find(s => s.seat === world.game!.active)!.player;
  const view = viewFor(world, player);
  const offered = view.options.some(o => o.command.type === "ACTION" && o.command.action.a === kind);
  if (variant.blocked ? !view.unavailableReasons[kind] || offered : !offered) {
    throw new Error(`Unexpected availability for ${kind} · ${variant.label}`);
  }
  return world;
}
