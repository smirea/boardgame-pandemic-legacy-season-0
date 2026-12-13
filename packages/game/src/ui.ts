import { reject } from "./engine";
import { edgesOfRoom, otherRoom } from "./helpers";
import type { CardId, InfiltrationSiteId, RoomId, SeatId } from "./ids";
import { optionsFor, type OptionItem } from "./options";
import type { World } from "./state";

export type CorridorReachability = {
  edgeId: string;
  toRoom?: RoomId;
  kind: "security" | "hatchway";
  legal: boolean;
  reason: string | null;
  suggestedCards: CardId[];
  tunnelOpen: boolean;
};

/** Computes legal infiltration moves and hatchway unlocks from a seat's current room using `reject()`. */
export function infiltrationReachability(
  world: World,
  seat: SeatId,
  undoDepth = 0,
  offers?: readonly OptionItem[],
): (CorridorReachability & { toRoom: RoomId })[] {
  const game = world.game;
  if (!game) return [];
  const playerState = game.players[seat];
  if (!playerState?.infiltration) return [];
  const playerId = world.table.seats.find((s) => s.seat === seat)?.player ?? null;
  if (!playerId) return [];

  const siteId: InfiltrationSiteId = playerState.infiltration.site;
  const room = playerState.infiltration.room;
  const choices = offers ?? optionsFor(world, playerId, undoDepth);
  return edgesOfRoom(siteId, room).map((edge) => {
    const toRoom = otherRoom(edge, room);
    const tunnelOpen = !!edge.hatchway && world.campaign.pearlTunnels.includes(edge.id);
    const unlocking = edge.hatchway && !tunnelOpen;
    for (const { command } of choices) {
      if (command.type !== "ACTION") continue;
      const a = command.action;
      if (a.a === "unlock-hatchway" && a.edgeId === edge.id) {
        return { edgeId: edge.id, toRoom, kind: "hatchway", legal: true, reason: null, suggestedCards: a.cards, tunnelOpen };
      }
      if (a.a === "infiltrate" && a.to === toRoom) {
        return {
          edgeId: edge.id, toRoom, kind: tunnelOpen ? "hatchway" : "security",
          legal: true, reason: null, suggestedCards: a.revealCards, tunnelOpen,
        };
      }
    }
    const reason = reject(world, {
      type: "ACTION", player: playerId,
      action: unlocking ? { a: "unlock-hatchway", edgeId: edge.id, cards: [] } : { a: "infiltrate", to: toRoom, revealCards: [] },
    }, undoDepth);
    return {
      edgeId: edge.id, toRoom, kind: edge.hatchway ? "hatchway" : "security",
      legal: reason === null, reason, suggestedCards: [], tunnelOpen,
    };
  });
}
