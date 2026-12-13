import { markSeen, toSave, type PlayerId, type World } from "@repo/game";
import type { Attendance } from "./attendance.ts";

// The colon keeps this campaign-local receipt key outside the peer ID alphabet.
const soloViewer = "solo:wardrobe";

export function wardrobeViewer(world: World, person: PlayerId, attendance: Attendance | null) {
  if (attendance) return person;
  const { seen } = world.campaign.wardrobe;
  if (seen.some(s => s.viewer === soloViewer)) return soloViewer;
  const first = world.table.seats[0]?.player;
  return seen.find(s => s.viewer === first)?.viewer ?? soloViewer;
}

export function preserveSoloReceipts(world: World, leaving: PlayerId) {
  const { seen } = world.campaign.wardrobe;
  if (leaving !== world.table.seats[0]?.player || !seen.length || seen.some(s => s.viewer === soloViewer)) return;

  // Older saves used the first seat. Keep even an empty list so the next person's reads stay separate.
  const next = toSave(world).world;
  markSeen(next.campaign.wardrobe, soloViewer, seen.find(s => s.viewer === leaving)?.items ?? []);
  return next;
}
