import { pack, type CityId } from "@repo/game";
import { editions, type Edition } from "./editions.ts";

const plates = import.meta.glob<string>("./art/*/*.webp", { eager: true, import: "default", query: "?url" });

export function cityArt(edition: Edition, city: CityId) {
  const url = plates[`./art/${edition}/${city}.webp`];
  if (!url) throw new Error(`Missing ${editions[edition]} illustration for ${city}`);
  return url;
}

for (const edition of Object.keys(editions) as Edition[]) {
  for (const { id } of pack.cities) cityArt(edition, id);
}
