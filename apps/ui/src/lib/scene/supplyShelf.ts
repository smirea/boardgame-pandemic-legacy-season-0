import type { SupplyItem } from "#lib/cards/tally.ts";
import type { MiniatureId } from "#lib/pieces/inventory.ts";
import { SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
import { MONTH_TRACK, SHEET_SCALE } from "./layout.ts";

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

export const KREMLIN = { x: 1100, y: 672 };
export const KREMLIN_TOWERS = { x: KREMLIN.x, y: KREMLIN.y - 71, halfW: 35, halfH: 31 };
export const CRITICAL_AGENTS = 4;
// The tray sits on the desk past the map's lower right corner. Its tokens travel to and from this point.
const TRAY = { x: SHEET_W + 160, y: SHEET_H + 20 };
/** Loose tokens wait in the tray beside the map. Everything else stands on it. */
export function inTray(item: SupplyItem) {
  return item.display === "count" && item.miniature !== "agent";
}

// The GLB faces +X. Its 25 mm height and 14.4 mm plinth both inherit Miniature's 0.85 scale.
const agentLength = 0.025 * 0.85;
const agentRadius = 0.0072 * 0.85;
// Beyond eleven columns a third row leaves more space per miniature.
const agentRows = (count: number) => count <= 22 ? 2 : 3;
const agentLift = (size: number) => agentRadius * size + 0.0005;

export function agentSlots(count: number): SupplySlot[] {
  const capacity = Math.max(16, count);
  const rows = agentRows(capacity);
  const columns = Math.ceil(capacity / rows);
  const width = 144 / columns;
  const height = 64 / rows;
  const size = 0.89 * SHEET_SCALE * Math.min(width / (2 * agentRadius), height / agentLength);
  return Array.from({ length: count }, (_, i) => {
    // Open the middle row between pairs so the top and bottom agents never swap sides.
    const row = rows === 2 ? i % 2 : [0, 2, 1, 1, 0, 2][i % 6]!;
    return {
      x: KREMLIN.x - 72 + (Math.floor(i / rows) + 0.5) * width,
      // The pivot is at the feet. Tipping about X projects the head north.
      y: KREMLIN.y - 30 + (row + 0.5) * height + agentLength * size / (2 * SHEET_SCALE),
      size, rx: -Math.PI / 2, ry: 0.2 - Math.PI / 2, rz: 0, lift: agentLift(size),
    };
  });
}

export function visibleAgents(slots: SupplySlot[], previous: SupplySlot[] | undefined, progress: number) {
  if (!previous || previous.length === slots.length) return slots;
  const t = progress * progress * (3 - 2 * progress);
  // Inserting the middle row briefly halves the distance between adjacent columns.
  const clearance = agentRows(previous.length) === agentRows(slots.length) ? 1 : 1 - 0.5 * Math.sin(t * Math.PI);
  return slots.slice(0, previous.length).map((slot, i) => {
    const from = previous[i]!;
    const full = from.size + (slot.size - from.size) * t;
    const size = full * clearance;
    return {
      ...slot,
      x: from.x + (slot.x - from.x) * t,
      y: from.y + (slot.y - from.y) * t - (full - size) * agentLength / (2 * SHEET_SCALE),
      size, lift: agentLift(size),
    };
  });
}

export function supplyShelfLayout(items: readonly SupplyItem[]): SupplyGroup[] {
  const groups: SupplyGroup[] = [];
  const start = MONTH_TRACK.originX;
  const top = MONTH_TRACK.originY + MONTH_TRACK.cellH + 24;
  let left = start;
  for (const item of items) {
    if (item.display === "tracker" || (item.display === "slots" && !item.total)) continue;
    const id = item.miniature;
    if (id === "agent") {
      groups.push({ item, x: KREMLIN.x, y: KREMLIN.y - 12, halfW: 82, halfH: 55, slots: agentSlots(item.count) });
      continue;
    }
    const house = id === "temporary";
    const van = id.startsWith("van-");
    const satellite = id === "satellite";
    const tray = inTray(item);
    const pitch = van ? 35 : house ? 18 : 29;
    const n = tray ? 1 : item.total;
    const width = n * pitch;
    const x = satellite ? start : left;
    const y = top + (satellite ? 32 : 0);
    const size = van || house ? 0.55 : satellite ? 0.36
      : id === "cube" ? 0.98 : id === "pursuit" || id === "checkpoint" ? 0.62 : 0.72;
    // Cancel the presentation angles in Miniature so the broad side lies flat.
    const rx = satellite ? -Math.PI / 2 - 0.24 : van || house ? -Math.PI / 2 : 0;
    const ry = house ? 0.45 - Math.PI / 2 : 0;
    // Half-depths of the normalized models in metres, with clearance for the fold.
    const depth = van ? 0.00862 : house ? 0.00974 : satellite ? 0.01448 : 0;
    const lift = depth ? depth * size + 0.0003 : 0;
    if (tray) {
      groups.push({ item, slots: [{ ...TRAY, size, rx, ry, rz: 0, lift }], ...TRAY, halfW: 0, halfH: 0 });
      continue;
    }
    const slots = Array.from({ length: n }, (_, index) => ({
      x: x + (index + 0.5) * pitch + 2, y: y + 11, size, rx, ry, rz: 0, lift,
    }));
    groups.push({ item, slots, x: x + width / 2, y, halfW: width / 2, halfH: 14 });
    if (!satellite) left += width + 14;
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
