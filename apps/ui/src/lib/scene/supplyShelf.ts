import { pack } from "@repo/game";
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
  slots: SupplySlot[];
};

export type SupplySlot = {
  x: number; y: number; size: number;
  rx: number; ry: number; rz: number; lift: number;
};

export const KREMLIN = { x: 974, y: 800 };
export const KREMLIN_TOWERS = { x: KREMLIN.x, y: KREMLIN.y - 57, halfW: 43, halfH: 24 };
export const agentSlots = Array.from({ length: pack.supplies.agents }, (_, index) => ({
  x: KREMLIN.x + (index % 9 - 4) * 15,
  y: KREMLIN.y - 19 + Math.floor(index / 9) * 15,
  size: 0.54, rx: 0, ry: 0, rz: 0, lift: 0,
}));

export function supplyShelfLayout(items: readonly SupplyItem[]): SupplyGroup[] {
  const groups: SupplyGroup[] = [];
  const start = MONTH_TRACK.originX;
  const top = MONTH_TRACK.originY + MONTH_TRACK.cellH + 24;
  let left = start;
  let lower = start;
  for (const item of items) {
    if (item.display === "tracker" || (item.display === "slots" && !item.total)) continue;
    const id = item.miniature;
    if (id === "agent") {
      groups.push({ item, x: KREMLIN.x, y: KREMLIN.y + 17, halfW: 73, halfH: 54, slots: agentSlots });
      continue;
    }
    const house = id === "temporary";
    const van = id.startsWith("van-");
    const satellite = id === "satellite";
    const counted = item.display === "count";
    const late = satellite || counted;
    const pitch = counted ? 60 : van ? 35 : 29;
    const n = counted ? 1 : item.total;
    const width = n * pitch;
    // Leave the gap between the two lower banks clear for New York's stand.
    const x = satellite ? 460 : late ? lower : left;
    const y = top + (late ? 30 : 0);
    const size = van || house ? 0.55 : satellite ? 0.36
      : id === "cube" ? 0.98 : id === "pursuit" || id === "checkpoint" ? 0.62 : 0.72;
    // Cancel the presentation angles in Miniature so the broad side lies flat.
    const rx = satellite ? -Math.PI / 2 - 0.24 : van || house ? -Math.PI / 2 : 0;
    const ry = house ? 0.45 - Math.PI / 2 : 0;
    // Half-depths of the normalized models in metres, with clearance for the fold.
    const depth = van ? 0.00862 : house ? 0.00974 : satellite ? 0.01448 : 0;
    const lift = depth ? depth * size + 0.0003 : 0;
    const slots = Array.from({ length: n }, (_, index) => ({
      x: x + (counted ? 15 : (index + 0.5) * pitch) + (late ? 0 : 2),
      y: y + (counted ? 2 : 11), size, rx, ry, rz: 0, lift,
    }));
    groups.push({ item, slots, x: x + width / 2, y, halfW: width / 2, halfH: 14 });
    if (!late) left += width + 14;
    else if (!satellite) lower += width;
  }
  return groups;
}

// A deployment vacates its slot at takeoff. A return only fills it on landing.
export function visibleSupply(current: ShelfItem, previous?: readonly SupplyGroup[]): ShelfItem {
  const prior = previous?.find(group => group.item.key === current.key)?.item;
  return prior && prior.count < current.count ? { ...current, count: prior.count, warn: prior.warn } : current;
}

export function supplyAnchor(groups: readonly SupplyGroup[], id: MiniatureId, offset: number, returningFrom?: number) {
  const group = groups.find(g => g.item.miniature === id);
  if (!group) return;
  if (group.item.display === "count" && id !== "agent") return group.slots[0];
  return group.slots[returningFrom === undefined ? group.item.count - 1 - offset : returningFrom + offset];
}
