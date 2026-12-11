import { Matrix4, Vector3 } from "three";
import {
  Surf,
  cuboid,
  ellipticalBand,
  ellipsoid,
  loft,
  mergeSurfs,
  ribbon,
  shiftMinY,
  transformed,
  tube,
  type RibbonPath,
  type Ring,
  type TubeSample,
} from "./geom.ts";
import type { FigureMetrics, V3 } from "./metrics.ts";

const vec = (p: V3) => new Vector3(p.x, p.y, p.z);

export function coatSurface(m: FigureMetrics): Surf {
  const chest = m.joints.chest;
  const neck = m.joints.neck;
  const rings: Ring[] = m.female
    ? [
        { y: 0.76, rx: 0.178, rz: 0.112, z: 0.016 },
        { y: 0.84, rx: 0.16, rz: 0.104, z: 0.014 },
        { y: m.joints.hips.y + 0.02, rx: 0.132, rz: 0.09, z: 0.012 },
        { y: 1.06, rx: 0.142, rz: 0.1, z: 0.02 },
        { y: chest.y, rx: 0.156, rz: 0.118, z: 0.03 },
        { y: m.joints.shoulderL.y - 0.01, rx: 0.19, rz: 0.11, z: 0.014 },
        { y: neck.y + 0.01, rx: 0.064, rz: 0.058, z: 0.006 },
      ]
    : [
        { y: 0.42, rx: 0.21, rz: 0.128, z: 0.012 },
        { y: 0.56, rx: 0.2, rz: 0.122, z: 0.012 },
        { y: 0.74, rx: 0.192, rz: 0.118, z: 0.014 },
        { y: m.joints.hips.y, rx: 0.186, rz: 0.116, z: 0.012 },
        { y: 1.08, rx: 0.17, rz: 0.108, z: 0.012 },
        { y: chest.y - 0.06, rx: 0.188, rz: 0.12, z: 0.018 },
        { y: chest.y, rx: 0.204, rz: 0.132, z: 0.022 },
        { y: m.joints.shoulderL.y, rx: 0.236, rz: 0.136, z: 0.016 },
        { y: neck.y + 0.015, rx: 0.078, rz: 0.07, z: 0.008 },
      ];
  return loft(rings, 40);
}

export function collarSurface(m: FigureMetrics): Surf {
  const y = m.joints.neck.y + 0.012;
  const rx = m.female ? 0.078 : 0.092;
  const rz = m.female ? 0.07 : 0.082;
  return loft(
    [
      { y, x: 0, z: 0.004, rx, rz },
      {
        y: y + (m.female ? 0.028 : 0.034),
        x: 0,
        z: 0.002,
        rx: rx + 0.006,
        rz: rz + 0.004,
        yBias: (phi) => Math.max(0, -Math.sin(phi)) * 0.018,
      },
    ],
    32,
  );
}

export function sleeveSurface(m: FigureMetrics, side: 1 | -1): Surf {
  const shoulder = side > 0 ? m.joints.shoulderL : m.joints.shoulderR;
  const elbow = side > 0 ? m.joints.elbowL : m.joints.elbowR;
  const wrist = side > 0 ? m.joints.wristL : m.joints.wristR;
  const samples: TubeSample[] = [
    { p: vec(shoulder), rx: m.female ? 0.072 : 0.082, rz: m.female ? 0.06 : 0.068 },
    {
      p: vec(shoulder).lerp(vec(elbow), 0.18),
      rx: m.female ? 0.05 : 0.056,
      rz: m.female ? 0.044 : 0.05,
    },
    { p: vec(elbow), rx: m.female ? 0.042 : 0.048, rz: m.female ? 0.038 : 0.044 },
    { p: vec(wrist).lerp(vec(elbow), 0.18), rx: m.female ? 0.034 : 0.038, rz: m.female ? 0.032 : 0.036 },
    { p: vec(wrist), rx: m.female ? 0.04 : 0.046, rz: m.female ? 0.036 : 0.04 },
  ];
  return tube(samples, 16, false);
}

