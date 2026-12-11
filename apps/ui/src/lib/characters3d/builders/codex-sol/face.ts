import { Float32BufferAttribute, type Object3D } from "three";
import { batches, clamp, ellipsoid, grid, loft, smooth, tau, tube, type Point } from "./geometry.ts";
import type { Materials, Profile } from "./spec.ts";

type Section = readonly [height: number, width: number, depth: number, center: number];

const maleSections: readonly Section[] = [
  [-0.117, 0.001, 0.004, 0.017],
  [-0.112, 0.026, 0.033, 0.019],
  [-0.102, 0.047, 0.052, 0.016],
  [-0.085, 0.061, 0.063, 0.008],
  [-0.061, 0.069, 0.071, 0.001],
  [-0.036, 0.072, 0.076, -0.002],
  [-0.01, 0.075, 0.079, -0.005],
  [0.014, 0.076, 0.085, -0.006],
  [0.041, 0.076, 0.086, -0.008],
  [0.071, 0.072, 0.08, -0.008],
  [0.097, 0.06, 0.067, -0.011],
  [0.117, 0.043, 0.047, -0.012],
  [0.128, 0.023, 0.024, -0.012],
  [0.132, 0.0006, 0.0006, -0.012],
];

const femaleSections: readonly Section[] = [
  [-0.117, 0.001, 0.003, 0.023],
  [-0.112, 0.022, 0.031, 0.025],
  [-0.101, 0.037, 0.048, 0.016],
  [-0.086, 0.049, 0.059, 0.007],
  [-0.061, 0.061, 0.07, 0.001],
  [-0.036, 0.072, 0.076, 0],
  [-0.01, 0.076, 0.078, -0.003],
  [0.014, 0.075, 0.083, -0.003],
  [0.041, 0.076, 0.087, -0.006],
  [0.071, 0.072, 0.081, -0.008],
  [0.097, 0.059, 0.07, -0.011],
  [0.117, 0.042, 0.05, -0.012],
  [0.128, 0.022, 0.025, -0.012],
  [0.132, 0.0006, 0.0006, -0.012],
];

function sectionAt(sections: readonly Section[], height: number) {
  const next = sections.findIndex((section) => section[0] >= height);
  if (next < 1) return sections[next === 0 ? 0 : sections.length - 1]!;
  const a = sections[next - 1]!;
  const b = sections[next]!;
  const before = sections[Math.max(0, next - 2)]!;
  const after = sections[Math.min(sections.length - 1, next + 1)]!;
  const span = b[0] - a[0];
  const t = (height - a[0]) / span;
  function interpolate(i: 1 | 2 | 3) {
    const outgoing = (b[i] - before[i]) / (b[0] - before[0]) * span;
    const incoming = (after[i] - a[i]) / (after[0] - a[0]) * span;
    return a[i] + t * (outgoing + t * (3 * (b[i] - a[i]) - 2 * outgoing - incoming +
      t * (2 * (a[i] - b[i]) + outgoing + incoming)));
  }
  return [height, interpolate(1), interpolate(2), interpolate(3)] as const;
}

const bell = (distance: number) => Math.exp(-distance * distance);
const feature = (x: number, y: number, cx: number, cy: number, width: number, height: number) =>
  bell((x - cx) / width) * bell((y - cy) / height);

