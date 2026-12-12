import {
  isFreeAction, pack,
  type Action, type CityId, type Command, type Decision, type EventId, type LogEntry, type OptionItem, type PlayerView, type SeatId,
} from "@repo/game";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";

type Kind = Action["a"];
export const orders: Record<Kind, [string, AnySymbolId]> = {
  drive: ["Drive or ferry", "action"],
  "commercial-flight": ["Commercial flight", "action"],
  "unrecorded-flight": ["Unrecorded flight", "action"],
  "share-intel": ["Share intel", "debrief"],
  "neutralize-agent": ["Neutralize", "agent"],
  "build-safehouse": ["Build safehouse", "safehouse"],
  "identify-target-city": ["Identify city", "target"],
  "assemble-team": ["Assemble team", "van-allied"],
  "drive-team": ["Drive team", "van-neutral"],
  "acquire-targets": ["Acquire targets", "target"],
  treat: ["Treat", "medusa"],
  "disrupt-trial": ["Disrupt trial", "exposed"],
  "change-alias": ["Change alias", "cover"],
  "spend-action-token": ["Use action token", "action-token"],
  "create-checkpoint": ["Place checkpoint", "checkpoint"],
  "get-treatment": ["Get treatment", "quarantine"],
  "disable-satellite": ["Disable satellite", "satellite"],
  "enter-infiltration": ["Enter site", "tunnel"],
  "exit-infiltration": ["Leave site", "tunnel"],
  infiltrate: ["Infiltrate", "tunnel"],
  "complete-infiltration-objective": ["Complete mission", "target"],
  "unlock-hatchway": ["Unlock hatchway", "tunnel"],
  "coordinator-move": ["Coordinate", "action"],
  "clinic-planner-flight": ["Clinic flight", "action"],
  "aluminum-take": ["Collect intel", "debrief"],
  "cargo-pilot-flight": ["Cargo flight", "action"],
  "first-assistant-draw": ["Recover intel", "debrief"],
  "visa-move": ["Use visa", "cover"],
  "shop-owner-swap": ["Exchange goods", "briefcase"],
  "crime-boss-remove": ["Remove agent", "agent"],
  "politician-give": ["Pass intel", "debrief"],
  "field-medic-treat": ["Field treatment", "medusa"],
  "cobbler-convert": ["Convert team", "van-allied"],
  "test-pilot-remove-satellite": ["Intercept satellite", "satellite"],
  "spy-camera-draw": ["Spy camera", "surveillance"],
  "auth-424-remove": ["Use 424", "agent"],
  "auth-715-clear": ["Use 715", "agent"],
  "auth-405-move-team": ["Use 405", "van-allied"],
  "black-book-safehouse": ["Black book", "safehouse"],
  "experimental-medicine-treat": ["Experimental care", "medusa"],
  "unapproved-supplements-treat": ["Supplements", "medusa"],
  "tracking-device-peek": ["Tracking device", "surveillance"],
  "use-help-from-sabik": ["Call Sabik", "debrief"],
};

export function nameOf(view: PlayerView, seat: SeatId) {
  return view.table.seats.find((p) => p.seat === seat)?.name ?? seat;
}