export function legSurface(m: FigureMetrics, side: 1 | -1, kind: "trouser" | "stocking"): Surf {
  const hip = side > 0 ? m.joints.hipL : m.joints.hipR;
  const knee = side > 0 ? m.joints.kneeL : m.joints.kneeR;
  const ankle = side > 0 ? m.joints.ankleL : m.joints.ankleR;
  const top = hip.y + (kind === "trouser" ? 0.06 : -0.02);
  const radii =
    kind === "trouser"
      ? [
          { rx: 0.092, rz: 0.08 },
          { rx: 0.078, rz: 0.07 },
          { rx: 0.062, rz: 0.058 },
          { rx: 0.052, rz: 0.048 },
        ]
      : [
          { rx: m.female ? 0.058 : 0.064, rz: m.female ? 0.058 : 0.062 },
          { rx: 0.05, rz: 0.05 },
          { rx: 0.04, rz: 0.042 },
          { rx: 0.032, rz: 0.034 },
        ];
  const ys = [top, (top + knee.y) / 2, knee.y, ankle.y + 0.02];
  const samples: TubeSample[] = ys.map((y, i) => {
    const t = i / (ys.length - 1);
    return {
      p: new Vector3(
        hip.x + (ankle.x - hip.x) * t,
        y,
        hip.z + (ankle.z - hip.z) * t,
      ),
      rx: radii[i]!.rx,
      rz: radii[i]!.rz,
    };
  });
  return tube(samples, 14, false);
}

export function skirtSurface(m: FigureMetrics): Surf {
  return loft(
    [
      { y: 0.46, rx: 0.15, rz: 0.11, z: 0.012 },
      { y: 0.68, rx: 0.142, rz: 0.104, z: 0.012 },
      { y: m.joints.hips.y + 0.02, rx: 0.118, rz: 0.088, z: 0.01 },
      { y: m.joints.chest.y - 0.18, rx: 0.108, rz: 0.082, z: 0.01 },
    ],
    32,
  );
}

export function neckSurface(m: FigureMetrics): Surf {
  const head = m.joints.head;
  const neck = m.joints.neck;
  const r = m.female ? 0.046 : 0.054;
  return loft(
    [
      { y: head.y - 0.01, rx: r * 0.86, rz: r * 0.82, z: -0.006 },
      { y: (head.y + neck.y) / 2, rx: r, rz: r * 0.94, z: 0 },
      { y: neck.y - 0.01, rx: r * 1.12, rz: r, z: 0.004 },
    ],
    24,
  );
}

function finger(
  base: Vector3,
  direction: Vector3,
  lengths: readonly number[],
  radii: readonly number[],
  curl: Vector3,
): Surf {
  const samples: TubeSample[] = [{ p: base.clone(), rx: radii[0]!, rz: radii[0]! * 0.86 }];
  const dir = direction.clone().normalize();
  const point = base.clone();
  for (let i = 0; i < lengths.length; i++) {
    dir.applyAxisAngle(curl, 0.22 + i * 0.12).normalize();
    point.addScaledVector(dir, lengths[i]!);
    const radius = radii[Math.min(radii.length - 1, i + 1)]!;
    samples.push({ p: point.clone(), rx: radius, rz: radius * 0.82 });
  }
  return tube(samples, 7, true);
}

export function handSurface(m: FigureMetrics, side: 1 | -1): Surf {
  const wrist = vec(side > 0 ? m.joints.wristL : m.joints.wristR);
  const scale = m.female ? 0.9 : 1;
  const palmLen = 0.082 * scale;
  const palmW = 0.074 * scale;
  const palmT = 0.022 * scale;
  const down = new Vector3(0, -1, 0.08).normalize();
  const palmEnd = wrist.clone().addScaledVector(down, palmLen);
  const inward = new Vector3(-side, 0, 0);
  const samples: TubeSample[] = [
    { p: wrist, rx: 0.02 * scale, rz: 0.016 * scale },
    { p: wrist.clone().lerp(palmEnd, 0.45), rx: palmW * 0.48, rz: palmT * 0.55 },
    { p: palmEnd, rx: palmW * 0.46, rz: palmT * 0.42 },
  ];
  const palm = tube(samples, 12, false);
  const parts: Surf[] = [palm];
  const across = new Vector3(side, 0, 0);
  const fingerSpec = [
    { u: -0.34, len: [0.026, 0.018, 0.014], rad: 0.008 },
    { u: -0.12, len: [0.028, 0.02, 0.015], rad: 0.0084 },
    { u: 0.1, len: [0.026, 0.018, 0.014], rad: 0.0078 },
    { u: 0.3, len: [0.02, 0.014, 0.012], rad: 0.0066 },
  ];
  for (const spec of fingerSpec) {
    const base = palmEnd.clone().addScaledVector(across, spec.u * palmW).addScaledVector(inward, 0.002);
    parts.push(
      finger(
        base,
        down,
        spec.len.map((n) => n * scale),
        [spec.rad * scale, spec.rad * 0.86 * scale, spec.rad * 0.7 * scale],
        new Vector3(0, 0, side),
      ),
    );
  }
  const thumbBase = wrist
    .clone()
    .addScaledVector(down, palmLen * 0.28)
    .addScaledVector(across, side * palmW * 0.42)
    .addScaledVector(new Vector3(0, 0, 1), 0.008 * scale);
  const thumbDir = new Vector3(side * 0.35, -0.55, 0.55).normalize();
  parts.push(
    finger(
      thumbBase,
      thumbDir,
      [0.028 * scale, 0.02 * scale],
      [0.011 * scale, 0.009 * scale, 0.0075 * scale],
      new Vector3(-side, 0.2, 0).normalize(),
    ),
  );
  return mergeSurfs(parts);
}

