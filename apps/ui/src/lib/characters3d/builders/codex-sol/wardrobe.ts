import type { Object3D } from "three";
import { headShape } from "./face.ts";
import { batches, ellipsoid, grid, loft, smooth, tau, tube, type Point } from "./geometry.ts";
import type { Materials, Profile } from "./spec.ts";

export function hairstyle(parent: Object3D, profile: Profile, m: Materials, second: boolean) {
  const batch = batches(parent);
  const { around, female, map } = headShape(profile);
  const bob = female && !second;
  const pompadour = !female && second;

  function hairline(theta: number) {
    const front = smooth(0.15, 0.89, Math.cos(theta));
    const temple = Math.exp(-(((Math.abs(Math.sin(theta)) - 0.82) / 0.13) ** 2)) * front;
    const sweep = Math.sin(theta) * (second ? -0.012 : 0.014) * front;
    const nape = bob ? -0.091 : female ? -0.057 : -0.071;
    return nape + (0.129 - (bob ? 0.006 : 0)) * front + 0.026 * temple + sweep
      + (female ? 0.02 : 0.036) * smooth(-0.75, -0.16, Math.cos(theta));
  }

  function cap(u: number, v: number, lift = 0): Point {
    const theta = tau * u;
    const angle = theta + Math.sin(Math.PI * v) * (second ? 0.46 : -0.64);
    const base = hairline(theta);
    const level = base + (0.132 - base) * v;
    const crown = Math.sin(Math.PI * v) ** 0.8;
    const front = smooth(-0.28, 0.96, Math.cos(theta));
    const side = 1 - front;
    const volume = (0.004 + (bob ? 0.023 : 0.008) * side +
      (female ? 0.012 : 0.009) * front) * (0.32 + 0.68 * crown);
    const comb = Math.sin(25 * theta + Math.sin(v * 2.6) * 2.8) * 0.00115 * crown;
    const [x, y, z] = around(angle, level, (volume + comb + lift) * (1 - smooth(0.89, 1, v)));
    const quiff = (pompadour ? 0.063 : female ? (bob ? 0.028 : 0.034) : 0.02)
      * smooth(0.2, 0.95, Math.cos(theta)) * Math.sin(Math.PI * v * 0.94) ** 2;
    const dome = ((pompadour ? 0.037 : female ? 0.025 : 0.014) - quiff * 0.22) * v;
    const curledUnder = bob ? 0.008 * side * (1 - smooth(0, 0.15, v)) : 0;
    return [x + Math.sin(angle) * (lift - curledUnder), y + quiff + dome, z + Math.cos(angle) * (lift - curledUnder)];
  }

  batch.add(m.hair, grid(120, 36, (u, v) => cap(u, v), { wrap: true }));
  for (let n = 0; n < 34; n++) {
    const start = n / 34;
    const points = Array.from({ length: 9 }, (_, i) =>
      cap(start, 0.09 + i * (0.77 + 0.06 * Math.sin(n * 2.3)) / 8, 0.00045));
    batch.add(n % 4 === 0 ? m.hairSheen : m.hair, tube(points,
      (t) => 0.00025 + (bob ? 0.0015 : 0.001) * Math.sin(Math.PI * t), 14, 6, 0.55));
  }
  if (female && second) {
    batch.add(m.hair, ellipsoid(map(-0.006, -0.041, -0.096), [0.053, 0.061, 0.032], 36, 24, 0.34));
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.009;
      batch.add(m.hairSheen, tube([
        map(x * 0.8 - 0.014, -0.087, -0.104),
        map(x - 0.014, -0.065, -0.123),
        map(x + 0.004, -0.028, -0.129 + x * x * 13),
        map(x + 0.013, 0.005, -0.107),
      ], (t) => 0.0005 + 0.0011 * Math.sin(t * Math.PI), 16, 7));
    }
  }
  batch.finish();
}

