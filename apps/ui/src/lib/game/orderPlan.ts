import { checkpointOptions, pack, paymentOptions, siteSelection, viewOptions, type CardId, type CityId, type OptionItem, type PlayerView, type TeamId } from "@repo/game";
import { isEqual } from "es-toolkit";
import { approachLabel, orderRoom } from "#lib/infiltration/plan.ts";
import { destination, flightPrompt, involves, nameOf, orderLabel, orders, readable, teamLabel } from "./orders.ts";

type Group = { label: string; choices: OptionItem[] };
type Payment = { item: OptionItem; cards: CardId[] };
type Plan =
  | { kind: "single"; item: OptionItem }
  | { kind: "groups"; groups: Group[] }
  | { kind: "cities"; cities: Map<CityId, OptionItem[]>; map: boolean; prompt?: string }
  | { kind: "cards"; match: (picked: CardId[]) => ReturnType<typeof siteSelection>; cards: Map<CityId, CardId>; prompt: string };

export type OrderSource = (view: PlayerView) => OptionItem[];
export type Order = Group & { source: OrderSource; plan: Plan; picked: CardId[]; carry: TeamId[]; fromCard?: CardId; previous?: Order; decline?: OptionItem; sabikReply?: OptionItem };

function subjectTeam({ command }: OptionItem) {
  if (command.type !== "ACTION") return;
  const a = command.action;
  if ("team" in a) return a.team;
  if (a.a === "assemble-team") return a.relocateTeam;
  if (a.a === "coordinator-move" && a.target.kind === "team") return a.target.team;
}

function cityCards(view: PlayerView, candidates: Set<CardId>) {
  const game = view.game!;
  const cards = new Map<CityId, CardId>();
  for (const { id, card } of [...game.players[game.active].hand, ...game.playerDiscard]) {
    if (candidates.has(id) && card.kind === "city") cards.set(card.city, id);
  }
  if (cards.size !== candidates.size) throw new Error("An order references unavailable City cards");
  return cards;
}

function payments(view: PlayerView, choices: OptionItem[]): Plan | undefined {
  const first = choices[0]!;
  if (first.payment?.site) {
    const { command, payment: { pool, count } } = first;
    const verb = command.type === "DECIDE" ? "Choose" : "Discard";
    const size = command.type === "ACTION" && command.action.a === "unlock-hatchway"
      ? pool.length === count + 1 ? `${count} or ${pool.length}` : `${count}–${pool.length}`
      : count;
    return { kind: "cards", cards: cityCards(view, new Set(pool)), prompt: `${verb} ${size}`, match: picked => siteSelection(first, picked) };
  }
  const payments: Payment[] = [];
  let prompt = "Discard";
  for (const item of choices) {
    const c = item.command;
    if (item.payment) {
      if (item.payment.reveal) prompt = "Reveal";
      payments.push(...paymentOptions(item));
    } else if (c.type === "ACTION") {
      const a = c.action;
      if ("cards" in a) payments.push({ item, cards: a.cards });
      else if (a.a === "infiltrate") {
        prompt = "Reveal";
        payments.push({ item, cards: a.revealCards });
      } else if (a.a === "shop-owner-swap") payments.push({ item, cards: a.discardCards });
      else return;
    } else if (c.type === "DECIDE" && c.answer.t === "room-choice" &&
      c.answer.choice.room === "pearl-directors-office" && !c.answer.choice.skip) {
      prompt = "Choose";
      payments.push({ item, cards: c.answer.choice.cards });
    } else return;
  }
  if (payments.length === 1) return { kind: "single", item: payments[0]!.item };
  const cards = cityCards(view, new Set(payments.flatMap(p => p.cards)));
  const sizes = [...new Set(payments.map(p => p.cards.length))].sort((a, b) => a - b);
  const count = sizes.length > 2 ? `${sizes[0]}–${sizes.at(-1)}` : sizes.join(" or ");
  const instruction = first.payment?.instruction;
  const extra = first.command.type === "ACTION" && first.command.action.a === "commercial-flight";
  return { kind: "cards", cards, match: picked => matchingPayments(payments, picked), prompt: instruction ? readable(view, instruction) : `${prompt} ${count}${extra ? " more" : ""}` };
}

function matchingPayments(payments: Payment[], selected: CardId[]) {
  const fitting = payments.filter(p => selected.every(id => p.cards.includes(id)));
  const available = new Set(fitting.flatMap(p => p.cards));
  return {
    item: fitting.find(p => p.cards.length === selected.length)?.item,
    available,
  };
}