export function nailSurfaces(m: FigureMetrics, side: 1 | -1): Surf {
  const wrist = vec(side > 0 ? m.joints.wristL : m.joints.wristR);
  const scale = m.female ? 0.9 : 1;
  const palmLen = 0.082 * scale;
  const down = new Vector3(0, -1, 0.08).normalize();
  const palmEnd = wrist.clone().addScaledVector(down, palmLen);
  const across = new Vector3(side, 0, 0);
  const parts: Surf[] = [];
  const curls = [0.22 + 0.12 + 0.12, 0.22 + 0.12 + 0.18, 0.22 + 0.12 + 0.16, 0.22 + 0.12 + 0.14];
  const specs = [
    { u: -0.34, len: 0.058 },
    { u: -0.12, len: 0.063 },
    { u: 0.1, len: 0.058 },
    { u: 0.3, len: 0.046 },
  ];
  specs.forEach((spec, index) => {
    const dir = down.clone().applyAxisAngle(new Vector3(0, 0, side), curls[index]!).normalize();
    const tip = palmEnd
      .clone()
      .addScaledVector(across, spec.u * 0.074 * scale)
      .addScaledVector(dir, spec.len * scale);
    const nail = cuboid(0, 0, 0, 0.01 * scale, 0.004 * scale, 0.012 * scale);
    const matrix = new Matrix4().makeTranslation(tip.x, tip.y, tip.z + 0.006 * scale);
    parts.push(transformed(nail, matrix));
  });
  return mergeSurfs(parts);
}

export function shoeSurface(m: FigureMetrics, side: 1 | -1): { upper: Surf; sole: Surf } {
  const ankle = side > 0 ? m.joints.ankleL : m.joints.ankleR;
  const female = m.female;
  const samples: TubeSample[] = female
    ? [
        { p: new Vector3(ankle.x, 0.055, -0.02), rx: 0.028, rz: 0.02 },
        { p: new Vector3(ankle.x, 0.07, 0.02), rx: 0.034, rz: 0.028 },
        { p: new Vector3(ankle.x, 0.055, 0.07), rx: 0.032, rz: 0.026 },
        { p: new Vector3(ankle.x, 0.032, 0.12), rx: 0.026, rz: 0.018 },
        { p: new Vector3(ankle.x, 0.02, 0.165), rx: 0.012, rz: 0.01 },
      ]
    : [
        { p: new Vector3(ankle.x, 0.028, -0.045), rx: 0.032, rz: 0.022 },
        { p: new Vector3(ankle.x, 0.048, 0.0), rx: 0.038, rz: 0.034 },
        { p: new Vector3(ankle.x, 0.05, 0.06), rx: 0.04, rz: 0.036 },
        { p: new Vector3(ankle.x, 0.042, 0.12), rx: 0.036, rz: 0.028 },
        { p: new Vector3(ankle.x, 0.028, 0.175), rx: 0.026, rz: 0.016 },
      ];
  const upper = tube(samples, 14, true);
  const sole = female
    ? mergeSurfs([
        cuboid(ankle.x, 0.012, 0.06, 0.05, 0.008, 0.16),
        cuboid(ankle.x, 0.024, -0.03, 0.028, 0.048, 0.03),
      ])
    : cuboid(ankle.x, 0.008, 0.06, 0.062, 0.012, 0.22);
  shiftMinY(sole, 0);
  // Keep the upper sitting on the sole rather than through the plinth.
  let minUpper = Infinity;
  for (let i = 0; i < upper.vertexCount; i++) minUpper = Math.min(minUpper, upper.positions[i * 3 + 1]!);
  if (minUpper < 0.008) upper.translate(0, 0.008 - minUpper, 0);
  return { upper, sole };
}

export function beltSurface(m: FigureMetrics): { strap: Surf; buckle: Surf } {
  const y = m.female ? m.joints.hips.y + 0.12 : 1.08;
  const rx = m.female ? 0.15 : 0.2;
  const rz = m.female ? 0.108 : 0.132;
  const strap = ellipticalBand(rx, rz, m.female ? 0.008 : 0.009, y, 36, 8);
  const buckle = cuboid(0, y, rz + 0.012, 0.036, 0.026, 0.008);
  return { strap, buckle };
}

