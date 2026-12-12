import {
  BOX_GRANTS,
  pack,
  PASSPORT_COLORS,
  type Affiliation,
  type PassportColor,
  type SecuritySymbol,
} from "@repo/game";
import objective from "../../../../../docs/game/records/token/objective.json";
import tracker from "../../../../../docs/game/records/token/tracker.json";
import threat from "../../../../../docs/game/records/token/threat-marker.json";
import type { DeskModels, VehicleKey } from "#lib/scene/models.ts";

const supply = pack.supplies;
export const cubeBoxes = Object.entries(BOX_GRANTS).filter(([, grant]) => grant.cubes);
const van = (affiliation: Affiliation) =>
  ({
    kind: "van",
    affiliation,
    span: 0.039,
    height: 0.008,
    label: `${affiliation} van`,
    count: supply.teamsPerAffiliation,
  }) as const;
const agent = (number: number) =>
  ({
    kind: "agent",
    number,
    span: 0.034,
    height: 0.014,
    label: `Agent · ${number}`,
  }) as const;

export const miniatures = {
  "van-allied": van("allied"),
  "van-neutral": van("neutral"),
  "van-soviet": van("soviet"),
  "agent-1": agent(1),
  "agent-2": agent(2),
  "agent-3": agent(3),
  safehouse: { kind: "safehouse", label: "Permanent safehouse", span: 0.036, height: 0.011 },
  temporary: { kind: "temporary", label: "Temporary safehouse", span: 0.036, height: 0.011 },
  satellite: {
    kind: "satellite",
    label: "Satellite",
    span: 0.06,
    height: 0.018,
    count: supply.satellites,
  },
  cube: {
    kind: "cube", label: "Disease cube", span: 0.02, height: 0.0056,
    count: cubeBoxes.reduce((count, [, grant]) => count + grant.cubes, 0),
  },
  surveillance: { kind: "surveillance", label: "Surveillance", span: 0.019, height: 0.002 },
  incident: { kind: "incident", label: "Incident", span: 0.02, height: 0.0015 },
  outbreak: { kind: "outbreak", label: "Outbreak", span: 0.02, height: 0.0015 },
  pursuit: {
    kind: "pursuit",
    label: "Pursuit",
    span: 0.02,
    height: 0.0015,
    count: supply.pursuitTokens,
  },
  checkpoint: {
    kind: "checkpoint",
    label: "Checkpoint",
    span: 0.027,
    height: 0.004,
    count: supply.checkpointTokens,
  },
  center: { kind: "center", label: "Control center", span: 0.024, height: 0.005 },
  bugged: { kind: "bugged", label: "Bugged center", span: 0.024, height: 0.005 },
  target: { kind: "target", label: "Target", span: 0.017, height: 0.0055 },
  trial: { kind: "trial", label: "Trial", span: 0.017, height: 0.0055 },
  tracker: { kind: "tracker", label: "Tracker", span: 0.02, height: 0.0015, count: tracker.count },
  objective: {
    kind: "objective",
    label: "Objective",
    span: 0.02,
    height: 0.0015,
    count: objective.count,
  },
  action: {
    kind: "action",
    label: "Action",
    span: 0.02,
    height: 0.0015,
    count: supply.actionTokens,
  },
  threat: { kind: "threat", label: "Threat marker", span: 0.036, height: 0.002, count: threat.count },
} as const;

export type MiniatureId = keyof typeof miniatures;
export const miniatureIds = Object.keys(miniatures) as MiniatureId[];

export const securityBoxes = {
  "0006": pack.box0006Tokens,
  "0003": pack.box0003Tokens,
} satisfies Record<string, readonly SecuritySymbol[]>;

export type SecurityBox = keyof typeof securityBoxes;

const vehicles = { car: "Roadster", ferry: "Launch", plane: "Twin-prop" } satisfies Record<
  VehicleKey,
  string
>;

export type TrayPiece =
  | { kind: "operative"; seat: PassportColor; label: string }
  | { kind: "vehicle"; vehicle: VehicleKey; seat?: PassportColor; label: string }
  | { kind: "stand"; seats: readonly PassportColor[]; label: string }
  | { kind: "miniature"; id: MiniatureId; label: string };

export function inventory(models: DeskModels): TrayPiece[] {
  const stands: PassportColor[][] = [[]];
  for (const seat of PASSPORT_COLORS) {
    stands.push(...stands.map((group) => [...group, seat]));
  }
  const travel = (Object.keys(vehicles) as VehicleKey[]).flatMap((vehicle) => {
    if (!models.vehicles[vehicle]) throw new Error(`Missing vehicle model: ${vehicle}`);
    return PASSPORT_COLORS.map((seat) =>
      ({ kind: "vehicle", vehicle, seat, label: `${seat} ${vehicles[vehicle]}` }) as const,
    );
  });
  return [
    ...PASSPORT_COLORS.map(
      (seat) => ({ kind: "operative", seat, label: `${seat} operative` }) as const,
    ),
    ...travel,
    ...stands.filter((seats) => seats.length >= 2).sort((a, b) => a.length - b.length)
      .map((seats) => ({ kind: "stand", seats, label: seats.join(" · ") }) as const),
    ...miniatureIds.map((id) => {
      const item = miniatures[id];
      return {
        kind: "miniature",
        id,
        label: "count" in item ? `${item.label} × ${item.count}` : item.label,
      } as const;
    }),
  ];
}
