import {
  formatSecuritySymbol, isRoomDiscovered, pack, roomInstruction, roomTitle,
  type CardId, type CorridorReachability, type InfiltrationEdgeDef, type InfiltrationSiteId,
  type OptionItem, type PlayerView, type RoomId,
} from "@repo/game";
import { nameOf } from "#lib/game/orders.ts";
import { SITE_LAYOUTS, type RoomBox } from "#lib/packages/blueprints.ts";

type Point = [number, number];

// Elbows keep the medical bypass outside Door 10 and the southern run clear of Door 11.
const elbows: Record<string, Point[]> = {
  "p-e3": [[116, 214], [116, 195], [240, 195], [240, 124], [272, 124]],
  "p-e5": [[362, 174], [362, 235], [516, 235]],
  "p-e8": [[178, 510], [178, 486], [238, 486], [238, 364], [272, 364]],
  "p-e10": [[414, 292], [414, 270], [516, 270]],
  "p-e11": [[609, 428], [609, 466], [728, 466], [728, 536], [768, 536]],
  "p-h1": [[206, 264], [238, 264], [238, 318], [272, 318]],
  "p-h2": [[702, 157], [736, 157], [736, 242], [768, 242]],
  "p-h4": [[1202, 124], [1244, 124], [1244, 414], [1202, 414]],
};

