import { beaconDefaults, beaconIntents, beaconPresets as shared, type BeaconTreatment } from "@stefan.inc/boardgame-engine/svelte";

const red = "var(--signal-espionage)";
const green = "var(--signal-medusa)";
const risk = { intent: "warning", intensity: 0.85 } as const;
export const citySignals = {
  legal: { intent: "highlight" },
  legalAgents: { intent: "highlight", secondary: red },
  legalCubes: { intent: "highlight", secondary: green },
  legalBoth: { intent: "highlight", color: red, secondary: green, dashed: true },
  resolved: { intent: "focus", color: "var(--surface-sticker)", glint: "var(--ink-paper)" },
  card: { intent: "highlight", tone: "info" },
  target: { intent: "highlight", dashed: true },
  "chance-low": { intent: "warning", tone: "muted", intensity: 0.1 },
  "chance-mid": { intent: "warning", tone: "warn", intensity: 0.35 },
  "chance-high": { intent: "warning", color: "var(--signal-espionage-deep)", intensity: 0.7 },
  incident: { ...risk, color: red },
  outbreak: { ...risk, color: green },
  both: { ...risk, color: red, secondary: green },
} as const satisfies Record<string, BeaconTreatment>;

/** What the engine marks in every game, and the situations only this one has. */
export const beaconPresets = {
  ...citySignals,
  ...shared,
  radialAction: { intent: "action", tone: "info", intensity: 0.25 },
  lesson: { intent: "highlight", color: "var(--surface-saffron)" },
  pieceFocus: { intent: "focus" },
  shockwave: { intent: "ping", tone: "danger", intensity: 0.9 },
} as const satisfies Record<string, BeaconTreatment>;
export type BeaconPreset = keyof typeof beaconPresets;
export type CitySignal = keyof typeof citySignals;

export function beaconTreatment(key: BeaconPreset) {
  const style: BeaconTreatment = beaconPresets[key];
  const intent = beaconIntents[style.intent ?? "highlight"];
  return { ...beaconDefaults, ...intent, ...style, intent: style.intent ?? "highlight" };
}

export function riskIntensity(pct: number, primed: boolean) {
  const chance = Math.min(1, Math.max(0, pct / 100));
  return primed ? 0.6 + 0.4 * chance : chance;
}
