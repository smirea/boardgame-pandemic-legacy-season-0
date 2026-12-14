import { EndType, FillRule, JoinType, inflatePathsD, isPositiveD, unionD, type PathD } from "clipper2-ts";

export const beaconTones = ["attention", "accent", "info", "warn", "danger", "muted"] as const;
export type BeaconTone = typeof beaconTones[number];
export const beaconMotions = ["sweep", "pulse", "draw", "still"] as const;
export type BeaconMotion = typeof beaconMotions[number];
export const beaconIntents = {
  highlight: { tone: "attention", motion: "sweep", duration: 1800, turns: 2 },
  focus: { tone: "info", motion: "draw", duration: 220, turns: 1 },
  action: { tone: "attention", motion: "sweep", duration: 1350, turns: 5 },
  warning: { tone: "danger", motion: "still", duration: 1400, turns: 0 },
  ping: { tone: "accent", motion: "pulse", duration: 720, turns: 3 },
} as const;
export type BeaconIntent = keyof typeof beaconIntents;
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

// Join only nearest neighbours so a concave cluster keeps its empty corners.
export function beaconPerimeter(paths: PathD[], gap: number) {
  if (!paths.length) return "";
  const shapes = inflatePathsD(unionD(paths, FillRule.NonZero), gap, JoinType.Round, EndType.Polygon);
  const remaining = shapes.filter(isPositiveD).map(path => ({ path, distance: Infinity, bridge: [] as PathD }));
  let next = remaining.pop();
  while (next && remaining.length) {
    for (const candidate of remaining) {
      for (const a of next.path) for (const b of candidate.path) {
        const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
        if (d < candidate.distance) {
          candidate.distance = d;
          candidate.bridge = [a, b];
        }
      }
    }
    next = remaining.reduce((best, item) => item.distance < best.distance ? item : best);
    remaining.splice(remaining.indexOf(next), 1);
    shapes.push(...inflatePathsD([next.bridge], Math.max(3, gap), JoinType.Round, EndType.Round));
  }
  return unionD(shapes, FillRule.NonZero).filter(isPositiveD).map(path =>
    "M" + path.map(p => p.x + " " + p.y).join("L") + "Z",
  ).join("");
}

export function traceElements(targets: readonly BeaconTarget[], origin: DOMRect, gap: number) {
  const paths = targets.map(target => footprint(target, origin)).filter(path => path.length);
  return beaconPerimeter(paths, gap);
}
