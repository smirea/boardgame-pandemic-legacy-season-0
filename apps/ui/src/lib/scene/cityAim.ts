import { pack, type CityId } from "@repo/game";
import { CITY_POS } from "#lib/board/mapData.ts";
import type { Table } from "./table.svelte.ts";

const directions = new Map<string, readonly [number, number]>([
  ["ArrowLeft", [-1, 0]],
  ["ArrowRight", [1, 0]],
  ["ArrowUp", [0, -1]],
  ["ArrowDown", [0, 1]],
]);

export function arrowCity(from: CityId, key: string, surface: NonNullable<Table["surface"]>) {
  const direction = directions.get(key);
  if (!direction) return;
  const [dx, dy] = direction;
  const start = surface.toScreen(CITY_POS[from]);
  let best = from;
  let score = Infinity;
  for (const { id } of pack.cities) {
    const point = surface.toScreen(CITY_POS[id]);
    const x = point.x - start.x, y = point.y - start.y;
    const forward = x * dx + y * dy;
    if (forward <= 0) continue;
    // Distance divided by the cosine of the turn penalizes nearly perpendicular hops.
    const cost = (x * x + y * y) / forward;
    if (cost < score) {
      best = id;
      score = cost;
    }
  }
  return best;
}

const letters = (text: string) => text.normalize("NFD").replace(/\p{M}|\s/gu, "").toLowerCase();
const names = pack.cities.map(({ id, name }) => ({ id, name: letters(name) }));

export function typedCity(from: CityId, prefix: string, key: string) {
  if (!/^\p{L}$/u.test(key)) return;
  const initial = letters(key);
  if (prefix) {
    const match = names.find(city => city.name.startsWith(prefix + initial));
    if (match) return { id: match.id, prefix: prefix + initial };
  }
  const matches = names.filter(city => city.name.startsWith(initial));
  if (!matches.length) return;
  const next = matches.findIndex(city => city.id === from) + 1;
  return { id: matches[next % matches.length]!.id, prefix: initial };
}
