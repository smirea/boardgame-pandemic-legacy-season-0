import type { Action } from "@repo/game";
import type { Season0ActionRow } from "./hudData.ts";

const pictures = {
  road: 0, plane: 1, intel: 2, agent: 3, house: 4, medicine: 5,
  team: 6, alias: 7, phone: 8, key: 9, camera: 10, escape: 11,
};

function print(picture: keyof typeof pictures, title: string, detail: string) {
  const i = pictures[picture];
  return { title, detail, position: `${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 50}%` };
}

const flight = print("plane", "Fly", "Use a destination card");
const neutralize = print("agent", "Neutralize", "Remove enemy agents");
const house = print("house", "Safehouse", "Build a local base");
const treat = print("medicine", "Treat", "Remove disease cubes");
const teams = print("team", "Move team", "Send a team by road");
const satellite = print("camera", "Satellite", "Disable a satellite");
const intel = print("intel", "Share intel", "Give or take a card");
const event = print("phone", "Play event", "Use a free event");
const retrieve = print("camera", "Recover", "Take a discarded card");

const prints = {
  drive: print("road", "Drive/Ferry", "Visit a linked city"),
  "commercial-flight": flight,
  "unrecorded-flight": print("plane", "Fly covertly", "Discard this city’s card"),
  "neutralize-agent": neutralize,
  "share-intel": intel,
  "build-safehouse": house,
  "identify-target-city": print("camera", "Identify", "Locate a target city"),
  "assemble-team": print("team", "Assemble", "Form a team here"),
  "drive-team": teams,
  "acquire-targets": print("camera", "Acquire", "Secure a target"),
  treat,
  "disrupt-trial": print("medicine", "Disrupt", "Stop the trial"),
  "change-alias": print("alias", "Change alias", "Switch passports"),
  "spend-action-token": print("escape", "Extra action", "Spend one token"),
  "create-checkpoint": print("key", "Checkpoint", "Guard a route"),
  "get-treatment": print("medicine", "Treatment", "Return a symptom"),
  "disable-satellite": satellite,
  "enter-infiltration": print("key", "Enter site", "Go inside the site"),
  "exit-infiltration": print("escape", "Exit site", "Return to the city"),
  infiltrate: print("escape", "Infiltrate", "Move between rooms"),
  "complete-infiltration-objective": print("camera", "Complete", "Finish the mission"),
  "unlock-hatchway": print("key", "Hatchway", "Open a passage"),
  "coordinator-move": print("phone", "Coordinate", "Move a pawn or team"),
  "clinic-planner-flight": print("plane", "Charter", "Discard a card to fly"),
  "aluminum-take": intel,
  "cargo-pilot-flight": print("plane", "Cargo flight", "Fly to a safehouse"),
  "first-assistant-draw": retrieve,
  "visa-move": print("alias", "Use visa", "Visit the visa city"),
  "shop-owner-swap": print("intel", "Swap", "Trade for a discard"),
  "crime-boss-remove": neutralize,
  "politician-give": intel,
  "field-medic-treat": treat,
  "cobbler-convert": print("team", "Convert", "Change a team"),
  "test-pilot-remove-satellite": satellite,
  "spy-camera-draw": retrieve,
  "auth-424-remove": neutralize,
  "auth-715-clear": print("agent", "Clear city", "Remove enemy agents"),
  "auth-405-move-team": print("team", "Transport", "Relocate a team"),
  "black-book-safehouse": house,
  "experimental-medicine-treat": treat,
  "unapproved-supplements-treat": treat,
  "tracking-device-peek": print("camera", "Track", "Peek at two threats"),
  "use-help-from-sabik": print("phone", "Call Sabik", "Ignore a restriction"),
} satisfies Record<Action["a"], ReturnType<typeof print>>;

export function actionPrint(row: Season0ActionRow) {
  if (row.command?.type === "PLAY") return event;
  if (row.command?.type === "ACTION") return prints[row.command.action.a];
  throw new Error(`Missing illustration for order ${row.id}`);
}

export function groupActions(rows: readonly Season0ActionRow[]) {
  const groups = new Map<ReturnType<typeof print>, Season0ActionRow[]>();
  for (const row of rows) {
    if (!row.legal) continue;
    const art = actionPrint(row);
    const choices = groups.get(art);
    if (choices) choices.push(row);
    else groups.set(art, [row]);
  }
  const first = [prints.drive, flight, neutralize, treat];
  const order = (art: ReturnType<typeof print>) => first.includes(art) ? first.indexOf(art) : first.length;
  return Array.from(groups, ([art, choices]) => ({ art, choices }))
    .sort((a, b) => order(a.art) - order(b.art));
}
