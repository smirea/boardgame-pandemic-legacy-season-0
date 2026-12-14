import { pack, type CityId, type PlayerView } from "@repo/game";
import { SYMBOL_BY_ID, type AnySymbolId } from "#lib/symbols/symbols.ts";

export type PublicCities = NonNullable<PlayerView["game"]>["cities"];

export function cityCardContext(id: CityId, issued = false) {
  if (!issued) return cityContext(id);
  return `${cityContext(id)} · Keypad ${pack.cityById[id].keypad}`;
}

export function cityContext(id: CityId) {
  const city = pack.cityById[id];
  return `${SYMBOL_BY_ID[city.affiliation].label} · ${pack.regionNames[city.region]}`;
}

export function surveillanceLabel(state: PublicCities[CityId]) {
  return `${state.effectiveSurveillance} surveillance`;
}

export function agentLabel(state: PublicCities[CityId]) {
  return `${state.agents} ${state.agents === 1 ? "agent" : "agents"}`;
}

export function cubeLabel(state: PublicCities[CityId]) {
  return `${state.diseaseCubes} ${state.diseaseCubes === 1 ? "cube" : "cubes"}`;
}

export const incidentWarning = "A fourth agent triggers an Incident.";

export const outbreakWarning = "A fourth cube triggers an Outbreak.";

export function atCubeLimit(state: PublicCities[CityId]) {
  return state.diseaseCubes === 3;
}

export function atAgentLimit(state: PublicCities[CityId]) {
  return state.agents === 3;
}

export function cityFacts(state: PublicCities[CityId], satellite = false) {
  const facts: { icon: AnySymbolId; text: string }[] = [];
  function count(icon: AnySymbolId, n: number, what: string) {
    facts.push({ icon, text: `${n} ${what}${n === 1 ? "" : "s"}` });
  }
  facts.push({ icon: "agent", text: atAgentLimit(state) ? `${agentLabel(state)} · ${incidentWarning}` : agentLabel(state) });
  facts.push({ icon: "surveillance", text: surveillanceLabel(state) });
  if (satellite) facts.push({ icon: "satellite", text: state.effectiveSurveillance > state.surveillance
    ? "Includes +1 from the active Satellite" : "Satellite active · Already at the limit of 3" });
  if (state.diseaseCubes) facts.push({ icon: "medusa", text: atCubeLimit(state) ? `${cubeLabel(state)} · ${outbreakWarning}` : cubeLabel(state) });
  if (state.incidents) count("incident", state.incidents, "incident");
  if (state.outbreaks) count("outbreak", state.outbreaks, "outbreak");
  if (state.safehouse) facts.push({ icon: "safehouse", text: state.permanentSafehouse ? "Permanent safehouse" : "Safehouse" });
  else if (state.permanentSafehouse) facts.push({ icon: "safehouse", text: "Permanent safehouse removed · Returns next setup" });
  if (state.exposedIntensity !== null) facts.push({ icon: "exposed", text: state.exposedIntensity ? `Exposed · Intensity ${state.exposedIntensity}` : "Exposed" });
  if (state.contaminated) facts.push({ icon: "contaminated", text: "Contaminated" });
  if (state.controlCenter) facts.push({ icon: "control-center", text: "Control Center" });
  if (state.bugged) facts.push({ icon: "bug", text: "Bugged" });
  if (state.pursuit) facts.push({ icon: "pursuit", text: "Pursuit" });
  return facts;
}