function planFor(view: PlayerView, choices: OptionItem[]): Plan {
  if (!choices.length) throw new Error("An order needs at least one legal option");
  if (choices.length === 1) {
    const first = choices[0]!;
    if (first.moveCheckpoint) {
      const sources = checkpointOptions(first, view.game!.checkpoints);
      return { kind: "groups", groups: sources.map((item, i) => {
        const source = view.game!.checkpoints[i]!;
        return { label: `Move from ${source.map(id => pack.cityById[id].name).join(" ↔ ")}`, choices: [item] };
      }) };
    }
    return first.payment ? payments(view, choices)! : { kind: "single", item: first };
  }
  const game = view.game!;
  const by = (group: (item: OptionItem) => string | undefined): Plan | null => {
    const bins = Map.groupBy(choices, group);
    if (bins.size < 2 || bins.has(undefined)) return null;
    return { kind: "groups", groups: Array.from(bins, ([name, choices]) => ({ label: name!, choices })) };
  };

  const action = by(({ command: c }) => c.type === "ACTION" ? orders[c.action.a][0] : undefined);
  if (action) return action;
  const rooms = by(item => {
    const room = orderRoom(view, item);
    return room && approachLabel(view, room);
  });
  if (rooms) return rooms;
  const subject = (item: OptionItem) => {
    const c = item.command;
    if (c.type === "ACTION") {
      const a = c.action;
      if ("objective" in a) return game.objectives.find(o => o.id === a.objective)?.title;
      if (a.a === "share-intel") return a.direction === "give" ? `Give to ${nameOf(view, a.target)}` : `Take from ${nameOf(view, a.target)}`;
      if (a.a === "politician-give") return `Give to ${nameOf(view, a.to)}`;
      if (a.a === "aluminum-take") return `Take from ${nameOf(view, a.from)}`;
      if (a.a === "coordinator-move" && a.target.kind === "pawn") return nameOf(view, a.target.seat);
      const team = subjectTeam(item);
      if (team) {
        const piece = game.teams.find(t => t.id === team)!;
        return `${teamLabel(piece.id)} · ${piece.city && pack.cityById[piece.city].name}`;
      }
    }
    if (c.type === "DECIDE" && c.answer.t === "room-choice") {
      const pick = c.answer.choice;
      if ("skip" in pick && pick.skip) return "Decline";
      if (pick.room === "lg-armory") return pack.assetById[pick.asset].name;
      if (pick.room === "pearl-directors-office") return "Scratch 1 cover to take two cards";
    }
  };
  const goal = by(subject);
  if (goal) return goal;
  const byCity = (locate: (item: OptionItem) => CityId | undefined, map: boolean, prompt?: string): Plan | undefined => {
    const cities = Map.groupBy(choices, locate);
    if (cities.size < 2 || cities.has(undefined)) return;
    return { kind: "cities", cities: cities as Map<CityId, OptionItem[]>, map, prompt };
  };
  const checkpoint = (item: OptionItem) => item.command.type === "DECIDE" && item.command.answer.t === "place-free-checkpoint" && !item.command.answer.skip
    ? item.command.answer : undefined;
  if (choices.every(checkpoint)) {
    const edges = new Map<CityId, OptionItem[]>();
    for (const item of choices) {
      const { a, b } = checkpoint(item)!;
      for (const id of [a, b]) edges.set(id, [...(edges.get(id) ?? []), item]);
    }
    const center = [...edges].find(([, items]) => items.length === choices.length)?.[0];
    if (center) edges.delete(center);
    return { kind: "cities", map: true, cities: edges, prompt: center ? `Connect ${pack.cityById[center].name} to` : "Choose one end of the route" };
  }
  const cardsInPlay = new Map<CardId, CityId>();
  for (const { id, card } of [...game.seats.flatMap(s => game.players[s].hand), ...game.playerDiscard]) {
    if (card.kind === "city") cardsInPlay.set(id, card.city);
  }
  const lead = choices[0]!;
  const transfer = lead.command.type === "ACTION" && ["share-intel", "politician-give", "aluminum-take"].includes(lead.command.action.a);
  const cardTarget = byCity(({ command: c, payment }) => {
    if (c.type === "DECIDE" && c.answer.t === "room-choice" && "card" in c.answer.choice) {
      return cardsInPlay.get(c.answer.choice.card);
    }
    if (c.type !== "ACTION") return;
    const a = c.action;
    if (a.a === "shop-owner-swap") return cardsInPlay.get(a.takeCard);
    if (a.a === "share-intel" || a.a === "politician-give" || a.a === "aluminum-take" || a.a === "first-assistant-draw") {
      return cardsInPlay.get(a.card);
    }
    if (payment?.discardAfterReveal) return cardsInPlay.get(payment.discardAfterReveal);
  }, false, lead.payment?.discardAfterReveal ? "Discard for Evasive"
    : transfer ? `${subject(lead)} · Choose the City card` : "Choose the City card");
  if (cardTarget) return cardTarget;
  const moving = lead.command.type === "ACTION" && (lead.command.action.a === "drive-team" || lead.command.action.a === "coordinator-move");
  const flight = lead.command.type === "ACTION" && lead.command.action.a === "commercial-flight";
  const cities = byCity(o => destination(view, o.command), choices.every(o => o.command.type === "ACTION" ||
    (o.command.type === "DECIDE" && (o.command.answer.t === "border-security" || o.command.answer.t === "place-counter-surveillance" ||
      o.command.answer.t === "remove-agents-board" || o.command.answer.t === "remove-safehouse"))), moving ? subject(lead) : flight ? flightPrompt(view) : undefined);
  if (cities) return cities;
  const source = byCity(({ command: c }) => c.type === "ACTION" &&
    (c.action.a === "black-book-safehouse" || c.action.a === "build-safehouse") ? c.action.relocateFrom : undefined, true, "Move a safehouse from");
  if (source) return source;
  if (!choices.some(o => o.payment || o.moveCheckpoint)) {
    const costs = payments(view, choices);
    if (costs) return costs;
  }
  return { kind: "groups", groups: choices.map(item => ({ label: orderLabel(view, item), choices: [item] })) };
}

