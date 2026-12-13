import {
  actionArrival, roomTitle, aliasHandLimit, assetForAction, decemberChoices, intelTransfer, isFreeAction, isRestrictionActive, isTeamActive, keepsFlightCard, pursuitPreview, teamOn, pack, safehouseRemovalLabel, viewOptions, type RestrictionId, type PassportColor,
  type Action, type Answer, type IntelAction, type EventId, type CityId, type Command, type Decision, type OptionItem, type ObjectiveView, type PlayerView, type SeatId, type TeamId, type ThreatCard,
} from "@repo/game";
import { assetDetails, identityDetails } from "#lib/passports/identityDetails.ts";
import { cityContext } from "#lib/board/cityInfo.ts";
import { SYMBOL_BY_ID, type AnySymbolId } from "#lib/symbols/symbols.ts";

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

export function orderName(action: string) {
  return Object.hasOwn(orders, action) ? orders[action as Kind][0] : undefined;
}

export function nameOf(view: PlayerView, seat: SeatId) {
  return view.table.seats.find((p) => p.seat === seat)?.name ?? seat;
}

export function referenceOwner(view: PlayerView, seat: SeatId | null) {
  return seat === null ? "Reserve" : seat === view.viewerSeat ? "You" : nameOf(view, seat);
}

export function teamLabel(id: string) {
  return id.replace("-", " ").replace(/^./, c => c.toUpperCase());
}

export function flightPrompt(view: PlayerView) {
  const game = view.game!;
  const labels = game.players[game.active].commercialDestinations.map(id => SYMBOL_BY_ID[id].label);
  const allowed = new Intl.ListFormat("en", { type: "disjunction" }).format(labels);
  return `Choose a destination in your hand · ${allowed}`;
}

export function actionHint(view: PlayerView, kind: Kind, choices: OptionItem[]) {
  if (kind === "commercial-flight" || kind === "drive-team") {
    const hint = kind === "commercial-flight" ? flightPrompt(view) : "Move a team to a connected city. You can be elsewhere.";
    const blocked = view.targetRefusals?.filter(item => item.kind === kind) ?? [];
    const reasons = Array.from(Map.groupBy(blocked, item => item.reason), ([reason, items]) => {
      const names = items.map(item => item.kind === "commercial-flight" ? pack.cityById[item.city].name : teamLabel(item.team));
      return `${names.join(", ")} — ${reason}`;
    });
    return [hint, ...reasons].join(" · ");
  }
  if (kind === "drive") return "Move your pawn to a connected city.";
  if (kind === "coordinator-move") return pack.occupationById["medical-conference-coordinator"].text;
  const issued = assetForAction(kind);
  if (issued) return issued.text;
  const label = orderLabel(view, choices[0]!);
  return choices.length > 1 ? `Example · ${label}` : label;
}

export function exchangeLabel(view: PlayerView, offer: IntelAction, selecting = false) {
  const { active, players } = view.game!;
  const { from: giver, to: recipient, netGain } = intelTransfer(active, offer);
  const city = (seat: SeatId, id: string) => {
    const card = players[seat].hand.find(c => c.id === id)?.card;
    if (card?.kind !== "city") throw new Error("A proposed exchange requires a held City card");
    return pack.cityById[card.city];
  };
  const card = city(giver, offer.card);
  const { hand, handLimit } = players[recipient];
  const count = hand.length + netGain;
  const over = count > handLimit ? ` · Over hand limit · ${count}/${handLimit}` : "";
  const exchange = `${nameOf(view, giver)} → ${nameOf(view, recipient)} · ${card.name} · ${cityContext(card.id)}${over}`;
  if (offer.a === "politician-give") return `Politician · ${exchange}`;
  if (offer.a === "aluminum-take") return `Aluminum Salesperson · ${exchange}`;
  if (!offer.extraDiscard) return exchange;
  const cost = selecting ? "discard one City card" : `${nameOf(view, active)} discards ${city(active, offer.extraDiscard).name}`;
  return `${exchange} · Soft · ${cost}`;
}

