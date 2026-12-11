import { pack } from "./content/pack";
import { reject } from "./engine";
import {
  cityDef,
  cityOfCard,
  edgesOfRoom,
  otherRoom,
} from "./helpers";
import type { AssetId, CardId, CityId, InfiltrationSiteId, RoomId, SeatId } from "./ids";
import { findHatchwayCards, findSatisfyingCardSubset } from "./options";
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
  toRoom: RoomId;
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
): CorridorReachability[] {
  const game = world.game;
  if (!game) return [];
  const playerState = game.players[seat];
  if (!playerState?.infiltration) return [];
  const playerId = world.table.seats.find((s) => s.seat === seat)?.player ?? null;
  if (!playerId) return [];

  const siteId: InfiltrationSiteId = playerState.infiltration.site;
  const room = playerState.infiltration.room;
  const siteState = game.infiltrationSites[siteId];
  const handCityCards = playerState.hand.filter((id) => game.playerCards[id]?.kind === "city");
  const out: CorridorReachability[] = [];

  for (const edge of edgesOfRoom(siteId, room)) {
    const toRoom = otherRoom(edge, room);
    if (edge.hatchway) {
      const tunnelOpen = world.campaign.pearlTunnels.includes(edge.id);
      if (tunnelOpen) {
        const reason = reject(
          world,
          { type: "ACTION", player: playerId, action: { a: "infiltrate", to: toRoom, revealCards: [] } },
          undoDepth,
        );
        out.push({
          edgeId: edge.id,
          toRoom,
          kind: "hatchway",
          legal: reason === null,
          reason,
          suggestedCards: [],
          tunnelOpen: true,
        });
      } else {
        const cards = findHatchwayCards(world, handCityCards) ?? [];
        const reason =
          cards.length > 0
            ? reject(
                world,
                {
                  type: "ACTION",
                  player: playerId,
                  action: { a: "unlock-hatchway", edgeId: edge.id, cards },
                },
                undoDepth,
              )
            : "Need City cards whose keypad values sum to at least 10";
        out.push({
          edgeId: edge.id,
          toRoom,
          kind: "hatchway",
          legal: reason === null,
          reason,
          suggestedCards: cards,
          tunnelOpen: false,
        });
      }
      continue;
    }

    const edgeTokens = (siteState?.tokens ?? []).filter((t) => t.edgeId === edge.id);
    const revealedSymbols = edgeTokens.filter((t) => t.revealed).map((t) => t.symbol);
    const subset = findSatisfyingCardSubset(world, seat, revealedSymbols, handCityCards);
    const revealCards = subset ?? [];
    const reason =
      subset !== null
        ? reject(
            world,
            {
              type: "ACTION",
              player: playerId,
              action: { a: "infiltrate", to: toRoom, revealCards },
            },
            undoDepth,
          )
        : "Hand does not satisfy revealed security tokens";
    out.push({
      edgeId: edge.id,
      toRoom,
      kind: "security",
      legal: reason === null,
      reason,
      suggestedCards: revealCards,
      tunnelOpen: false,
    });
  }

  return out;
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
