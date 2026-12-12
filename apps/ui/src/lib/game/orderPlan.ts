import { pack, type CardId, type CityId, type OptionItem, type PlayerView } from "@repo/game";
import { orderRoom, roomLabel } from "#lib/infiltration/plan.ts";
import { destination, nameOf, orders, readable } from "./orders.ts";
import { drawName } from "./history.ts";

type Group = { label: string; choices: OptionItem[] };
type Payment = { item: OptionItem; cards: CardId[] };
type Plan =
  | { kind: "single"; item: OptionItem }
  | { kind: "groups"; groups: Group[] }
  | { kind: "cities"; cities: Map<CityId, OptionItem[]>; map: boolean }
  | { kind: "cards"; payments: Payment[]; cards: Map<CityId, CardId>; prompt: string };

export type Order = Group & { plan: Plan; picked: CardId[] };

function payments(view: PlayerView, choices: OptionItem[]): Plan | undefined {
  const payments: Payment[] = [];
  let prompt = "Discard";
  for (const item of choices) {
    const c = item.command;
    if (c.type === "ACTION") {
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
  const game = view.game!;
  const candidates = new Set(payments.flatMap(p => p.cards));
  const cards = new Map<CityId, CardId>();
  for (const { id, card } of [...game.players[game.active].hand, ...game.playerDiscard]) {
    if (candidates.has(id) && card.kind === "city") cards.set(card.city, id);
  }
  if (cards.size !== candidates.size) throw new Error("An order references unavailable City cards");
  const sizes = [...new Set(payments.map(p => p.cards.length))].sort((a, b) => a - b);
  const count = sizes.length > 2 ? `${sizes[0]}–${sizes.at(-1)}` : sizes.join(" or ");
  return { kind: "cards", cards, payments, prompt: `${prompt} ${count}` };
}

export function matchingPayments(plan: Extract<Plan, { kind: "cards" }>, selected: CardId[]) {
  const fitting = plan.payments.filter(p => selected.every(id => p.cards.includes(id)));
  const available = new Set(fitting.flatMap(p => p.cards));
  return {
    item: fitting.find(p => p.cards.length === selected.length)?.item,
    available,
  };
}

function planFor(view: PlayerView, choices: OptionItem[]): Plan {
  if (!choices.length) throw new Error("An order needs at least one legal option");
  if (choices.length === 1) return { kind: "single", item: choices[0]! };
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
    return room && roomLabel(view, room);
  });
  if (rooms) return rooms;
  const goal = by(({ command: c }) => {
    if (c.type === "ACTION") {
      const a = c.action;
      if ("objective" in a) return game.objectives.find(o => o.id === a.objective)?.title;
      if (a.a === "shop-owner-swap") return `Take ${drawName(a.takeCard)}`;
      if (a.a === "share-intel") return a.direction === "give" ? `Give to ${nameOf(view, a.target)}` : `Take from ${nameOf(view, a.target)}`;
      if (a.a === "politician-give") return `Give to ${nameOf(view, a.to)}`;
      if (a.a === "aluminum-take") return `Take from ${nameOf(view, a.from)}`;
      if (a.a === "coordinator-move" && a.target.kind === "pawn") return nameOf(view, a.target.seat);
      const team = "team" in a ? a.team : a.a === "assemble-team" ? a.relocateTeam
        : a.a === "coordinator-move" && a.target.kind === "team" ? a.target.team : null;
      if (team) {
        const piece = game.teams.find(t => t.id === team)!;
        return `${piece.affiliation} team · ${piece.city && pack.cityById[piece.city].name}`;
      }
    }
    if (c.type === "DECIDE" && c.answer.t === "room-choice") {
      const pick = c.answer.choice;
      if ("skip" in pick && pick.skip) return "Decline";
      if (pick.room === "lg-armory") return pack.assetById[pick.asset].name;
      if (pick.room === "pearl-directors-office") return "Scratch 1 cover to take two cards";
    }
  });
  if (goal) return goal;
  const costs = payments(view, choices);
  if (costs) return costs;
  const cities = Map.groupBy(choices, o => destination(view, o.command));
  if (cities.size > 1 && !cities.has(undefined)) {
    return { kind: "cities", cities: cities as Map<CityId, OptionItem[]>, map: choices.every(o => o.command.type === "ACTION") };
  }
  return { kind: "groups", groups: choices.map(item => ({ label: readable(view, item.label), choices: [item] })) };
}

export function orderFor(view: PlayerView, label: string, choices: OptionItem[]): Order {
  return { label, choices, plan: planFor(view, choices), picked: [] };
}

export function pickCard(order: Order, id: CardId) {
  const { plan, picked } = order;
  if (plan.kind !== "cards" || !matchingPayments(plan, picked).available.has(id)) return;
  return { ...order, picked: picked.includes(id) ? picked.filter(other => other !== id) : [...picked, id] };
}
