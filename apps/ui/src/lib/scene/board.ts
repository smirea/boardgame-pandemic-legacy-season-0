import { pack, type Affiliation, type AnimationCue, type CityId, type PlayerView, type RegionId, type TeamId } from "@repo/game";
import { supplyReserve } from "#lib/cards/tally.ts";
import { supplyShelfLayout, type SupplyGroup } from "./supplyShelf.ts";
import { cityObjectiveMarks, classifyTravelMode, type TravelMode } from "#lib/board/mapData.ts";
import type { MapStickerState } from "#lib/board/mapTexture.ts";

export type BoardCityPieces = {
  city: CityId;
  pawns?: number;
  agents?: number;
  cubes?: number;
  surveillance?: number;
  safehouse?: "permanent" | "temporary" | null;
  teamIds?: readonly TeamId[];
  vans?: readonly Affiliation[];
  incidents?: number;
  outbreaks?: number;
  pursuit?: boolean;
  exposedIntensity?: number | null;
  controlCenter?: boolean;
  bugged?: boolean;
};

export type BoardSatellite = {
  region: RegionId;
};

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
  shelf: SupplyGroup[];
  supplies: Game["supplies"] | null;
};

function layoutStickers(stickers: MapStickerState) {
  return pack.cities.flatMap(({ id }) => {
    const s = stickers[id];
    if (!s) return [];
    const flags = `${s.exposedIntensity == null ? "" : s.exposedIntensity ? "E" : "e"}${s.controlCenter ? "C" : ""}${cityObjectiveMarks(s).map(m => m.key).join(",")}`;
    return flags ? [`${id}:${flags}`] : [];
  });
}

export function samePieces(a: Board, b: Board) {
  const physical = ({ pieces, stickers, satellites, checkpoints }: Board) =>
    JSON.stringify([pieces, layoutStickers(stickers), satellites, checkpoints]);
  return physical(a) === physical(b);
}

export const RESERVE = { x: 1427, y: 112 };

export const PILES = {
  player: { x: 548, y: 808, width: 84, turn: -3 },
  playerDiscard: { x: 652, y: 808, width: 84, turn: 2 },
  first: { x: 748, y: 822, width: 94, turn: -2 },
  threat: { x: 900, y: 824, width: 150, turn: -3 },
  threatDiscard: { x: 1080, y: 824, width: 150, turn: 2 },
  end: { x: 112, y: 792, width: 84, turn: 0 },
  reserve: { ...RESERVE, width: 84, turn: 0 },
};

export function boardOf(game: Game | null, campaign?: PlayerView["campaign"]): Board {
  const pieces: BoardCityPieces[] = [];
  const stickers: MapStickerState = {};
  if (game) {
    const missions = game.objectives.filter((o) => o.status === "active");
    for (const { id } of pack.cities) {
      const c = game.cities[id];
      const teams = game.teams.filter((team) => team.city === id);
      pieces.push({
        pawns: game.seats.filter((s) => game.players[s].location === id).length,
        city: id, agents: c.agents, cubes: c.diseaseCubes, incidents: c.incidents, outbreaks: c.outbreaks,
        pursuit: c.pursuit, surveillance: c.surveillance,
        safehouse: c.safehouse ? (c.permanentSafehouse ? "permanent" : "temporary") : null,
        vans: teams.map((team) => team.affiliation), teamIds: teams.map((team) => team.id),
        controlCenter: c.controlCenter, bugged: c.bugged, exposedIntensity: c.exposedIntensity,
      });
      stickers[id] = {
        permanentSafehouse: c.permanentSafehouse, exposedIntensity: c.exposedIntensity, contaminated: c.contaminated,
        controlCenter: c.controlCenter, bugged: c.bugged,
        target: missions.some(o => o.kind === "known-cities" ? o.targetCities?.includes(id)
          : o.kind === "unknown-city" && o.targetRevealed && o.revealedTargetCity === id),
        trial: missions.some(o => o.kind === "disrupt-trial" && o.trialCities.includes(id)),
        infiltration: missions.some(o => o.kind === "infiltration" && o.positions.some(p => p.city === id)),
        quarantine: missions.some(o => o.kind === "quarantine-exposed" && o.positions.some(p => p.city === id)),
        bugCenter: missions.some(o => o.kind === "bug-existing-control-center" && o.positions.some(p => p.city === id)),
        pursuit: missions.some(o => o.kind === "pursuit" &&
          (o.positions.length ? o.positions.some(p => p.city === id) : o.pursuitStartCity === id)),
        eliminated: missions.some((o) => o.eliminatedCities.includes(id)),
      };
    }
  }
  return {
    shelf: game && campaign ? supplyShelfLayout(supplyReserve(campaign, game)) : [],
    pieces, stickers, supplies: game?.supplies ?? null,
    satellites: game?.satellites.map((region) => ({ region })) ?? [], checkpoints: game?.checkpoints ?? [],
  };
}
