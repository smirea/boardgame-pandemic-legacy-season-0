import { cityDef } from "./helpers";
import type { CardId, CityId, ObjectiveId, PlayerId } from "./ids";
import type { OptionItem } from "./options";
import type { PlayerView } from "./view";

const keypadMinimum = 10;
const city = (id: CardId) => id.slice("city:".length) as CityId;
const keypad = (id: CardId) => cityDef(city(id)).keypad;
const keypadTotal = (cards: CardId[]) => cards.reduce((n, id) => n + keypad(id), 0);

export function comparePayments(a: CardId[], b: CardId[]) {
  return a.length - b.length || keypadTotal(a) - keypadTotal(b);
}

type Summary = { choices: number; examples: CardId[][] };

// Count both branches, retaining only the route preview. Including the earlier card
// first preserves the hand-order tie break of the full query.
export function hatchwaySummary(pool: CardId[]): Summary {
  const suffix = new Map<number, Summary>();
  function solve(index: number, remaining: number): Summary {
    if (index === pool.length) return remaining ? { choices: 0, examples: [] } : { choices: 1, examples: [[]] };
    const key = index * (keypadMinimum + 1) + remaining;
    const known = suffix.get(key);
    if (known) return known;
    const id = pool[index]!;
    const take = solve(index + 1, Math.max(0, remaining - keypad(id)));
    const leave = solve(index + 1, remaining);
    const choices = take.choices + leave.choices;
    const examples = [...take.examples.map(cards => [id, ...cards]), ...leave.examples].sort(comparePayments);
    const result = { choices, examples: choices > 3 ? examples.slice(0, 1) : examples };
    suffix.set(key, result);
    return result;
  }
  return solve(0, keypadMinimum);
}

export function combinations(size: number, count: number) {
  let choices = 1;
  for (let i = 1; i <= count; i++) choices = choices * (size - i + 1) / i;
  return choices;
}

export function officeOffer(player: PlayerId, cards: CardId[], showKeypads = false): OptionItem {
  return {
    key: `room:directors-office:${cards.map(city).join("+")}`,
    label: `Scratch 1 cover to draw ${cards.map(id => cityDef(city(id)).name + (showKeypads ? ` (Keypad ${keypad(id)})` : "")).join(" + ")}`,
    category: "decision",
    command: { type: "DECIDE", player, answer: {
      t: "room-choice", choice: { room: "pearl-directors-office", skip: false, cards },
    } },
  };
}

type Target = { edgeId: string } | { objective: ObjectiveId };

export function siteOffer(player: PlayerId, target: Target, title: string, cards: CardId[]): OptionItem {
  const cost = cards.map(id => cityDef(city(id)).name).join(" + ");
  if ("edgeId" in target) {
    const { edgeId } = target;
    return {
      key: `unlock-hatchway:${edgeId}:${cards.join(",")}`,
      label: `Unlock hatchway to ${title} · Discard ${cost} · Keypad ${keypadTotal(cards)}`,
      category: "action",
      command: { type: "ACTION", player, action: { a: "unlock-hatchway", edgeId, cards } },
    };
  }
  const { objective } = target;
  return {
    key: `complete-infiltration:${objective}:${cards.join(",")}`,
    label: `Complete ${title} · Discard ${cost}`,
    category: "action",
    command: { type: "ACTION", player, action: { a: "complete-infiltration-objective", objective, cards } },
  };
}

/** Keep the source order for the discard pile and replay, regardless of click order. */
export function siteSelection(offer: OptionItem, selected: readonly CardId[]): {
  available: Set<CardId>;
  item?: OptionItem;
  keypad?: { total: number; minimum: number; target: string };
} {
  const { command, payment } = offer;
  if (!payment?.site) throw new Error("Expected a site payment");
  const { pool, count, site } = payment;
  const cards = pool.filter(id => selected.includes(id));
  const unlock = command.type === "ACTION" && command.action.a === "unlock-hatchway";
  const available = new Set<CardId>();
  if (cards.length !== selected.length || (!unlock && cards.length > count)) return { available };
  for (const id of !unlock && cards.length === count ? cards : pool) available.add(id);
  if (unlock && !site.title) throw new Error("Missing hatchway destination");
  const keypad = unlock && site.title ? { total: keypadTotal(cards), minimum: keypadMinimum, target: site.title } : undefined;
  if (keypad ? keypad.total < keypad.minimum : cards.length !== count) return { available, keypad };
  if (command.type === "DECIDE" && command.answer.t === "room-choice" && command.answer.choice.room === "pearl-directors-office") {
    return { available, item: officeOffer(command.player, cards) };
  }
  if (site.title && command.type === "ACTION" && (command.action.a === "unlock-hatchway" || command.action.a === "complete-infiltration-objective")) {
    return { available, keypad, item: siteOffer(command.player, command.action, site.title, cards) };
  }
  throw new Error("Unknown site payment");
}

export function accessTokens(view: PlayerView) {
  const offered = view.options.some(({ command }) => command.type === "DECIDE" && command.answer.t === "room-choice"
    && command.answer.choice.room === "pearl-access-panel" && !command.answer.choice.skip);
  return offered ? view.game!.infiltrationSites.pearl!.tokens.filter(t => t.revealed).map(t => t.id) : [];
}

export function accessSwap(view: PlayerView, first: string, second: string) {
  const pair = accessTokens(view).filter(id => id === first || id === second);
  if (pair.length !== 2) return;
  return {
    type: "DECIDE", player: view.viewer, answer: {
      t: "room-choice", choice: { room: "pearl-access-panel", skip: false, tokenA: pair[0]!, tokenB: pair[1]! },
    },
  } as const;
}
