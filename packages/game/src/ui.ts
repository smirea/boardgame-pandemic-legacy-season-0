import { pack } from "./content/pack";
import { reject } from "./engine";
import {
  cityDef,
  cityOfCard,
  edgesOfRoom,
  otherRoom,
} from "./helpers";
import type { AssetId, CardId, CityId, InfiltrationSiteId, RoomId, SeatId } from "./ids";
import { optionsFor, type OptionItem } from "./options";
import type { World } from "./state";

/** Shortest city-to-city path along board routes (optionally avoiding blocked edges). */
export function shortestCityPath(
  from: CityId,
  to: CityId,
  blockedEdges: readonly [CityId, CityId][] = [],
): CityId[] {
  if (from === to) return [from];
  const blocked = new Set(
    blockedEdges.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)),
  );
  const visited = new Set<CityId>([from]);
  const parent = new Map<CityId, CityId>();
  const queue: CityId[] = [from];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const nb of cityDef(curr).connections) {
      if (visited.has(nb)) continue;
      const key = curr < nb ? `${curr}|${nb}` : `${nb}|${curr}`;
      if (blocked.has(key)) continue;
      visited.add(nb);
      parent.set(nb, curr);
      if (nb === to) {
        const path: CityId[] = [to];
        let cur: CityId | undefined = curr;
        while (cur) {
          path.unshift(cur);
          cur = parent.get(cur);
        }
        return path;
      }
      queue.push(nb);
    }
  }
  return [];
}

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
        return { edgeId: edge.id, toRoom, kind: tunnelOpen ? "hatchway" : "security",
          legal: true, reason: null, suggestedCards: a.revealCards, tunnelOpen };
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

export type DirectCityTarget = {
  city: CityId;
  actionType:
    | "drive"
    | "commercial-flight"
    | "unrecorded-flight"
    | "visa-move"
    | "cargo-pilot-flight";
  cardId?: CardId;
  assetId?: AssetId;
};

/** Returns all directly reachable cities for `seat` during `playing.actions` validated via `reject()`. */
export function legalMoveTargets(
  world: World,
  seat: SeatId,
  undoDepth = 0,
): DirectCityTarget[] {
  const game = world.game;
  if (!game) return [];
  const player = game.players[seat];
  const playerId = world.table.seats.find((s) => s.seat === seat)?.player ?? null;
  if (!player || !playerId || player.infiltration) return [];

  const out: DirectCityTarget[] = [];
  const seen = new Set<CityId>();
  const loc = player.location;

  for (const nb of cityDef(loc).connections) {
    if (
      reject(
        world,
        { type: "ACTION", player: playerId, action: { a: "drive", to: nb } },
        undoDepth,
      ) === null
    ) {
      out.push({ city: nb, actionType: "drive" });
      seen.add(nb);
    }
  }

  if (player.passport && player.activeAlias) {
    const alias = world.campaign.passports[player.passport].aliases[player.activeAlias];
    for (const att of alias.assets) {
      if (att.dead || !att.city || seen.has(att.city)) continue;
      if (
        reject(
          world,
          { type: "ACTION", player: playerId, action: { a: "visa-move", asset: att.id } },
          undoDepth,
        ) === null
      ) {
        out.push({ city: att.city, actionType: "visa-move", assetId: att.id });
        seen.add(att.city);
      }
    }
  }

  for (const cardId of player.hand) {
    const city = cityOfCard(game, cardId);
    if (!city || seen.has(city)) continue;
    if (
      reject(
        world,
        { type: "ACTION", player: playerId, action: { a: "commercial-flight", card: cardId } },
        undoDepth,
      ) === null
    ) {
      out.push({ city, actionType: "commercial-flight", cardId });
      seen.add(city);
    }
  }

  for (const ct of pack.cities) {
    if (ct.id === loc || seen.has(ct.id)) continue;
    if (
      reject(
        world,
        { type: "ACTION", player: playerId, action: { a: "cargo-pilot-flight", to: ct.id } },
        undoDepth,
      ) === null
    ) {
      out.push({ city: ct.id, actionType: "cargo-pilot-flight" });
      seen.add(ct.id);
    }
  }

  return out;
}