export function changingIdentity(view: PlayerView, cmd: Command) {
  if (cmd.type !== "ACTION" || cmd.action.a !== "change-alias" || !view.game) return;
  const player = view.game.players[view.game.active];
  if (!player.passport) return;
  const alias = view.campaign.passports[player.passport].aliases[cmd.action.affiliation];
  const limit = aliasHandLimit(alias);
  const handChange = limit === player.handLimit ? "" : player.hand.length > limit
    ? `Over hand limit · ${player.hand.length}/${limit}`
    : `Hand limit ${player.handLimit} → ${limit}`;
  return { alias, handChange, ...identityDetails(alias, player.usedThisTurn) };
}

export function liabilityTarget(view: PlayerView) {
  const pending = view.game?.pendingTop;
  if (!view.game || pending?.t !== "choose-liability") return;
  const player = view.game.players[pending.seat];
  const color = pending.targetAlias?.passport ?? player.passport;
  const affiliation = pending.targetAlias?.affiliation ?? player.activeAlias;
  if (!color || !affiliation) return;
  const alias = view.campaign.passports[color].aliases[affiliation];
  return `${alias.name} · ${affiliation[0]!.toUpperCase() + affiliation.slice(1)}`;
}

export function gogglesCandidate(view: PlayerView, answer: Answer) {
  if (answer.t !== "free-infrared-goggles" || answer.skip) return;
  const { passport, affiliation } = answer;
  if (!passport || !affiliation) throw new Error("Missing passport page for Infrared Goggles");
  const alias = view.campaign.passports[passport].aliases[affiliation];
  return { alias, holder: passportHolder(view, passport), cover: identityDetails(alias).cover };
}

function passportHolder(view: PlayerView, passport: PassportColor) {
  const game = view.game!;
  const seat = game.seats.find(id => game.players[id].passport === passport)
    ?? view.campaign.seating.find(entry => entry.passport === passport)?.seat;
  return seat ? nameOf(view, seat) : "Reserve";
}

export function contactChoice(view: PlayerView, answer: Answer) {
  if (answer.t !== "kill-contact") return;
  const { passport, affiliation, assetIndex } = answer;
  const alias = view.campaign.passports[passport].aliases[affiliation];
  const item = alias.assets[assetIndex]!;
  const { asset, city } = assetDetails(item, []);
  if (!city || asset.category !== "contact") throw new Error("Missing contact or city for cross-out");
  const holder = passportHolder(view, passport);
  const duplicate = Object.values(view.campaign.passports).some(book =>
    book.color !== passport && book.aliases[affiliation].name === alias.name &&
    book.aliases[affiliation].assets.some(other => other.id === item.id && other.city === item.city && !other.dead));
  const slot = alias.assets.filter(other => other.id === item.id && other.city === item.city && !other.dead).length > 1;
  const owner = [holder, alias.name, SYMBOL_BY_ID[affiliation].label, duplicate && `${passport} passport`, slot && `Slot ${assetIndex + 1}`].filter(Boolean).join(" · ");
  return { title: `${asset.name} · ${city}`, owner, ability: asset.text };
}

export function decisionLabel(view: PlayerView, answer: Answer) {
  const game = view.game;
  if (!game) return;
  switch (answer.t) {
    case "choose-liability": {
      const def = pack.liabilityById[answer.liability];
      const region = def.needsRegion && game.pendingTop?.t === answer.t ? ` · ${pack.regionNames[game.pendingTop.region]}` : "";
      return `${def.name}${region} — ${def.text}`;
    }
    case "december-choice":
      if (game.pendingTop?.t === answer.t) return decemberChoices[game.pendingTop.variant][answer.choice].label;
      break;
    case "kill-contact": {
      const { title, owner } = contactChoice(view, answer)!;
      return `Cross out ${title} · ${owner}`;
    }
    case "free-infrared-goggles": {
      const candidate = gogglesCandidate(view, answer);
      if (!candidate) return "Decline Infrared Goggles";
      const { holder, alias } = candidate;
      return `${holder} · ${alias.name} · ${SYMBOL_BY_ID[alias.affiliation].label}`;
    }
    case "distribute-action-tokens":
      return `Give 1 Action token to ${nameOf(view, answer.seat)}`;
    case "choose-return-symptom": {
      if (answer.skip) return "Keep all Symptoms";
      if (!answer.seat) break;
      const card = game.players[answer.seat].hand.find(h => h.id === answer.card)?.card;
      if (card?.kind === "symptom") return `Return ${card.name} · ${nameOf(view, answer.seat)}`;
      break;
    }
    case "remove-safehouse":
      return safehouseRemovalLabel(answer.city, game.cities[answer.city].permanentSafehouse);
  }
}