export function headShape(profile: Profile) {
  const female = profile.height < 1.7;
  const sections = female ? femaleSections : maleSections;
  function relief(x: number, y: number) {
    const ax = Math.abs(x);
    const brow = feature(ax, y, 0.031, 0.021, 0.024, 0.012);
    const socket = feature(ax, y, 0.033, 0.001, 0.023, 0.013);
    const cheek = feature(ax, y, female ? 0.048 : 0.051, -0.027, 0.022, 0.018);
    const hollow = feature(ax, y, 0.055, -0.056, 0.018, 0.021);
    const noseBridge = feature(x, y, 0, -0.007, female ? 0.011 : 0.012, 0.035);
    const noseTip = feature(x, y, 0, female ? -0.033 : -0.036, 0.013, 0.013);
    const noseWing = feature(ax, y, 0.012, -0.04, 0.008, 0.007);
    const philtrum = feature(x, y, 0, -0.052, 0.007, 0.01);
    const muzzle = feature(x, y, 0, -0.063, 0.031, 0.019);
    const chin = feature(x, y, 0, -0.092, 0.031, 0.017);
    return (female ? 0.009 : 0.014) * brow - 0.013 * socket + 0.014 * cheek -
      0.007 * hollow + (female ? 0.023 : 0.029) * noseBridge + 0.028 * noseTip +
      0.015 * noseWing - 0.004 * philtrum + 0.009 * muzzle + 0.008 * chin;
  }
  const map = (x: number, y: number, z: number): Point =>
    [x * profile.skullX, y * profile.skullY, z * profile.skullZ];
  const surface = (x: number, y: number, lift = 0): Point => {
    const [, rx, rz, cz] = sectionAt(sections, y);
    const radial = Math.sqrt(1 - clamp(x / rx, -1, 1) ** 2);
    return map(x, y, cz + radial * rz + relief(x, y) * smooth(0.12, 0.72, radial) + lift);
  };
  const around = (theta: number, y: number, lift = 0): Point => {
    const [, rx, rz, cz] = sectionAt(sections, y);
    const x = Math.sin(theta) * rx;
    const direction = Math.cos(theta);
    return map(
      x + Math.sin(theta) * lift, y,
      cz + direction * (rz + lift) + relief(x, y) * smooth(0.12, 0.72, direction),
    );
  };
  return { female, map, surface, around };
}

