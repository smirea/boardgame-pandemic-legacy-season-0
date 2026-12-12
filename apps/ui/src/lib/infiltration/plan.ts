import {
  formatSecuritySymbol, pack,
  type CardId, type CorridorReachability, type InfiltrationEdgeDef, type InfiltrationSiteId,
  type PlayerView, type RoomId,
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
  const door = pack.roomById[id].pearlDoor;
  return !door || view.campaign.pearlOpenedDoors.includes(door);
}

export function roomLabel(view: PlayerView, id: RoomId) {
  const room = pack.roomById[id];
  return known(view, id) ? room.name : `Door ${room.pearlDoor}`;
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
    const effect = replaced
      ? spent ? "Operation LION’S TOOTH · filed" : "Reveal the target of Operation LION’S TOOTH."
      : room?.text;
    const seats = open ? game.seats.filter(s => game.players[s].infiltration?.room === id) : [];
    const visitors = new Set(game.recentLog.flatMap(e =>
      open && e.t === "infiltration" && e.site === site && e.room === id ? [nameOf(view, e.seat)] : [],
    ));
    const pending = game.pendingTop;
    return {
      id, open, label: roomLabel(view, id), seats, visitors: [...visitors], objective, effect, replaced, spent,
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
  if (!route.tunnelOpen) return view.campaign.rules.includes("U") ? route : undefined;

  // The reachability query tries an empty hand for a tunnel. Use the validated crossing if present.
  const options = view.game!.active === view.viewerSeat ? view.options : view.observedActions;
  for (const { command } of options) {
    if (command.type !== "ACTION") continue;
    const action = command.action;
    if (action.a === "infiltrate" && action.to === route.toRoom) {
      return { ...route, legal: true, reason: null, suggestedCards: action.revealCards };
    }
  }
  return route;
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
  if (route.reason) return route.reason;
  const names = cardNames(view, route.suggestedCards);
  const verb = route.kind === "hatchway" && !route.tunnelOpen ? "Unlock · Discard" : "Reveal";
  return ["1 action", names && `${verb} ${names}`].filter(Boolean).join(" · ");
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
      return { room, legal: true, detail: `1 action · Discard ${cardNames(view, a.cards)}` };
    }
  }
  const unavailable = view.unavailableReasons;
  const actor = game.players[game.active];
  if (!current) {
    const now = `${pack.cityById[actor.location].name} · ${actor.activeAlias ? actor.activeAlias + " alias" : "no active alias"}`;
    return { room, legal: false, detail: `${unavailable["enter-infiltration"] ?? "Entry unavailable."} Now in ${now}.` };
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
  const current = game.players[game.active].infiltration;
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
      marking: edge.hatchway ? (tunnel ? "Tunnel" : "Closed hatchway") : symbols.join(" + "),
    };
  });
  const local = localAction(view, site);
  const areas = rooms(view, site).map(area => {
    const choices = paths.filter(p => p.route && area.ids.includes(p.route.toRoom));
    const best = choices.find(p => p.route?.legal) ?? choices[0];
    const route = best?.route;
    const here = area.open && local?.room === area.id ? local : undefined;
    const details = here ? [here.detail] : choices.map(p =>
      choices.length > 1 ? `${p.marking} · ${p.detail}` : p.detail!,
    );
    return {
      ...area, details,
      target: route?.legal ? route.toRoom : here?.legal ? area.id : undefined,
      unlock: route?.legal && route.kind === "hatchway" && !route.tunnelOpen,
    };
  });
  return { def, layout, paths, areas };
}