export function pieceChoices(order: Order | null) {
  if (order?.plan.kind !== "groups") return;
  const byPiece = Map.groupBy(order.choices, item => {
    const { command } = item;
    if (command.type !== "ACTION") return;
    const action = command.action;
    switch (action.a) {
      case "share-intel": return action.target;
      case "politician-give": return action.to;
      case "aluminum-take": return action.from;
      case "coordinator-move": return action.target.kind === "pawn" ? action.target.seat : action.target.team;
    }
    return subjectTeam(item);
  });
  if (byPiece.size > 1 && !byPiece.has(undefined)) return byPiece;
}

export function cardOrders(view: PlayerView, id: CardId) {
  return viewOptions(view).filter(item => item.command.type !== "PLAY" && involves(item, id));
}

function actionSource(choices: OptionItem[]): OrderSource {
  const kinds = new Set(choices.flatMap(({ command }) => command.type === "ACTION" ? [command.action.a] : []));
  return view => viewOptions(view).filter(({ command }) => command.type === "ACTION" && kinds.has(command.action.a));
}

export function orderFor(view: PlayerView, label: string, choices: OptionItem[], previous?: Order, fromCard = previous?.fromCard, origin?: OrderSource): Order {
  const decline = choices.length > 1 ? choices.find(({ command }) => {
    if (command.type !== "DECIDE") return false;
    const a = command.answer;
    if (a.t === "border-security") return a.done;
    if (a.t === "room-choice" && "skip" in a.choice &&
      (a.choice.room === "pearl-directors-office" || a.choice.room === "pearl-control-room" || a.choice.room === "lg-briefing-room")) return a.choice.skip;
    return (a.t === "place-free-checkpoint" || a.t === "remove-agents-board" || a.t === "free-infrared-goggles") && a.skip;
  }) : undefined;
  const plan = planFor(view, decline ? choices.filter(item => item !== decline) : choices);
  const picked = fromCard && plan.kind === "cards" && plan.match([]).available.has(fromCard) ? [fromCard] : [];
  const source = previous?.source ?? origin ?? (fromCard ? next => cardOrders(next, fromCard) : actionSource(choices));
  return { label, choices, source, plan, decline, picked, carry: [], fromCard, previous };
}

export function stillOffered(order: Order, view: PlayerView) {
  while (order.previous) order = order.previous;
  const current = new Map(order.source(view).map(option => [option.key, option]));
  return current.size === order.choices.length && current.size > 0 &&
    order.choices.every(item => isEqual(item, current.get(item.key)));
}

export function selectedOrder(order: Order) {
  if (order.sabikReply) return order.sabikReply;
  const { plan } = order;
  if (plan.kind === "single") return plan.item;
  if (plan.kind === "cards") return plan.match(order.picked).item;
}

export function pickCard(order: Order, id: CardId) {
  const { plan, picked } = order;
  if (plan.kind !== "cards" || !plan.match(picked).available.has(id)) return;
  return { ...order, picked: picked.includes(id) ? picked.filter(other => other !== id) : [...picked, id] };
}

export function orderCards(view: PlayerView, order: Order) {
  const { plan, picked } = order;
  const game = view.game!;
  if (plan.kind !== "cards" && (plan.kind !== "cities" || plan.map)) return;
  const first = order.choices[0]!.command;
  if (first.type === "DECIDE" && first.answer.t === "room-choice" && first.answer.choice.room === "lg-armory") return;
  const hand = game.seats.flatMap(seat => game.players[seat].hand);
  const pool = [...hand, ...game.playerDiscard];
  const available = plan.kind === "cards" ? plan.match(picked).available : undefined;
  const cities = plan.kind === "cards" ? plan.cards.keys() : plan.cities.keys();
  const cards = Array.from(cities, city => {
    const entry = pool.find(({ card }) => card.kind === "city" && card.city === city);
    if (!entry) throw new Error("Missing City card for " + city);
    return { city, ...entry };
  });
  const owner = game.seats.find(seat => cards.every(card => game.players[seat].hand.some(entry => entry.id === card.id)));
  return { cards, owner, available: available ?? new Set(cards.map(card => card.id)) };
}
