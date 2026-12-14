import { EndType, JoinType, inflatePathsD, isPositiveD, type PathD } from "clipper2-ts";

export const beaconTones = ["attention", "accent", "info", "warn", "danger", "muted"] as const;
export type BeaconTone = typeof beaconTones[number];
export const beaconMotions = ["sweep", "pulse", "draw", "still"] as const;
export type BeaconMotion = typeof beaconMotions[number];
export const beaconDefaults = { gap: 4, width: 3, glow: 4, intensity: 0.5, radius: 5 };
export const beaconIntents = {
  highlight: { tone: "attention", motion: "sweep", duration: 1800 },
  focus: { tone: "info", motion: "sweep", duration: 1550 },
  action: { tone: "attention", motion: "sweep", duration: 1350 },
  warning: { tone: "danger", motion: "sweep", duration: 1400 },
  ping: { tone: "accent", motion: "pulse", duration: 900 },
} as const;
export type BeaconIntent = keyof typeof beaconIntents;
type Treatment = {
  intent: BeaconIntent;
  tone?: BeaconTone;
  color?: string;
  secondary?: string;
  dashed?: boolean;
  intensity?: number;
  glow?: number;
  motion?: BeaconMotion;
};
const red = "var(--signal-espionage)";
const green = "var(--signal-medusa)";
const limit = { intent: "warning", intensity: 0.35 } as const;
const risk = { intent: "warning", intensity: 0.85 } as const;
export const citySignals = {
  legal: { intent: "highlight" },
  legalAgents: { intent: "highlight", secondary: red },
  legalCubes: { intent: "highlight", secondary: green },
  legalBoth: { intent: "highlight", color: red, secondary: green, dashed: true },
  resolved: { intent: "focus", color: "var(--surface-sticker)" },
  card: { intent: "highlight", tone: "info" },
  target: { intent: "highlight", dashed: true },
  "chance-low": { intent: "warning", tone: "muted", intensity: 0.1 },
  "chance-mid": { intent: "warning", tone: "warn", intensity: 0.35 },
  "chance-high": { intent: "warning", color: "var(--signal-espionage-deep)", intensity: 0.7 },
  agents: { ...limit, color: red },
  cubes: { ...limit, color: green },
  primed: { ...limit, color: red, secondary: green },
  incident: { ...risk, color: red },
  outbreak: { ...risk, color: green },
  both: { ...risk, color: red, secondary: green },
} as const satisfies Record<string, Treatment>;

export const beaconPresets = {
  ...citySignals,
  selected: { intent: "highlight", tone: "accent", intensity: 0.65 },
  rehearsal: { intent: "focus", tone: "attention", intensity: 0.35 },
  nextAction: { intent: "action" },
  availableAction: { intent: "action", tone: "accent" },
  urgentAction: { intent: "action", tone: "danger", intensity: 0.85 },
  radialAction: { intent: "action", tone: "info", intensity: 0.25 },
  lesson: { intent: "highlight", color: "var(--surface-saffron)" },
  satellite: { intent: "focus", intensity: 0.25 },
  activeStand: { intent: "highlight", intensity: 0.35 },
  pieceFocus: { intent: "focus" },
  threatRate: { intent: "highlight", intensity: 0.25 },
  tablePing: { intent: "ping" },
  interfacePing: { intent: "ping" },
  shockwave: { intent: "ping", tone: "danger", intensity: 0.9 },
  lowSupply: { intent: "warning", motion: "pulse", intensity: 0.7 },
  incidentAlarm: { intent: "warning", motion: "pulse", intensity: 1 },
} as const satisfies Record<string, Treatment>;
export type BeaconPreset = keyof typeof beaconPresets;
export type CitySignal = keyof typeof citySignals;

export function beaconTreatment(key: BeaconPreset) {
  const style: Treatment = beaconPresets[key];
  return { ...beaconDefaults, ...beaconIntents[style.intent], ...style };
}

export function riskIntensity(pct: number, primed: boolean) {
  const chance = Math.min(1, Math.max(0, pct / 100));
  return primed ? 0.6 + 0.4 * chance : chance;
}

export type BeaconPath = { d: string; viewBox: string };
export type BeaconShape = "circle" | "ellipse" | "box" | BeaconPath;
export type BeaconTarget = Element | { element: Element; shape: BeaconShape };