export function lapelSurface(m: FigureMetrics, side: 1 | -1): Surf {
  const top = m.joints.neck.y - 0.005;
  const mid = m.joints.chest.y + 0.04;
  const bot = m.joints.chest.y - (m.female ? 0.08 : 0.12);
  const z = m.female ? 0.168 : 0.176;
  const path: RibbonPath[] = [
    { p: new Vector3(side * 0.012, top, z + 0.006), halfWidth: 0.012, halfThick: 0.004 },
    { p: new Vector3(side * (m.female ? 0.07 : 0.085), mid + 0.04, z + 0.01), halfWidth: 0.02, halfThick: 0.0045 },
    { p: new Vector3(side * (m.female ? 0.045 : 0.05), mid, z + 0.012), halfWidth: 0.018, halfThick: 0.004 },
    { p: new Vector3(side * 0.016, bot, z), halfWidth: 0.01, halfThick: 0.0035 },
  ];
  return ribbon(path, new Vector3(0, 0, 1));
}

export function shirtPanel(m: FigureMetrics): Surf {
  const top = m.joints.neck.y - 0.02;
  const bot = m.female ? m.joints.chest.y - 0.06 : m.joints.chest.y - 0.16;
  const z = m.female ? 0.162 : 0.172;
  const half = m.female ? 0.04 : 0.045;
  return cuboid(0, (top + bot) / 2, z, half * 2, top - bot, 0.006);
}

export function tieSurface(m: FigureMetrics): Surf {
  const top = m.joints.neck.y - 0.03;
  const knot = m.joints.chest.y + 0.08;
  const tip = m.joints.chest.y - 0.16;
  const z = 0.182;
  const path: RibbonPath[] = [
    { p: new Vector3(0, top, z), halfWidth: 0.012, halfThick: 0.003 },
    { p: new Vector3(0, knot, z + 0.004), halfWidth: 0.016, halfThick: 0.004 },
    { p: new Vector3(0, (knot + tip) / 2, z + 0.002), halfWidth: 0.02, halfThick: 0.003 },
    { p: new Vector3(0, tip, z), halfWidth: 0.008, halfThick: 0.0025 },
  ];
  return ribbon(path, new Vector3(1, 0, 0));
}

export function buttonSurfaces(m: FigureMetrics): Surf {
  const z = m.female ? 0.176 : 0.186;
  const ys = m.female
    ? [m.joints.chest.y + 0.02, m.joints.chest.y - 0.08]
    : [m.joints.chest.y + 0.02, m.joints.chest.y - 0.08, 1.12, 0.98];
  return mergeSurfs(ys.map((y) => cuboid(0, y, z, 0.012, 0.012, 0.005)));
}

export function pocketFlaps(m: FigureMetrics): Surf {
  const y = m.female ? m.joints.hips.y + 0.04 : 1.02;
  const z = m.female ? 0.14 : 0.155;
  const x = m.female ? 0.09 : 0.11;
  return mergeSurfs([
    cuboid(x, y, z, 0.07, 0.028, 0.008),
    cuboid(-x, y, z, 0.07, 0.028, 0.008),
  ]);
}

export function earSurface(m: FigureMetrics, side: 1 | -1): Surf {
  const head = m.headCenter;
  const rx = m.headRadius.x;
  const origin = new Vector3(head.x + side * (rx + 0.004), head.y - 0.008, head.z - 0.008);
  const helix = ellipticalBand(0.026, 0.032, 0.0065, 0, 18, 8);
  // The band is built around Y at the origin. Turn it so the ear faces outward (±X) and opens forward.
  const matrix = new Matrix4()
    .makeTranslation(origin.x, origin.y, origin.z)
    .multiply(new Matrix4().makeRotationZ(side > 0 ? Math.PI / 2 : -Math.PI / 2))
    .multiply(new Matrix4().makeRotationY(side > 0 ? 0.4 : -0.4));
  const bowl = transformed(helix, matrix);
  const lobe = transformed(
    ellipsoid(0.009, 0.012, 0.007, 10, 12),
    new Matrix4().makeTranslation(origin.x, origin.y - 0.03, origin.z + 0.004),
  );
  const concha = transformed(
    ellipsoid(0.008, 0.016, 0.012, 10, 12),
    new Matrix4().makeTranslation(origin.x - side * 0.004, origin.y, origin.z + 0.002),
  );
  return mergeSurfs([bowl, lobe, concha]);
}
