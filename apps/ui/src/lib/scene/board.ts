import { pack, type AnimationCue, type CityId, type PlayerView } from "@repo/game";
import { classifyTravelMode, type TravelMode } from "#lib/board/mapData.ts";
import type { MapStickerState } from "#lib/board/mapTexture.ts";
import type { BoardCityPieces, BoardSatellite } from "./parts/BoardPieces.svelte";

export function travelMode(move: Pick<Extract<AnimationCue, { cue: "pawn-move" }>, "from" | "to" | "by">): TravelMode {
  switch (move.by) {
    case "airlift":
    case "commercial-flight":
    case "unrecorded-flight":
    case "cargo-pilot":
    case "visa":
      return "air";
    default:
      return classifyTravelMode(move.from, move.to);
  }
}

export type Game = NonNullable<PlayerView["game"]>;

export type Board = {
  pieces: BoardCityPieces[];
  stickers: MapStickerState;
  satellites: BoardSatellite[];
  checkpoints: [CityId, CityId][];
  supplies: Game["supplies"] | null;
};

export function samePieces(a: Board, b: Board) {
  const physical = ({ pieces, satellites, checkpoints }: Board) => JSON.stringify([pieces, satellites, checkpoints]);
  return physical(a) === physical(b);
}

export const RESERVE = { x: 1427, y: 112 };

export function boardOf(game: Game | null): Board {
  const pieces: BoardCityPieces[] = [];
  const stickers: MapStickerState = {};
  if (game) {
    const missions = game.objectives.filter((o) => o.status === "active");
    for (const { id } of pack.cities) {
      const c = game.cities[id];
      const trial = missions.some((o) => o.trialCities.includes(id));
      const target = missions.some((o) => o.revealedTargetCity === id || o.targetCities?.includes(id));
      const teams = game.teams.filter((team) => team.city === id);
      pieces.push({
        pawns: game.seats.filter((s) => game.players[s].location === id).length,
        city: id, agents: c.agents, cubes: c.diseaseCubes, incidents: c.incidents, outbreaks: c.outbreaks,
        pursuit: c.pursuit, surveillance: c.surveillance,
        safehouse: c.safehouse ? (c.permanentSafehouse ? "permanent" : "temporary") : null,
        vans: teams.map((team) => team.affiliation), teamIds: teams.map((team) => team.id),
        controlCenter: c.controlCenter, bugged: c.bugged, trial, target, exposedIntensity: c.exposedIntensity,
      });
      stickers[id] = {
        permanentSafehouse: c.permanentSafehouse, exposedIntensity: c.exposedIntensity, contaminated: c.contaminated,
        controlCenter: c.controlCenter, bugged: c.bugged, trial, target,
        eliminated: missions.some((o) => o.eliminatedCities.includes(id)),
      };
    }
  }
  return {
    pieces, stickers, supplies: game?.supplies ?? null,
    satellites: game?.satellites.map((region) => ({ region })) ?? [], checkpoints: game?.checkpoints ?? [],
  };
}