export function orderLabel(view: PlayerView, item: OptionItem) {
  const cmd = item.command;
  if (cmd.type === "DECIDE") return decisionLabel(view, cmd.answer) ?? readable(view, item.label);
  const changing = changingIdentity(view, cmd);
  if (changing) return [changing.alias.name, changing.occupation?.name].filter(Boolean).join(" · ");
  return cmd.type === "ACTION" && (cmd.action.a === "share-intel" || cmd.action.a === "politician-give" || cmd.action.a === "aluminum-take")
    ? exchangeLabel(view, cmd.action, !!item.payment)
    : readable(view, item.label);
}

export function readable(view: PlayerView, text: string) {
  return text
    .replaceAll("cover-pip:", "Cover loss · ")
    .replace(/\s*\(or\s+['"][^)]*\)?/gi, "")
    .replace(/;\s*or\s+['"][^'"]*['"]/gi, "")
    .replaceAll(" <-> ", " ↔ ").replaceAll(" -> ", " → ")
    .replace(/\b(?:allied|neutral|soviet)-\d+\b/g, teamLabel)
    .replace(/\b(?:city:|event:)?([a-z]+(?:-[a-z]+)*)\b/g, (word, key) => pack.cityById[key as CityId]?.name ?? pack.eventById[key as EventId]?.name ?? word)
    .replace(/\b(?:seat-|Agent )([1-4])\b/g, (_, num) => nameOf(view, `seat-${num}` as SeatId));
}

const affectedOrder: Record<RestrictionId, Kind> = {
  "oversight-required": "acquire-targets",
  erratic: "share-intel",
  "too-cautious": "assemble-team",
  passive: "build-safehouse",
  evasive: "identify-target-city",
  arrogant: "assemble-team",
  hesitant: "commercial-flight",
  unpredictable: "commercial-flight",
  soft: "share-intel",
  callous: "drive-team",
};

export function actionRows(view: PlayerView) {
  const options = viewOptions(view, "active");
  return (Object.keys(orders) as Kind[]).flatMap((kind) => {
    const choices = options.filter((o) => o.command.type === "ACTION" && o.command.action.a === kind);
    const reason = view.unavailableReasons[kind];
    if (!choices.length && !reason) return [];
    const [name, symbol] = orders[kind];
    const restrictions = view.game?.activeRestrictions
      .filter(id => affectedOrder[id] === kind && isRestrictionActive(view.game!, id))
      .map(id => pack.restrictionById[id]) ?? [];
    return [{ kind, name, symbol, choices, reason, restrictions }];
  });
}

export function destination(view: PlayerView, cmd: Command): CityId | undefined {
  if (cmd.type === "ACTION") {
    const act = cmd.action;
    if ((act.a === "commercial-flight" || act.a === "black-book-safehouse" || act.a === "auth-405-move-team") && view.game) {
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
    if (cmd.answer.t === "border-security") return cmd.answer.neighbor;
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
  if (option.payment?.pool.includes(card)) return true;
  const inputs = cmd.type === "ACTION" ? cmd.action : cmd.type === "PLAY" ? cmd.play : cmd.type === "DECIDE" ? cmd.answer : null;
  return inputs && Object.values(inputs).some((v) => v === card || (Array.isArray(v) && v.includes(card)));
}

export function immediate(view: PlayerView, choices: OptionItem[], aimed = false): boolean {
  if (choices.length !== 1) return false;
  const item = choices[0]!;
  const cmd = item.command;
  if (cmd.type !== "ACTION" || item.payment || item.moveCheckpoint || item.passengers?.length ||
    item.blockedOnArrival || item.removesPursuit) return false;
  const a = cmd.action;
  if (("relocateFrom" in a && a.relocateFrom) || ("relocateTeam" in a && a.relocateTeam) ||
    ("extraDiscard" in a && a.extraDiscard) || ("extraCard" in a && a.extraCard)) return false;
  const game = view.game!;
  switch (a.a) {
    case "spend-action-token": case "neutralize-agent": case "treat": case "crime-boss-remove":
    case "field-medic-treat": case "experimental-medicine-treat": case "unapproved-supplements-treat":
    case "auth-715-clear": case "auth-424-remove": case "get-treatment": case "disable-satellite":
    case "test-pilot-remove-satellite": case "exit-infiltration": case "build-safehouse":
    case "assemble-team": case "cobbler-convert":
      return true;
    case "share-intel": case "politician-give": case "aluminum-take": {
      const { to, netGain } = intelTransfer(game.active, a);
      const recipient = game.players[to];
      return recipient.hand.length + netGain <= recipient.handLimit;
    }
    case "spy-camera-draw": case "first-assistant-draw": {
      const player = game.players[game.active];
      return (aimed || a.a === "spy-camera-draw") && player.hand.length < player.handLimit;
    }
    case "create-checkpoint": case "black-book-safehouse":
      return aimed;
    case "drive-team": case "auth-405-move-team":
      return aimed && item.removesPursuit === false;
    case "drive": case "commercial-flight": case "unrecorded-flight": case "cargo-pilot-flight":
    case "clinic-planner-flight": case "visa-move": case "coordinator-move": {
      if (!aimed && a.a !== "drive") return false;
      if (a.a === "coordinator-move" && a.target.kind === "team") return item.removesPursuit === false;
      const city = destination(view, cmd);
      return !!city && simpleArrival(view, item, city);
    }
    default: return false;
  }
}

function simpleArrival(view: PlayerView, item: OptionItem, city: CityId) {
  const cmd = item.command;
  if (item.blockedOnArrival || item.passengers?.length ||
    (cmd.type === "ACTION" && "carryTeams" in cmd.action && cmd.action.carryTeams?.length)) return false;
  const arrival = actionArrival(view, item, city);
  return !!arrival && !arrival.requested && !arrival.symptomsReturned;
}

export function directTrips(view: PlayerView, offers: OptionItem[]) {
  const trips = new Map<CityId, { command: Command; hint: string }>();
  for (const item of offers) {
    const { command } = item;
    if (command.type !== "ACTION") continue;
    const { action } = command;
    if (action.a === "drive" && immediate(view, [item], true)) {
      trips.set(action.to, { command, hint: "Drive or ferry · 1 action" });
    } else if (action.a === "commercial-flight" && immediate(view, [item], true)) {
      const city = destination(view, command);
      if (city && !trips.has(city)) {
        trips.set(city, { command, hint: `Fly · ${keepsFlightCard(view.game!, city) ? "Keep" : "Discard"} card · 1 action` });
      }
    }
  }
  return trips;
}

function agentCount(count: number) {
  return `${count} agent${count === 1 ? "" : "s"}`;
}

export function endMopUp(view: PlayerView) {
  const game = view.game!;
  const covered = new Set(game.teams.flatMap(team => team.city && isTeamActive(team) ? [team.city] : []));
  const total = [...covered].reduce((sum, city) => sum + game.cities[city].agents, 0);
  return total ? `Mop Up clears ${agentCount(total)}` : undefined;
}

export function teamArrival(view: PlayerView, city: CityId, teams: TeamId[], removed = 0) {
  const game = view.game!;
  const active = teams.some(id => isTeamActive(teamOn(game, id)!, city));
  const covered = game.teams.some(team => team.city === city && !teams.includes(team.id) && isTeamActive(team));
  const count = game.cities[city].agents - removed;
  if (!count) return removed ? "None left for Mop Up" : "No agents to clear";
  if (covered) return `Already covered · Mop Up clears ${agentCount(count)}`;
  return active ? `Mop Up clears ${agentCount(count)} if still here` : "Mop Up clears none";
}

export function driveTeamHint(view: PlayerView, item: OptionItem) {
  const cmd = item.command;
  if (cmd.type !== "ACTION" || cmd.action.a !== "drive-team") return;
  const { team, to } = cmd.action;
  const active = isTeamActive(teamOn(view.game!, team)!, to);
  const effect = pursuitPreview(view, [{ team, to }])?.text ?? teamArrival(view, to, [team]);
  return `${active ? "Active" : "Inactive"} · ${effect}`;
}

export function routeHint(view: PlayerView, city: CityId, choices: OptionItem[]) {
  const item = choices[0]!;
  const cmd = item.command;
  if (cmd.type !== "ACTION") return;
  switch (cmd.action.a) {
    case "commercial-flight":
      if (keepsFlightCard(view.game!, city)) return "Keep card";
      return item.payment ? `Discard ${1 + item.payment.count} cards` : "Discard card";
    case "drive":
    case "drive-team":
      return [immediate(view, choices, true) ? "Move now" : "Review move", driveTeamHint(view, item)].filter(Boolean).join(" · ");
  }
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

type Escalation = Extract<Decision, { t: "escalation" }>;

export function threatNames(cards: readonly Pick<ThreatCard, "kind" | "city">[]) {
  return cards.map(c => pack.cityById[c.city].name + (c.kind === "infection" ? " (Infection)" : "")).join(", ");
}

export function readyOrder(view: PlayerView, objective: ObjectiveView) {
  if (objective.status !== "active") return;
  if ((objective.remainingCandidates || objective.kind === "disrupt-trial") &&
    objective.positions.some(p => p.required && p.active < p.required)) return;
  for (const { command } of viewOptions(view, "active")) {
    if (command.type !== "ACTION") continue;
    const action = command.action;
    if ((action.a === "acquire-targets" || action.a === "disrupt-trial") && action.objective === objective.id) {
      return orders[action.a][0];
    }
  }
}

export function pursuitWarning(spread: NonNullable<ObjectiveView["pursuit"]>) {
  const reasons = [];
  if (spread.shortfall) reasons.push(`Short by ${spread.shortfall}`);
  if (spread.soviet.length) reasons.push(`Reaches ${spread.soviet.map(id => pack.cityById[id].name).join(", ")}`);
  if (reasons.length) return `Objective fails · ${reasons.join(" · ")}`;
}

export function escalationStep(game: NonNullable<PlayerView["game"]>, pending: Escalation) {
  switch (pending.step) {
    case "increase": {
      const next = pack.threatTrack[game.threatLevelIndex + 1];
      return {
        action: next === undefined ? "Continue" : "Advance threat marker",
        detail: next === undefined ? `Last space · Threat level ${game.threatLevel}.`
          : next === game.threatLevel ? `Next space · still ${next} Threat draws.` : `Threat level ${game.threatLevel} → ${next}.`,
      };
    }
    case "add-agents": return game.threatDeckCount ? {
      action: "Draw bottom Threat",
      detail: "Draw from the bottom. Add three agents for a City card.",
    } : { action: "Continue", detail: "No Threat card to draw." };
    case "intensify": return {
      action: "Intensify",
      detail: game.threatDiscard.length && game.threatDiscard.length <= 4
        ? `Shuffle ${threatNames(game.threatDiscard)} onto the Threat deck.`
        : `Shuffle ${game.threatDiscard.length} discarded cards onto the Threat deck.`,
    };
    case "pursuit": {
      const spread = game.objectives.find(o => o.pursuit)?.pursuit;
      if (!spread) return { action: "Continue", detail: "No active Pursuit." };
      return {
        action: spread.needed ? "Spread pursuit" : "Continue",
        detail: pursuitWarning(spread) ?? (spread.needed
          ? `Place ${spread.needed} Pursuit token${spread.needed === 1 ? "" : "s"} in adjacent cities.`
          : "All routes blocked. No tokens to place."),
      };
    }
  }
}

export function decisionTitle(view: PlayerView, pending: Decision) {
  if (pending.t === "room-choice") return roomTitle(view.campaign, pending.room);
  const title = decisionTitles[pending.t];
  return pending.t === "distribute-action-tokens" ? `${title} · ${pending.remaining} left` : title;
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
  "hand-limit": "Over hand limit",
  "discard-card": "Discard a card",
  "cover-mitigation": "Protect your cover",
  "choose-liability": "Choose a liability",
  escalation: "Escalation",
  "remove-safehouse": "Remove a safehouse",
  forecast: "Reorder the threat cards",
  "border-security": "Border security",
  "room-choice": "Inspect this room",
};
