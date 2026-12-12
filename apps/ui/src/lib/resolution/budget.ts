import { pack, placementCities, purchaseCost, type AssetId, type CityId, type PlayerView, type Purchase } from "@repo/game";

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
  for (const ids of Object.values(Object.groupBy(availableAssets, (id) => pack.assetById[id].name))) {
    const id = ids![0]!;
    const { name, text, cost } = pack.assetById[id];
    stock.push({ id, name, text, cost, count: ids!.length, cities: placementCities(id),
      orders: orders.filter((o) => o.t === "asset" && o.asset === id) });
  }
  return stock;
}

export function destinationLabel(view: PlayerView, order: Purchase) {
  if (order.t === "asset") {
    const name = view.campaign.passports[order.passport].aliases[order.affiliation].name;
    return [name, order.city && pack.cityById[order.city].name].filter(Boolean).join(" · ");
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