export function hats(parent: Object3D, profile: Profile, m: Materials, beret: boolean) {
  const batch = batches(parent);
  const fit = profile.skullX;
  const depth = profile.skullZ;

  if (beret) {
    batch.add(m.ribbon, loft([
      [0.071, 0, -0.012, 0.075 * fit, 0.089 * depth],
      [0.074, 0, -0.012, 0.083 * fit, 0.094 * depth],
      [0.086, 0, -0.013, 0.084 * fit, 0.094 * depth],
      [0.09, 0, -0.013, 0.079 * fit, 0.091 * depth],
    ], 64));
    batch.add(m.beret, loft([
      [0.079, 0, -0.011, 0.084 * fit, 0.096 * depth],
      [0.085, 0.004, -0.015, 0.096 * fit, 0.107 * depth],
      [0.100, 0.013, -0.020, 0.116 * fit, 0.12 * depth],
      [0.124, 0.017, -0.021, 0.121 * fit, 0.124 * depth],
      [0.148, 0.012, -0.021, 0.106 * fit, 0.113 * depth],
      [0.166, 0.003, -0.018, 0.073 * fit, 0.082 * depth],
      [0.174, -0.004, -0.014, 0.036 * fit, 0.047 * depth],
      [0.176, -0.009, -0.014, 0.001, 0.001],
    ], 72, (theta, row, [x, y, z]) => {
      const fold = Math.sin(theta * 5 - row * 0.52) * 0.0034 * Math.sin(Math.PI * row / 7);
      return [x, y - 0.20 * x + fold, z + Math.cos(theta) * fold];
    }));
    batch.add(m.beret, tube([[-0.013, 0.172, -0.013], [-0.018, 0.181, -0.015], [-0.016, 0.186, -0.017]], 0.0031, 10, 10));
    batch.finish();
    return;
  }

  const brim = (u: number, v: number, offset = 0): Point => {
    const theta = tau * u;
    const forward = Math.cos(theta);
    const side = Math.sin(theta);
    return [
      side * (0.075 * fit + v * 0.058),
      0.085 + offset + v * v * (0.015 * side * side - 0.028 * Math.max(0, forward) ** 3 +
        0.013 * Math.max(0, -forward) ** 2),
      -0.009 + forward * (0.09 * depth + v * (0.059 + 0.013 * forward)),
    ];
  };
  batch.add(m.hat, grid(96, 8, (u, v) => brim(u, v), { wrap: true, flip: true }));
  batch.add(m.hat, grid(96, 8, (u, v) => brim(u, v, -0.004), { wrap: true }));
  batch.add(m.ribbon, grid(96, 3, (u, v) => brim(u, 1 + 0.011 * Math.sin(Math.PI * v), -0.004 + 0.004 * v), { wrap: true }));
  function indent(theta: number) {
    const temple = Math.sin(theta);
    return Math.exp(-(((Math.cos(theta) - 0.72) / 0.28) ** 2)) * Math.abs(temple);
  }
  batch.add(m.hat, loft([
    [0.081, 0, -0.011, 0.081 * fit, 0.096 * depth],
    [0.094, 0, -0.011, 0.081 * fit, 0.096 * depth],
    [0.116, 0, -0.012, 0.079 * fit, 0.093 * depth],
    [0.146, 0, -0.013, 0.077 * fit, 0.088 * depth],
    [0.174, 0, -0.015, 0.074 * fit, 0.083 * depth],
    [0.189, 0, -0.017, 0.069 * fit, 0.076 * depth],
    [0.194, 0, -0.018, 0.052 * fit, 0.066 * depth],
    [0.192, 0, -0.018, 0.031 * fit, 0.047 * depth],
    [0.19, 0, -0.018, 0.002, 0.002],
  ], 84, (theta, row, [x, y, z]) => {
    const crease = 0.025 * Math.exp(-((x / 0.033) ** 2)) * smooth(4, 8, row);
    return [x - Math.sin(theta) * indent(theta) * 0.019 * smooth(2, 5, row), y - crease, z];
  }));
  batch.add(m.ribbon, loft([
    [0.086, 0, -0.011, 0.083 * fit, 0.098 * depth],
    [0.092, 0, -0.011, 0.083 * fit, 0.098 * depth],
    [0.11, 0, -0.012, 0.081 * fit, 0.096 * depth],
    [0.114, 0, -0.012, 0.0795 * fit, 0.0945 * depth],
  ], 72));
  batch.add(m.ribbon, ellipsoid([-0.083 * fit, 0.099, -0.02], [0.005, 0.014, 0.035], 30, 14));
  batch.add(m.horn, ellipsoid([-0.087 * fit, 0.098, -0.021], [0.004, 0.012, 0.008], 18, 12));
  batch.finish();
}

export function scarfLoop(parent: Object3D, profile: Profile, m: Materials) {
  const batch = batches(parent);
  const fit = profile.height < 1.7 ? 0.92 : 1;
  const wrap = (u: number, v: number, lift = 0): Point => {
    const t = u * tau;
    const f = smooth(-0.3, 1, Math.cos(t));
    const roll = 0.0034 * Math.sin(v * Math.PI * 4 - t * 0.4) + 0.004 * Math.sin(v * Math.PI);
    const x = Math.sin(t) * (0.053 + 0.047 * (1 - v) + roll + lift);
    const y = -0.04 + v * 0.105 + (1 - f) * (0.031 + 0.009 * Math.sin(t + 0.6));
    const frontDrape = f * (0.017 + 0.014 * Math.sin(v * Math.PI));
    const z = -0.009 + Math.cos(t) * (0.058 + 0.073 * (1 - v) + roll + frontDrape + lift);
    return [x * fit, y * fit, z * fit];
  };
  batch.add(m.scarf, grid(72, 32, (u, v) => wrap(u, v), { wrap: true }));
  for (const v of [0.065, 0.11, 0.92]) {
    batch.add(m.scarfStripe, grid(72, 2, (u, t) => wrap(u, v + 0.012 * t, 0.0009), { wrap: true }));
  }
  batch.finish();
}

