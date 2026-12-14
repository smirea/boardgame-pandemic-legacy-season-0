import type { SupplyItem } from "#lib/cards/tally.ts";
import type { MiniatureId } from "#lib/pieces/inventory.ts";
import { MONTH_TRACK } from "./layout.ts";

type ShelfItem = Exclude<SupplyItem, { display: "tracker" }>;
export type SupplyGroup = {
  item: ShelfItem;
  x: number;
  y: number;
  halfW: number;
  halfH: number;
  slots: { x: number; y: number; size: number; rotation: number }[];
};

export function supplyShelfLayout(items: readonly SupplyItem[]): SupplyGroup[] {
  const groups: SupplyGroup[] = [];
  const start = MONTH_TRACK.originX;
  const top = MONTH_TRACK.originY + MONTH_TRACK.cellH + 24;
  let left = start;
  let lower = start;
  for (const item of items) {
    if (item.display === "tracker" || (item.display === "slots" && !item.total)) continue;
    const id = item.miniature;
    const van = id.startsWith("van-");
    const satellite = id === "satellite";
    const counted = item.display === "count";
    const late = satellite || (counted && id !== "agent");
    const pitch = counted ? 60 : van ? 30 : satellite ? 29 : 26;
    const n = counted ? 1 : item.total;
    const width = n * pitch;
    // Leave the gap between the two lower banks clear for New York's stand.
    const x = satellite ? 460 : late ? lower : left;
    const y = top + (late ? 30 : 0);
    const size = van ? 0.46 : satellite ? 0.39 : id === "temporary" ? 0.44
      : id === "cube" ? 0.98 : id === "pursuit" || id === "checkpoint" ? 0.62 : 0.72;
    const rotation = van ? -0.26 : satellite ? -0.32 : 0;
    const slots = Array.from({ length: n }, (_, index) => ({
      x: x + (counted ? 15 : (index + 0.5) * pitch) + (late ? 0 : 2),
      y: y + (late ? 2 : 5), size, rotation,
    }));
    groups.push({ item, slots, x: x + width / 2, y, halfW: width / 2, halfH: 14 });
    if (!late) left += width + (id === "agent" ? 4 : 10);
    else if (!satellite) lower += width;
  }
  return groups;
}

// A deployment vacates its slot at takeoff. A return only fills it on landing.
export function visibleSupply(current: ShelfItem, previous?: readonly SupplyGroup[]): ShelfItem {
  const prior = previous?.find(group => group.item.key === current.key)?.item;
  return prior && prior.count < current.count ? { ...current, count: prior.count, warn: prior.warn } : current;
}

export function supplyAnchor(groups: readonly SupplyGroup[], id: MiniatureId, offset: number) {
  const group = groups.find(g => g.item.miniature === id);
  if (!group) return;
  return group.slots[group.item.display === "count" ? 0 : group.item.count - 1 - offset];
}