export function readable(view: PlayerView, text: string) {
  return text
    .replace(/\s*\(or\s+['"][^)]*\)?/gi, "")
    .replace(/;\s*or\s+['"][^'"]*['"]/gi, "")
    .replaceAll(" <-> ", " ↔ ").replaceAll(" -> ", " → ")
    .replace(/\b(?:city:)?([a-z]+(?:-[a-z]+)*)\b/g, (word, key) => pack.cityById[key as CityId]?.name ?? word)
    .replace(/\b(?:seat-|Agent )([1-4])\b/g, (_, num) => nameOf(view, `seat-${num}` as SeatId));
}

export function actionRows(view: PlayerView) {
  const options = view.game?.active === view.viewerSeat ? view.options : view.observedActions;
  return (Object.keys(orders) as Kind[]).flatMap((kind) => {
    const choices = options.filter((o) => o.command.type === "ACTION" && o.command.action.a === kind);
    const reason = view.unavailableReasons[kind];
    if (!choices.length && !reason) return [];
    const [name, symbol] = orders[kind];
    return [{ kind, name, symbol, choices, reason }];
  });
}

export function destination(view: PlayerView, cmd: Command): CityId | undefined {
  if (cmd.type === "ACTION") {
    const act = cmd.action;
    if (act.a === "commercial-flight" && view.game) {
      const card = view.game.players[view.game.active].hand.find((h) => h.id === act.card)?.card;
      return card?.kind === "city" ? card.city : undefined;
    }
    if (act.a === "visa-move" && view.game) {
      const { passport, activeAlias } = view.game.players[view.game.active];
      if (passport && activeAlias) return view.campaign.passports[passport].aliases[activeAlias].assets.find((a) => a.id === act.asset)?.city ?? undefined;
    }
    if ("city" in act) return act.city;
    if ("neighbor" in act) return act.neighbor;
    if ("targetCity" in act) return act.targetCity;
    if ("to" in act && act.a !== "infiltrate" && act.a !== "politician-give") return act.to;
  }
  if (cmd.type === "PLAY") {
    const play = cmd.play;
    if ("city" in play) return play.city;
    if ("to" in play) return play.to;
  }
  if (cmd.type === "DECIDE") {
    if ("city" in cmd.answer) return cmd.answer.city;
    if (cmd.answer.t === "room-choice") {
      const pick = cmd.answer.choice;
      if ("city" in pick) return pick.city;
      if (pick.room === "pearl-archives") {
        const card = view.game?.playerDiscard.find(c => c.id === pick.card)?.card;
        if (card?.kind === "city") return card.city;
      }
    }
  }
  return undefined;
}

export function involves(option: OptionItem, card: string) {
  const cmd = option.command;
  const inputs = cmd.type === "ACTION" ? cmd.action : cmd.type === "PLAY" ? cmd.play : cmd.type === "DECIDE" ? cmd.answer : null;
  return inputs && Object.values(inputs).some((v) => v === card || (Array.isArray(v) && v.includes(card)));
}

export function verb(cmd: Command) {
  switch (cmd.type) {
    case "ACTION": return isFreeAction(cmd.action) ? "Use free action" : "Spend 1 action";
    case "PLAY": return "Play event";
    case "END_ACTIONS": return "End actions";
    case "PURCHASE": return "Purchase";
    case "REFUND": return "Refund";
    case "UNDO": return "Undo";
    default: return "Confirm";
  }
}

export function visibleHistory(view: PlayerView) {
  return (view.game?.recentLog ?? []).filter((item, i, all) => {
    if (item.t === "phase") return false;
    const prior = all[i - 1];
    return !(item.t === "move" && prior?.t === "action" && item.seat === prior.seat && prior.action === item.by);
  }).reverse();
}

export function drawName(id: string) {
  const [kind, value] = id.split(":");
  if (kind === "city") return pack.cityById[value as CityId]?.name ?? value;
  if (kind === "event") return pack.eventById[value as EventId]?.name ?? value;
  return id.replaceAll(":", " · ").replaceAll("-", " ");
}

export const decisionTitles: Record<Decision["t"], string> = {
  "create-aliases": "Sign your passport",
  "psych-questions": "Mental assessment",
  "transmission-report": "Transmission report",
  "deployment-report": "Deployment report",
  "sabik-offer": "Sabik's offer",
  "file-report": "File one report",
  "door14-briefcase": "The briefcase",
  "place-counter-surveillance": "Place counter-surveillance",
  "kill-contact": "Choose a contact",
  "free-infrared-goggles": "Issue infrared goggles",
  "december-choice": "Make a choice",
  "distribute-action-tokens": "Assign an action token",
  "choose-return-symptom": "Return a symptom",
  "remove-agents-board": "Remove an agent",
  "reveal-pearl-tokens": "Reveal security",
  "place-free-checkpoint": "Place a checkpoint",
  "pick-temp-alias": "Choose a temporary alias",
  "hand-limit": "Discard down to your limit",
  "discard-card": "Discard a card",
  "cover-mitigation": "Protect your cover",
  "choose-liability": "Choose a liability",
  escalation: "Escalation",
  "remove-safehouse": "Remove a safehouse",
  forecast: "Reorder the threat cards",
  "border-security": "Border security",
  "room-choice": "Inspect this room",
};

export function entryText(view: PlayerView, entry: LogEntry): string {
  const who = "seat" in entry ? nameOf(view, entry.seat) : "";
  switch (entry.t) {
    case "turn": return `Turn ${entry.turn} · ${who}`;
    case "move": return `${who} → ${pack.cityById[entry.to].name}`;
    case "team-move": return `Team → ${pack.cityById[entry.to].name}`;
    case "threat": return `${pack.cityById[entry.city].name} · ${entry.effect.replace("opening setup: ", "").replace(/(\d+) agent\(s\)/, (_, n) => n === "1" ? "1 agent" : `${n} agents`)}`;
    case "incident": return `${entry.title} · ${pack.cityById[entry.city].name}`;
    case "outbreak": return `Outbreak · ${pack.cityById[entry.city].name}`;
    case "satellite": return `Satellite ${entry.action} · ${entry.region}`;
    case "draw": return `${who} drew ${entry.cards.map(drawName).join(", ")}`;
    case "action": return `${who} · ${readable(view, entry.detail)}`;
    case "reserve-cover": return `${view.campaign.passports[entry.passport].aliases[entry.alias].name} · ${entry.source} · ${entry.result}`;
    case "cover": return `${who} · ${entry.source} · ${entry.result}`;
    case "burned": return `${who} · ${entry.alias} cover blown`;
    case "symptom": return `${who} ${entry.action} ${entry.name}`;
    case "reading": return entry.title;
    case "note": return readable(view, entry.text);
    case "end": return entry.reason;
    case "phase": return entry.phase.replaceAll(".", " · ");
    default: return readable(view, entry.detail);
  }
}
