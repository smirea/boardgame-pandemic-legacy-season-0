import { assetLabel } from "#lib/audio/contacts.ts";
import { pack, type AliasView } from "@repo/game";

export function occupationDetails(id: AliasView["occupation"], used: readonly string[]) {
  const key = id === "aluminum-salesperson" ? "aluminum-take" : id;
  return {
    occupation: id && pack.occupationById[id],
    occupationStatus: key && used.includes(key) ? "Used this turn" : "",
  };
}

export function assetDetails(item: AliasView["assets"][number], used: readonly string[]) {
  const asset = pack.assetById[item.id];
  const city = item.city && pack.cityById[item.city].name;
  const spent = asset.maxBoxes && item.boxesChecked >= asset.maxBoxes;
  const status = item.dead ? "Deceased" : spent ? "Spent" : used.includes(item.id) ? "Used this turn" : "";
  return { asset, label: assetLabel(item.id), city, status };
}

export function liabilityDetails(item: AliasView["liabilities"][number]) {
  return { liability: pack.liabilityById[item.id], region: item.region && pack.regionNames[item.region] };
}

export function identityDetails(alias: AliasView, used: readonly string[] = []) {
  return {
    ...occupationDetails(alias.occupation, used),
    specialty: alias.specialization && pack.specializationById[alias.specialization],
    cover: alias.coverTrackLength - alias.coverScratched,
    assets: alias.assets.map(item => {
      const { label, city, status } = assetDetails(item, used);
      return [label, city, status].filter(Boolean).join(" · ");
    }),
    liabilities: alias.liabilities.map(item => {
      const { liability, region } = liabilityDetails(item);
      return [liability.name, region].filter(Boolean).join(" · ");
    }),
  };
}