function passage(edge: InfiltrationEdgeDef, a: RoomBox, b: RoomBox) {
  const path = elbows[edge.id];
  if (path) {
    const i = path.length === 5 ? 2 : 1;
    const [x, y] = path[i]!;
    const [endX, endY] = path[i + 1]!;
    return { points: path.join(" "), x: (x + endX) / 2, y: (y + endY) / 2 };
  }
  const vertical = a.x === b.x;
  const x1 = vertical ? a.x + a.w / 2 : a.x + a.w;
  const x2 = vertical ? x1 : b.x;
  const y1 = vertical ? a.y + (b.y > a.y ? a.h : 0) : a.y + a.h / 2;
  const y2 = vertical ? b.y + (b.y > a.y ? 0 : b.h) : b.y + b.h / 2;
  return { points: `${x1},${y1} ${x2},${y2}`, x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
}

function known(view: PlayerView, id: RoomId) {
  return isRoomDiscovered(view.campaign, pack.roomById[id].site, id);
}

export function roomLabel(view: PlayerView, id: RoomId) {
  return roomTitle(view.campaign, id);
}

export function orderRoom(view: PlayerView, { command }: OptionItem): RoomId | undefined {
  if (!view.game) return;
  if (command.type === "DECIDE" && command.answer.t === "room-choice") return command.answer.choice.room;
  if (command.type !== "ACTION") return;
  const a = command.action;
  const here = view.game.players[view.game.active].infiltration;
  switch (a.a) {
    case "enter-infiltration": return pack.sites[a.site].entrance;
    case "exit-infiltration": return here?.room;
    case "infiltrate": return a.to;
    case "unlock-hatchway": {
      const edge = pack.sites.pearl.edges.find(e => e.id === a.edgeId)!;
      return edge.a === here?.room ? edge.b : edge.a;
    }
    case "complete-infiltration-objective": return view.game.objectives.find(o => o.id === a.objective)?.infiltrationRoom;
  }
}

function roomArea(view: PlayerView, room: RoomId | undefined) {
  if (!room || known(view, room)) return room;
  return pack.roomById[room].pearlDoor ?? room;
}

export function selectedRoomFor(view: PlayerView, choices?: readonly OptionItem[]) {
  if (!choices?.length) return;
  const first = orderRoom(view, choices[0]!);
  if (!first) return;
  const area = roomArea(view, first);
  return choices.every(o => roomArea(view, orderRoom(view, o)) === area) ? first : undefined;
}

export function roomOrders(view: PlayerView, room: RoomId, via: "door" | "passage" = "door") {
  if (room === "pearl-access-panel" && view.game?.pendingTop?.t === "room-choice") return [];
  const area = roomArea(view, room);
  return view.options.filter(option => {
    const id = orderRoom(view, option);
    return via === "passage" ? id === room : roomArea(view, id) === area;
  });
}

export function approachLabel(view: PlayerView, room: RoomId) {
  const name = roomLabel(view, room);
  if (known(view, room)) return name;
  const route = view.game?.corridors.find(r => r.toRoom === room);
  if (!route) return name;
  if (route.kind === "hatchway") return `${name} · ${route.tunnelOpen ? "Tunnel" : "Hatchway"}`;
  const tokens = view.game?.infiltrationSites.pearl?.tokens.filter(t => t.edgeId === route.edgeId);
  const marks = tokens?.flatMap(t => t.revealed && t.symbol ? [formatSecuritySymbol(t.symbol)] : []);
  return `${name} · Corridor${marks?.length ? " · " + marks.join(" + ") : ""}`;
}

export function selectToken(view: PlayerView, first: string, id: string) {
  for (const { command } of view.options) {
    if (command.type !== "DECIDE") continue;
    const { answer } = command;
    if (answer.t === "reveal-pearl-tokens" && answer.tokenId === id) return command;
    if (answer.t !== "room-choice" || answer.choice.room !== "pearl-access-panel" || answer.choice.skip) continue;
    const { tokenA, tokenB } = answer.choice;
    if ((tokenA === id && tokenB === first) || (tokenB === id && tokenA === first)) return command;
  }
  return id === first ? "" : id;
}

export function securityReveals(remaining: number, choices: OptionItem[]) {
  const stop = choices.find(({ command }) => command.type === "DECIDE" &&
    command.answer.t === "reveal-pearl-tokens" && command.answer.tokenId === null);
  const count = stop ? `up to ${remaining}` : remaining;
  return { instruction: `Turn over ${count} face-down ${remaining === 1 ? "token" : "tokens"}.`, stop };
}

export function tokenTargets(view: PlayerView) {
  const ids = new Set<string>();
  for (const { command } of view.options) {
    if (command.type !== "DECIDE") continue;
    const answer = command.answer;
    if (answer.t === "reveal-pearl-tokens" && answer.tokenId !== null) ids.add(answer.tokenId);
    if (answer.t === "room-choice" && answer.choice.room === "pearl-access-panel" && !answer.choice.skip) {
      ids.add(answer.choice.tokenA);
      ids.add(answer.choice.tokenB);
    }
  }
  return ids;
}

function rewardLabel(view: PlayerView, id: RoomId) {
  const game = view.game!;
  switch (id) {
    case "hq-office":
    case "pearl-records-room":
    case "pearl-manufacturing-facility":
      return game.supplies.actionTokens ? "+1 Action token" : "No tokens left";
    case "pearl-courtyard":
      if (game.supplies.actionTokens === 1) return "Only 1 token left";
      return game.supplies.actionTokens ? "−1 cover · 2 tokens" : "No tokens left";
    case "pearl-monitoring-room":
      return game.infiltrationSites.pearl!.tokens.every(t => t.revealed) ? "All revealed" : "Reveal security";
    case "pearl-access-panel":
      return `Swap · ${game.infiltrationSites.pearl!.tokens.filter(t => t.revealed).length} face up`;
    case "lg-briefing-room":
      return view.campaign.reserve.events.length ? "−2 cover · Event" : "No Events left";
    case "lg-armory": {
      if (!view.campaign.availableAssets.length) return "No Assets left";
      const passport = game.players[game.active].passport;
      const allied = passport && view.campaign.passports[passport].aliases.allied;
      if (!allied || !allied.created || allied.burned) return "No Allied alias";
      return allied.assets.length >= 3 ? "Allied Assets 3/3" : "Free Asset";
    }
    case "pearl-archives":
    case "pearl-directors-office": {
      const cities = game.playerDiscard.filter(c => c.card.kind === "city").length;
      if (!cities) return "No City discards";
      if (id === "pearl-archives") return "Recover 1 City";
      return cities === 1 ? "Only 1 City discard" : "−1 cover · 2 Cities";
    }
    case "pearl-control-room":
      return game.satellites.length ? "Destroy Satellite" : "No Satellites";
    case "pearl-loading-dock":
      return game.objectives.some(o => o.status === "active" && o.trialCities.length) ? "Trial card" : "No active trial cards";
  }
}

function rooms(view: PlayerView, site: InfiltrationSiteId) {
  const game = view.game!;
  const layout = SITE_LAYOUTS[site];
  const groups = Map.groupBy(layout.rooms, ({ id }) => known(view, id) ? id : pack.roomById[id].pearlDoor!);
  return Array.from(groups.values(), (group) => {
    const first = group[0]!;
    const id = first.id;
    const open = known(view, id);
    const room = open ? pack.roomById[id] : undefined;
    const objective = open ? game.objectives.find(o => o.infiltrationRoom === id) : undefined;
    const replaced = open && id === "pearl-records-room" && view.campaign.pearlDoor41Placed;
    const lion = replaced && game.objectives.find(o => o.cardCode === "12-05" || o.cardCode === "sealed-12-04");
    const spent = !!lion && (lion.targetRevealed || lion.status !== "active");
    const effect = spent ? "Operation LION’S TOOTH · filed" : room && roomInstruction(id, replaced);
    const seats = open ? game.seats.filter(s => game.players[s].infiltration?.room === id) : [];
    const visitors = new Set(game.recentLog.flatMap(e =>
      open && e.t === "infiltration" && e.site === site && e.room === id ? [nameOf(view, e.seat)] : [],
    ));
    const pending = game.pendingTop;
    return {
      id, open, label: roomLabel(view, id), seats, visitors: [...visitors], objective, effect, replaced, spent,
      reward: open && !replaced ? rewardLabel(view, id) : undefined,
      choice: open && pending?.t === "room-choice" && pending.room === id,
      hazard: open && (first.mopUp || id === "hq-security" || id === "pearl-holding-cells")
        ? room?.text.match(/scratch (\d+) cover/)?.[1] : undefined,
      mopUp: open && first.mopUp,
      ids: group.map(box => box.id),
      x: first.x, y: first.y,
      w: Math.max(...group.map(box => box.x + box.w)) - first.x,
      h: Math.max(...group.map(box => box.y + box.h)) - first.y,
    };
  });
}

function routeFor(view: PlayerView, route: CorridorReachability) {
  if (route.kind !== "hatchway") return route;
  return route.tunnelOpen || view.campaign.rules.includes("U") ? route : undefined;
}

function cardNames(view: PlayerView, ids: CardId[]) {
  const game = view.game!;
  const hand = game.players[game.active].hand;
  return ids.map(id => {
    const card = hand.find(c => c.id === id)?.card;
    return card?.kind === "city" ? pack.cityById[card.city].name : "City card";
  }).join(" + ");
}

function cost(view: PlayerView, route: CorridorReachability) {
  const unlock = route.kind === "hatchway" && !route.tunnelOpen;
  if (route.reason) {
    if (unlock) return view.unavailableReasons["unlock-hatchway"] ?? route.reason;
    return route.reason;
  }
  const actions = view.game?.active === view.viewerSeat ? view.options : view.observedActions;
  const sets = actions.flatMap(({ command }) => {
    if (command.type !== "ACTION") return [];
    const a = command.action;
    if (a.a === "unlock-hatchway" && a.edgeId === route.edgeId) return [a.cards];
    if (a.a === "infiltrate" && a.to === route.toRoom) return [a.revealCards];
    return [];
  });
  const verb = unlock ? "Unlock · Discard" : "Reveal";
  const examples = sets.slice(0, 3).map(cards => cardNames(view, cards));
  const detail = sets.length > 3 ? `${examples[0]} · ${sets.length - 1} alternatives` : examples.join(" or ");
  return `1 action · ${verb} ${detail || cardNames(view, route.suggestedCards)}`;
}

function localAction(view: PlayerView, site: InfiltrationSiteId) {
  const game = view.game!;
  const current = game.players[game.active].infiltration;
  if (game.pendingTop || view.phase !== "playing.actions" || (current && current.site !== site)) return;
  const def = pack.sites[site];
  const room = current?.room ?? def.entrance;
  const actions = game.active === view.viewerSeat ? view.options : view.observedActions;
  for (const { command } of actions) {
    if (command.type !== "ACTION") continue;
    const a = command.action;
    if (a.a === "enter-infiltration" && a.site === site) return { room, legal: true, detail: "Enter · 1 action" };
    if (a.a === "exit-infiltration") return { room, legal: true, detail: "Exit · 1 action" };
    if (a.a === "complete-infiltration-objective") {
      const alternatives = actions.filter(option => orderRoom(view, option) === room);
      const cost = alternatives.length > 1 ? `${a.cards.length} City cards` : cardNames(view, a.cards);
      return { room, legal: true, detail: `1 action · Discard ${cost}` };
    }
  }
  const unavailable = view.unavailableReasons;
  const actor = game.players[game.active];
  if (!current) {
    const now = `${pack.cityById[actor.location].name} · ${actor.activeAlias ? actor.activeAlias + " alias" : "no active alias"}`;
    const reason = view.entryRefusals?.[site] ?? unavailable["enter-infiltration"] ?? "Entry unavailable";
    return { room, legal: false, detail: `${reason.replace(/\.?$/, ".")} Now in ${now}.` };
  }
  if (room === def.entrance) return { room, legal: false, detail: unavailable["exit-infiltration"] ?? "Exit unavailable." };
  const mission = game.objectives.find(o => o.infiltrationRoom === room && o.status === "active");
  if (mission) {
    const held = actor.hand.flatMap(({ card }) => card.kind === "city" ? [pack.cityById[card.city].name] : []);
    const detail = unavailable["complete-infiltration-objective"] ?? `City cards in hand · ${held.join(", ") || "none"}`;
    return { room, legal: false, detail };
  }
}

export function planFor(view: PlayerView, site: InfiltrationSiteId, corridors: readonly CorridorReachability[]) {
  const game = view.game;
  const state = game?.infiltrationSites[site];
  if (!game || !state) return null;
  const layout = SITE_LAYOUTS[site];
  const def = pack.sites[site];
  const boxes = new Map(layout.rooms.map(box => [box.id, box]));
  for (const room of def.rooms) {
    if (!boxes.has(room.id)) throw new Error(`Missing blueprint room: ${room.id}`);
  }
  const actor = game.players[game.active];
  const current = actor.infiltration;
  const computer = actor.passport && actor.activeAlias && view.campaign.passports[actor.passport]
    .aliases[actor.activeAlias].assets.some(a => !a.dead && a.id === "portable-computing-device");
  const paths = def.edges.map(edge => {
    const match = !game.pendingTop && corridors.find(r => r.edgeId === edge.id && current?.site === site &&
      ((edge.a === current.room && edge.b === r.toRoom) || (edge.b === current.room && edge.a === r.toRoom)));
    const route = match ? routeFor(view, match) : undefined;
    const tokens = state.tokens.filter(t => t.edgeId === edge.id).sort((a, b) => a.slotIndex - b.slotIndex);
    if (tokens.length !== edge.securitySlots || tokens.some(t => t.revealed && !t.symbol)) {
      throw new Error(`Incomplete security projection on ${edge.id}`);
    }
    const tunnel = view.campaign.pearlTunnels.includes(edge.id);
    const symbols = tokens.map(t => t.revealed && t.symbol ? formatSecuritySymbol(t.symbol) : "Face down");
    return {
      ...passage(edge, boxes.get(edge.a)!, boxes.get(edge.b)!),
      edge, tokens, route, tunnel,
      name: `${roomLabel(view, edge.a)} ↔ ${roomLabel(view, edge.b)}`,
      detail: route && cost(view, route),
      notes: route ? [
        route.kind === "hatchway" && !tunnel && pack.ruleByLetter.U.text,
        tokens.length > 1 && view.campaign.rules.includes("R") && pack.ruleByLetter.R.text.split("\n")[0],
        computer && tokens.some(t => t.symbol?.kind === "keypad") && pack.assetById["portable-computing-device"].text,
      ].filter(Boolean) : [],
      marking: edge.hatchway ? (tunnel ? "Tunnel" : "Closed hatchway") : symbols.join(" + "),
    };
  });
  const local = localAction(view, site);
  const areas = rooms(view, site).map(area => {
    const choices = paths.filter(p => p.route && area.ids.includes(p.route.toRoom));
    const best = choices.find(p => p.route?.legal) ?? choices[0];
    const route = best?.route;
    const here = area.open && local?.room === area.id ? local : undefined;
    const decide = area.choice && roomOrders(view, area.id).length > 0;
    const details = here ? [here.detail] : choices.map(p =>
      choices.length > 1 ? `${p.marking} · ${p.detail}` : p.detail!,
    );
    return {
      ...area, details,
      target: decide || here?.legal ? area.id : route?.legal ? route.toRoom : undefined,
      unlock: route?.legal && route.kind === "hatchway" && !route.tunnelOpen,
    };
  });
  return { def, layout, paths, areas };
}
