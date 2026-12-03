import type {
  AgentPortraitId,
  CastPortraitId,
  DisguiseId,
  GeneratedAssetEntry,
  PropAssetId,
  ScenePlateId,
} from "../contracts";
import { ASSETS } from "./manifest.generated";

export { ASSETS };

function required(entry: GeneratedAssetEntry | undefined, kind: string, id: string): GeneratedAssetEntry {
  if (!entry) throw new Error(`Missing ${kind} art: ${id}`);
  return entry;
}

export function castPortrait(id: CastPortraitId): GeneratedAssetEntry {
  return required(ASSETS.cast[id], "cast", id);
}

export function agentPortrait(id: AgentPortraitId): GeneratedAssetEntry {
  return required(ASSETS.agents[id], "agent", id);
}

export function disguiseArt(id: DisguiseId): GeneratedAssetEntry {
  return required(ASSETS.disguises[id], "disguise", id);
}

export function propArt(id: PropAssetId): GeneratedAssetEntry {
  return required(ASSETS.props[id], "prop", id);
}

export function scenePlate(id: ScenePlateId): GeneratedAssetEntry {
  return required(ASSETS.scenes[id], "scene", id);
}
