import { assetStacks, pack, placementCities, purchaseCost, type AssetId, type BoughtEntry, type CityId, type PlayerView, type Purchase } from "@repo/game";
import { isEqual } from "es-toolkit";

export function refundIndex(before: BoughtEntry[], after: BoughtEntry[], requested: number | undefined, local: boolean) {
  // Matching both ends leaves only the removed row or a run of identical, adjacent copies.
  let first = after.length;
  while (first > 0 && isEqual(before[first], after[first - 1])) first--;
  let last = 0;
  while (last < after.length && isEqual(before[last], after[last])) last++;
  if (first > last) return undefined;
  if (requested !== undefined && requested >= first && requested <= last) return requested;

  // The host retains engine objects. Network patches can preserve a slot instead of its contents.
  if (local) {
    const removed = before.findIndex((entry, i) => entry !== after[i]);
    if (removed >= first && removed <= last) return removed;
  }
  return first;
}

export type UpkeepMap = {
  cities: ReadonlySet<CityId>;
  hint?: string;
  pick: (id: CityId) => void;
};

export type Article = {
  id: AssetId | "permanent-safehouse" | "counter-surveillance";
  name: string;
  text: string;
  cost: number;
  count: number;
  orders: Purchase[];
  cities: CityId[];
};

export function priceList(view: PlayerView) {
  const { availableAssets, availablePermanentSafehouses, availableCounterSurveillance } = view.campaign;
  const orders = view.options.flatMap(({ command }) => command.type === "PURCHASE" ? [command.purchase] : []);
  const stock: Article[] = [];
  const stickers = [
    { id: "permanent-safehouse", name: "Permanent safehouse", count: availablePermanentSafehouses,
      text: "Keep a safehouse from this operation on the map for future games." },
    { id: "counter-surveillance", name: "Counter-surveillance", count: availableCounterSurveillance,
      text: "Remove one surveillance sticker from a city." },
  ] as const;
  for (const item of stickers) {
    const matches = orders.filter((o) => o.t === item.id);
    stock.push({ ...item, cost: purchaseCost({ t: item.id }), orders: matches,
      cities: matches.flatMap((o) => o.city ?? []) });
  }
  const bought = view.game!.upkeep!.bought.flatMap(({ purchase }) => purchase.t === "asset" ? [purchase.asset] : []);
  const available = new Map(assetStacks(availableAssets).map(stack => [pack.assetById[stack.id].name, stack]));
  // Keep this round's sold stacks in print order. The top visa can change after any purchase or refund.
  const visible = pack.assets.filter(a => availableAssets.includes(a.id) || bought.includes(a.id));
  for (const stack of assetStacks(visible.map(a => a.id))) {
    const { name, text, cost } = pack.assetById[stack.id];
    const { id, count } = available.get(name) ?? { id: stack.id, count: 0 };
    stock.push({ id, name, text, cost, count, cities: placementCities(id),
      orders: orders.filter((o) => o.t === "asset" && o.asset === id) });
  }
  return stock;
}

export function destinationLabel(view: PlayerView, order: Purchase) {
  if (order.t === "asset") {
    const passports = view.campaign.passports;
    const alias = passports[order.passport].aliases[order.affiliation];
    const ambiguous = Object.values(passports).some(p => Object.values(p.aliases).some(
      other => other !== alias && other.created && other.name === alias.name,
    ));
    const occupation = ambiguous && alias.occupation && pack.occupationById[alias.occupation].name;
    return [alias.name, occupation, order.city && pack.cityById[order.city].name].filter(Boolean).join(" · ");
  }
  return pack.cityById[order.city].name;
}

export function itemLabel(order: Purchase) {
  switch (order.t) {
    case "permanent-safehouse": return "Permanent safehouse";
    case "counter-surveillance": return "Counter-surveillance";
    case "asset": return pack.assetById[order.asset].name;
  }
}