export function beaconPath(d: string, viewBox = "0 0 100 100"): BeaconPath {
  const box = viewBox.trim().split(/[ ,]+/).map(Number);
  if (box.length !== 4 || !box.every(Number.isFinite) || box[2]! <= 0 || box[3]! <= 0 || !/^\s*m.*z\s*$/is.test(d)) {
    throw new Error("A beacon needs a closed SVG path and a positive viewBox");
  }
  if (typeof CSS !== "undefined" && !CSS.supports("clip-path", "path(" + JSON.stringify(d.replace(/\s+/g, " ")) + ")")) {
    throw new Error("Invalid SVG path");
  }
  return { d, viewBox: box.join(" ") };
}

export function beaconPolygon(points: readonly (readonly [number, number])[], viewBox?: string) {
  if (points.length < 3 || !points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) {
    throw new Error("A beacon polygon needs at least three finite points");
  }
  return beaconPath("M" + points.map(([x, y]) => x + " " + y).join("L") + "Z", viewBox);
}

export function beaconOutline(shape: BeaconShape, w: number, h: number, radius: number): BeaconPath {
  if (typeof shape === "object") return shape;
  const viewBox = `0 0 ${w} ${h}`;
  const r = Math.min(w / 2, h / 2);
  if (shape !== "box") {
    const x = shape === "circle" ? r : w / 2;
    const y = shape === "circle" ? r : h / 2;
    return { viewBox, d: `M${w/2-x} ${h/2}a${x} ${y} 0 1 1 ${2*x} 0a${x} ${y} 0 1 1 ${-2*x} 0Z` };
  }
  const c = Math.min(radius, r);
  return { viewBox, d: `M${c} 0H${w-c}Q${w} 0 ${w} ${c}V${h-c}Q${w} ${h} ${w-c} ${h}H${c}Q0 ${h} 0 ${h-c}V${c}Q0 0 ${c} 0Z` };
}

export function targetElement(target: BeaconTarget) {
  return "element" in target ? target.element : target;
}

function footprint(target: BeaconTarget, origin: DOMRect): PathD {
  const element = targetElement(target);
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return [];
  if (target instanceof SVGGeometryElement) {
    const matrix = target.getScreenCTM();
    if (!matrix) return [];
    return sample(target, p => {
      const screen = p.matrixTransform(matrix);
      return { x: screen.x - origin.left, y: screen.y - origin.top };
    });
  }
  const radius = getComputedStyle(element).borderTopLeftRadius;
  const corner = radius.endsWith("%") ? parseFloat(radius) / 100 * Math.min(rect.width, rect.height) : parseFloat(radius);
  const shape = beaconOutline("element" in target ? target.shape : "box", rect.width, rect.height, corner || 0);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", shape.d);
  const [left, top, width, height] = shape.viewBox.split(/[ ,]+/).map(Number) as [number, number, number, number];
  return sample(path, p => ({
    x: rect.left - origin.left + (p.x - left) * rect.width / width,
    y: rect.top - origin.top + (p.y - top) * rect.height / height,
  }));
}

function sample(path: SVGGeometryElement, map: (point: DOMPoint) => PathD[number]): PathD {
  const length = path.getTotalLength();
  const count = Math.max(48, Math.min(256, Math.ceil(length / 2)));
  const points = Array.from({ length: count }, (_, i) => map(path.getPointAtLength(length * i / count)));
  return isPositiveD(points) ? points : points.reverse();
}

// A taut outline around the group avoids inner seams and narrow bridges between distant targets.
function hull(points: PathD) {
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  function half(ordered: PathD) {
    const chain: PathD = [];
    for (const point of ordered) {
      while (chain.length >= 2) {
        const a = chain.at(-2)!;
        const b = chain.at(-1)!;
        if ((b.x - a.x) * (point.y - a.y) > (b.y - a.y) * (point.x - a.x)) break;
        chain.pop();
      }
      chain.push(point);
    }
    chain.pop();
    return chain;
  }
  return [...half(points), ...half(points.reverse())];
}

export function beaconPerimeter(paths: PathD[], gap: number) {
  if (!paths.length) return "";
  const outline = paths.length === 1 ? paths[0]! : hull(paths.flat());
  const outer = inflatePathsD([outline], gap, JoinType.Round, EndType.Polygon).find(isPositiveD);
  return outer ? "M" + outer.map(p => p.x + " " + p.y).join("L") + "Z" : "";
}

export function traceElements(targets: readonly BeaconTarget[], origin: DOMRect, gap: number) {
  const paths = targets.map(target => footprint(target, origin)).filter(path => path.length);
  return beaconPerimeter(paths, gap);
}