export function scarfTail(parent: Object3D, profile: Profile, m: Materials, side: number) {
  const batch = batches(parent);
  const fit = profile.height < 1.7 ? 0.93 : 1;
  const long = side > 0;
  const length = (long ? 0.25 : 0.174) * fit;
  const surface = (u: number, v: number, lift = 0): Point => {
    const width = (0.052 + v * 0.006) * fit;
    const edge = u * 2 - 1;
    const fold = Math.sin(u * Math.PI * 3.4 + v * 2.8) * (0.003 + v * 0.003);
    const y = -(length + 0.013 * edge * side) * v;
    const x = side * (0.014 + 0.025 * v - 0.017 * Math.sin(v * Math.PI)) + edge * width / 2;
    const z = (long ? 0.011 : 0.015) * Math.sin(v * Math.PI * 0.78) - v * 0.01 + fold + lift;
    return [x, y, z];
  };
  batch.add(m.scarf, grid(22, 32, (u, v) => surface(u, v), { flip: true }));
  batch.add(m.scarf, grid(22, 32, (u, v) => surface(u, v, -0.0024)));
  for (const line of [0.07, 0.13, 0.87, 0.93]) {
    batch.add(m.scarfStripe, grid(3, 30, (u, v) => surface(line + 0.012 * u, v, 0.0006), { flip: true }));
  }
  for (const line of [0.89, 0.925]) {
    batch.add(m.scarfStripe, grid(22, 3, (u, v) => surface(u, line + 0.01 * v, 0.00075), { flip: true }));
  }
  for (let i = 0; i < 20; i++) {
    const [x, y, z] = surface(i / 19, 1);
    const length = 0.013 + 0.002 * Math.sin(i * 4.7);
    batch.add(i % 5 ? m.scarf : m.scarfStripe, tube(
      [[x, y + 0.004, z], [x + 0.001, y - length / 2, z + 0.002], [x + 0.002, y - length, z + 0.001]],
      0.00092, 6, 5,
    ));
  }
  batch.finish();
}

export function lapelPin(parent: Object3D, m: Materials) {
  const batch = batches(parent);
  for (const [size, z, material] of [[1, 0, m.brass], [0.71, 0.0023, m.enamel]] as const) {
    batch.add(material, loft([
      [-0.012, 0, z, 0.003 * size, 0.0025],
      [-0.004 * size, 0, z, 0.01 * size, 0.0033],
      [0.010 * size, 0, z, 0.011 * size, 0.003],
      [0.012 * size, 0, z, 0.002 * size, 0.0016],
    ], 14));
  }
  batch.add(m.brass, tube([[-0.004, 0.001, 0.005], [0, 0.005, 0.006], [0.004, 0.001, 0.005]], 0.00115, 6, 5));
  batch.finish();
}

export function wristwatch(parent: Object3D, profile: Profile, m: Materials) {
  const batch = batches(parent);
  const fit = profile.height < 1.7 ? 0.86 : 1;
  batch.add(m.leather, loft([
    [-0.009, 0, 0, 0.020 * fit, 0.022 * fit],
    [-0.007, 0, 0, 0.025 * fit, 0.0255 * fit],
    [0.007, 0, 0, 0.025 * fit, 0.0255 * fit],
    [0.009, 0, 0, 0.020 * fit, 0.022 * fit],
  ], 30));
  const z = 0.025 * fit;
  const radius = 0.0155 * fit;
  batch.add(m.brass, ellipsoid([0, 0, z], [radius, radius, 0.0055], 28, 12));
  batch.add(m.dial, ellipsoid([0, 0, z + 0.005], [radius * 0.80, radius * 0.80, 0.0014], 28, 12));
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    const x = Math.sin(a) * radius;
    const y = Math.cos(a) * radius;
    batch.add(m.horn, tube(
      [[x * 0.62, y * 0.62, z + 0.0063], [x * 0.73, y * 0.73, z + 0.006]], 0.00072, 2, 5,
    ));
  }
  batch.add(m.horn, tube([[0, 0, z + 0.007], [-0.003, -0.006, z + 0.007], [0.006, 0.001, z + 0.007]], 0.0008, 6, 6));
  batch.finish();
}

export function fitUnderHat(hair: Object3D, covered: boolean) {
  hair.scale.y = covered ? 0.84 : 1;
  hair.scale.x = covered ? 0.985 : 1;
  hair.position.y = covered ? -0.003 : 0;
}