export function addFace(parent: Object3D, profile: Profile, materials: Materials) {
  const face = batches(parent);
  const { female, map, surface, around } = headShape(profile);
  const sculpt = grid(112, 105, (u, v) => around(tau * u, -0.117 + v * 0.249), { wrap: true });
  const tint: number[] = [];
  const uv = sculpt.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    const theta = uv.getX(i) * tau;
    const y = -0.117 + 0.249 * uv.getY(i);
    const x = Math.abs(Math.sin(theta) * 0.076);
    const front = smooth(0.12, 0.8, Math.cos(theta));
    const blush = front * (0.65 * feature(x, y, 0.054, -0.031, 0.025, 0.022) +
      0.44 * feature(x, y, 0, -0.039, 0.018, 0.011));
    const shadow = front * feature(x, y, 0.033, 0.003, 0.022, 0.013);
    const beard = female ? 0 : front * feature(x, y, 0.026, -0.084, 0.053, 0.027);
    tint.push(1 - shadow * 0.13 - beard * 0.15, 1 - blush * 0.15 - shadow * 0.17 - beard * 0.11,
      1 - blush * 0.12 - shadow * 0.12 - beard * 0.07);
  }
  sculpt.setAttribute("color", new Float32BufferAttribute(tint, 3));
  face.add(materials.complexion, sculpt);
  const eyeHalfWidth = female ? 0.018 : 0.017;
  const eyeY = female ? 0.002 : 0;
  for (const side of [-1, 1]) {
    const eyeX = 0.033 * side;
    const contour = (u: number) => Math.sin(Math.PI * u) ** 0.85;
    const eyeLine = (u: number, v: number, lift = 0): Point => {
      const x = eyeX + (u * 2 - 1) * eyeHalfWidth;
      const cant = (u * 2 - 1) * side * (female ? 0.0036 : 0.002);
      const y = eyeY + cant + contour(u) * (-0.0048 + v * (female ? 0.0125 : 0.0118));
      return surface(x, y, 0.001 + 0.0095 * contour(u) + lift);
    };
    face.add(materials.sclera, grid(26, 8, (u, v) => eyeLine(u, v)));
    const iris = eyeLine(0.5, 0.55, 0.00065);
    face.add(materials.iris, ellipsoid(iris, [0.0058, 0.0065, 0.0021], 24, 12));
    face.add(materials.pupil, ellipsoid(
      [iris[0], iris[1], iris[2] + 0.0014], [0.0028, 0.0031, 0.0011], 16, 10,
    ));
    for (const lid of [0, 1]) {
      face.add(materials.skin, grid(26, 6, (u, v) => {
        const edge = eyeLine(u, lid);
        const x = eyeX + (u * 2 - 1) * eyeHalfWidth;
        const spread = contour(u) * (lid ? 0.013 : -0.01);
        const y = edge[1] / profile.skullY + spread * v;
        const far = surface(x, y, 0.0005);
        return [far[0], far[1], edge[2] * (1 - v) + far[2] * v + 0.0012 * Math.sin(Math.PI * v) * contour(u)];
      }, { flip: lid === 0 }));
      const line = [0, 0.18, 0.38, 0.62, 0.82, 1].map((u) => eyeLine(u, lid, 0.00065));
      face.add(lid ? materials.crease : materials.flush,
        tube(line, (t) => (lid ? 0.0011 : 0.00085) * (0.21 + 0.79 * contour(t)), 18, 6));
    }
    face.add(materials.hair, grid(32, 5, (u, v) => {
      const x = side * (0.014 + u * 0.04);
      const baseline = (female ? 0.023 : 0.019) + Math.sin(u * Math.PI * 1.12) * (female ? 0.008 : 0.003) - 0.003 * u;
      const width = (female ? 0.004 : 0.0065) * Math.sin(Math.PI * u) ** 0.58 * (1.1 - u * 0.5);
      return surface(x, baseline + width * v, 0.0008 + Math.sin(Math.PI * v) * width * 0.22);
    }, { flip: side < 0 }));

    const nostril = surface(side * 0.0105, -0.0445, 0.0008);
    face.add(materials.crease, ellipsoid(nostril, [0.0045, 0.00185, 0.0017], 16, 9, side * 0.35));

    const earX = side * (female ? 0.073 : 0.075);
    const earY = -0.027;
    face.add(materials.skin, ellipsoid(map(earX, earY, -0.009), [0.013, 0.025, 0.013], 24, 16, -side * 0.16));
    face.add(materials.flush, ellipsoid(
      map(earX + side * 0.004, earY + 0.002, 0.0005), [0.0076, 0.016, 0.0054], 20, 12, -side * 0.18,
    ));
    face.add(materials.skin, tube([
      map(earX - side * 0.002, earY + 0.019, 0.002),
      map(earX + side * 0.007, earY + 0.016, 0.004),
      map(earX + side * 0.011, earY + 0.005, 0.004),
      map(earX + side * 0.008, earY - 0.01, 0.004),
      map(earX + side * 0.001, earY - 0.019, 0.002),
    ], (t) => 0.0021 + 0.0012 * Math.sin(t * Math.PI), 20, 7));
    face.add(materials.skin, ellipsoid(
      map(earX - side * 0.001, earY - 0.005, 0.007), [0.0045, 0.006, 0.004], 16, 9,
    ));
  }

  const lipWidth = female ? 0.0255 : 0.027;
  const lipLine = (u: number) => -0.069 + (u * 2 - 1) ** 2 * (female ? 0.003 : 0.001) + 0.0016 * Math.cos(u * tau);
  const lipFullness = (u: number) => Math.sin(u * Math.PI) ** 0.85;
  for (const upper of [false, true]) {
    face.add(upper ? materials.upperLip : materials.lowerLip, grid(42, 8, (u, v) => {
      const x = (u * 2 - 1) * lipWidth;
      const bow = 0.72 + 0.34 * bell((Math.abs(x) - 0.0075) / 0.004);
      const span = (upper ? 0.0065 * bow : -0.0078) * lipFullness(u);
      return surface(x, lipLine(u) + v * span,
        lipFullness(u) * (0.0006 + Math.cos(v * Math.PI / 2) * 0.003 + Math.sin(Math.PI * v) * 0.002));
    }, { flip: !upper }));
  }
  face.add(materials.crease, tube(
    Array.from({ length: 11 }, (_, i) => surface((i / 5 - 1) * lipWidth, lipLine(i / 10), 0.004 * lipFullness(i / 10))),
    (u) => 0.0008 * lipFullness(u) + 0.0002, 24, 6,
  ));
  face.finish();
}

export function neckGeometry(profile: Profile) {
  const length = profile.height > 1.7 ? 0.155 : 0.134;
  return loft([
    [profile.head - length - 0.082, 0, -0.019, 0.068, 0.06],
    [profile.head - length - 0.043, 0, -0.01, 0.058, 0.048],
    [profile.head - length - 0.015, 0, -0.011, 0.046, 0.043],
    [profile.head - length + 0.015, 0, -0.013, 0.043, 0.043],
    [profile.head - length + 0.039, 0, -0.014, 0.045, 0.042],
    [profile.head - length + 0.053, 0, -0.014, 0.054, 0.045],
  ], 40);
}
