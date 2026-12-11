import type { BufferGeometry, Object3D } from "three";
import { batches, clamp, ellipsoid, grid, loft, smooth, tube, type Point, type Ring } from "./geometry.ts";
import type { Materials, Profile } from "./spec.ts";

export function tailoring(parent: Object3D, profile: Profile, m: Materials) {
  const female = profile.height < 1.7;
  const shift = profile.head - 1.648;
  const fit = female ? 0.86 : 1;
  const upper = (x: number, y: number, z: number): Point => [x * fit, y + shift, z];
  const batch = batches(parent);
  const hem = profile.coatHem;
  const waist = profile.waist;
  const highHip = female ? 0.163 : 0.176;

  const rings: readonly Ring[] = [
    [hem, 0, -0.013, highHip + 0.006, female ? 0.108 : 0.124],
    [hem + 0.014, 0, -0.013, highHip + 0.007, female ? 0.11 : 0.128],
    [profile.pelvis, 0, -0.014, highHip + 0.005, 0.118],
    [waist - 0.065, 0, -0.01, female ? 0.134 : 0.163, 0.107],
    [waist, 0, -0.005, female ? 0.119 : 0.158, female ? 0.092 : 0.106],
    [waist + 0.059, 0, -0.005, female ? 0.127 : 0.165, 0.108],
    [1.265 + shift, 0, -0.008, 0.178 * fit, female ? 0.128 : 0.119],
    [1.335 + shift, 0, -0.009, 0.193 * fit, female ? 0.129 : 0.119],
    [1.387 + shift, 0, -0.012, 0.209 * fit, 0.104],
    [1.426 + shift, 0, -0.018, 0.203 * fit, 0.084],
    [1.449 + shift, 0, -0.018, 0.15 * fit, 0.068],
    [1.478 + shift, 0, -0.014, 0.071, 0.062],
    [1.485 + shift, 0, -0.01, 0.054, 0.054],
    [1.499 + shift, 0, -0.011, 0.046, 0.047],
  ];

  function front(x: number, y: number, offset = 0): Point {
    const next = rings.findIndex((ring) => ring[0] >= y);
    const high = rings[next < 1 ? rings.length - 1 : next]!;
    const low = rings[next < 1 ? rings.length - 2 : next - 1]!;
    const t = clamp((y - low[0]) / (high[0] - low[0]));
    const rx = low[3] * (1 - t) + high[3] * t;
    const rz = low[4] * (1 - t) + high[4] * t;
    const cz = low[2] * (1 - t) + high[2] * t;
    const z = cz + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
    return [x, y, z + offset];
  }
  function fabricPoint(x: number, y: number, offset = 0): Point {
    return front(x * fit, y + shift, offset);
  }

  const bottom = rings[0]!;
  const lip: Ring = [hem + 0.004, 0, bottom[2], bottom[3] - 0.006, bottom[4] - 0.006];
  batch.add(m.coat, loft([lip, ...rings], 72, (theta, _, [x, y, z]) => {
    const drape = 0.0017 * Math.sin(theta * 8 + 0.7) * (1 - smooth(hem, waist + 0.09, y));
    const overlap = 0.002 * Math.exp(-(((x - (female ? 0 : 0.026)) / 0.025) ** 2))
      * smooth(0.4, 0.95, Math.cos(theta)) * (1 - smooth(waist + 0.06, 1.4 + shift, y));
    return [x + Math.sin(theta) * drape, y, z + Math.cos(theta) * drape + overlap];
  }));

  const lapelWidth = (y: number) => {
    const v = clamp((y - 1.251) / 0.234);
    return 0.007 + 0.064 * Math.sin(v * Math.PI * 0.78) - 0.019 * smooth(0.67, 1, v);
  };
  batch.add(m.shirt, grid(28, 38, (u, v) => {
    const y = 1.251 + v * 0.246;
    return fabricPoint(lapelWidth(y) * (u * 2 - 1), y, 0.0028);
  }));
  for (const side of [-1, 1]) {
    const p = (x: number, y: number, z: number) => upper(side * x, y, z);
    const lapel = (u: number, v: number, offset = 0): Point => {
      const y = 1.25 + v * 0.227 - u * 0.017 * Math.sin(v * Math.PI * 0.7);
      const width = (0.077 * clamp(v * 1.32) - 0.024 * smooth(0.76, 1, v));
      const fold = Math.sin(u * Math.PI * 0.88) * width * 0.16;
      return fabricPoint(side * (lapelWidth(y) + u * width - 0.003), y,
        0.005 + fold + offset - 0.003 * u);
    };
    batch.add(m.facing, grid(16, 38, (u, v) => lapel(u, v), { flip: side < 0 }));
    batch.add(m.seam, tube(Array.from({ length: 9 }, (_, i) => lapel(0.90, i / 8, 0.0005)), 0.0008, 28, 5));

    const collar = (u: number, v: number): Point => {
      const x = 0.042 + u * (0.062 - 0.025 * v) - 0.012 * v;
      const y = 1.465 - (0.033 - 0.013 * u) * u + v * (0.035 + 0.012 * u);
      return fabricPoint(side * x, y, 0.009 + 0.012 * Math.sin(u * Math.PI) * (1 - v));
    };
    batch.add(m.coat, grid(13, 12, collar, { flip: side < 0 }));
    batch.add(m.seam, tube([collar(0.05, 0.06), collar(0.5, 0.06), collar(0.94, 0.06)], 0.00085, 12, 5));

    batch.add(m.facing, tube([
      p(0.088, 1.265, 0.101), p(0.067, 1.199, 0.104),
      p(0.061, 1.139, 0.104), p(0.079, 1.056, 0.098),
    ], (t) => 0.0008 + 0.0006 * Math.sin(Math.PI * t), 17, 5));
    const pocketY = waist - 0.091;
    const pocket: Point[] = [
      [side * 0.082, pocketY - 0.012, 0.092],
      [side * 0.111, pocketY + 0.004, 0.082],
      [side * 0.14, pocketY + 0.024, female ? 0.062 : 0.071],
    ];
    batch.add(m.facing, tube(pocket, 0.006, 15, 8, 0.58));
    batch.add(m.seam, tube(pocket.map(([x, y, z]) => [x, y + 0.003, z + 0.003]), 0.0012, 14, 5));
    batch.add(m.seam, tube([
      [side * 0.074, hem + 0.016, -0.106],
      [side * 0.069, profile.pelvis + 0.024, -0.115],
      [side * 0.063, waist, -0.105],
      p(0.067, 1.343, -0.119),
    ], 0.00125, 21, 6));

    if (!female) {
      batch.add(m.facing, ellipsoid(p(0.157, 1.431, -0.026), [0.052, 0.005, 0.018], 22, 12, -side * 0.22));
      batch.add(m.horn, ellipsoid(p(0.121, 1.446, -0.021), [0.007, 0.004, 0.007], 16, 8));
    }
  }

  if (!female) {
    batch.add(m.tie, grid(14, 34, (u, v) => {
      const y = 1.264 + v * 0.192;
      const width = (0.01 + (1 - v) * 0.011) * smooth(0, 0.16, v);
      return fabricPoint((u * 2 - 1) * width, y, 0.007 + Math.sin(u * Math.PI) * 0.003);
    }));
    const [, y, z] = fabricPoint(0, 1.452, 0.008);
    batch.add(m.tie, ellipsoid([0, y, z], [0.012, 0.014, 0.0075], 22, 12, -0.08));
  }

  const rows = female ? [waist + 0.064, waist + 0.131] : [waist - 0.068, waist + 0.021, waist + 0.113];
  for (const y of rows) {
    for (const x of female ? [0] : [-0.047, 0.047]) {
      const z = front(x, y, 0.004)[2];
      batch.add(m.horn, ellipsoid([x, y, z], [0.0087, 0.0087, 0.0048], 22, 10));
      batch.add(m.brass, ellipsoid([x, y, z + 0.0041], [0.0024, 0.0012, 0.001], 10, 6));
    }
  }

  if (female) {
    const belt = (y: number, rx: number, rz: number): Ring => [y, 0, -0.005, rx, rz];
    batch.add(m.facing, loft([
      belt(waist - 0.022, 0.122, 0.101),
      belt(waist - 0.019, 0.127, 0.105),
      belt(waist + 0.016, 0.126, 0.103),
      belt(waist + 0.019, 0.123, 0.1),
    ], 56));
    for (const side of [-1, 1]) {
      batch.add(m.seam, loft([
        belt(waist + side * 0.014, 0.127, 0.106),
        belt(waist + side * 0.014 + 0.0015, 0.127, 0.106),
      ], 56));
    }
    const y = waist - 0.002;
    batch.add(m.brass, tube([
      [-0.021, y - 0.012, 0.104], [0.019, y - 0.012, 0.104],
      [0.023, y + 0.011, 0.104], [-0.018, y + 0.012, 0.104],
      [-0.021, y - 0.012, 0.104],
    ], 0.003, 24, 7));
    batch.add(m.brass, tube([[-0.001, y, 0.109], [0.021, y, 0.109]], 0.0018, 4, 6));
  }
  batch.finish();
}

export function sleeve(profile: Profile, shoulder: Point, elbow: Point, wrist: Point) {
  const female = profile.height < 1.7;
  const fit = female ? 0.89 : 1;
  const side = Math.sign(shoulder[0]);
  const [sx, sy, sz] = shoulder;
  const [ex, ey, ez] = elbow;
  const [wx, wy, wz] = wrist;
  return loft([
    [wy - 0.018, wx, wz, 0.027 * fit, 0.032 * fit],
    [wy - 0.018, wx, wz, 0.034 * fit, 0.038 * fit],
    [wy, wx, wz, 0.036 * fit, 0.04 * fit],
    [wy + 0.044, wx, wz, 0.039 * fit, 0.043 * fit],
    [ey - 0.058, (ex * 0.75 + wx * 0.25), ez, 0.046 * fit, 0.050 * fit],
    [ey - 0.024, ex, ez, 0.05 * fit, 0.053 * fit],
    [ey, ex, ez, 0.052 * fit, 0.052 * fit],
    [ey + 0.025, ex - side * 0.005, ez, 0.054 * fit, 0.054 * fit],
    [ey + 0.068, ex - side * 0.011, ez, 0.056 * fit, 0.056 * fit],
    [sy - 0.064, sx + side * 0.021, sz, 0.061 * fit, 0.061 * fit],
    [sy - 0.021, sx + side * 0.011, sz, 0.068 * fit, 0.068 * fit],
    [sy + 0.009, sx - side * 0.008, sz, 0.058 * fit, 0.061 * fit],
    [sy + 0.033, sx - side * 0.025, sz, 0.032 * fit, 0.038 * fit],
    [sy + 0.033, sx - side * 0.039, sz, 0.006, 0.008],
  ], 40, (theta, row, [x, y, z]) => {
    const fold = (row === 5 || row === 7 ? 0.004 : 0.0017) * Math.sin(5 * theta + row * 0.61);
    return [x + Math.sin(theta) * fold, y - side * Math.sin(theta) * 0.009, z + Math.cos(theta) * fold];
  });
}

export function cuffs(parent: Object3D, profile: Profile, m: Materials, side: number) {
  const batch = batches(parent);
  const fit = profile.height < 1.7 ? 0.87 : 1;
  batch.add(m.shirt, loft([
    [-0.025, 0, 0, 0.026 * fit, 0.029 * fit],
    [-0.023, 0, 0, 0.032 * fit, 0.033 * fit],
    [-0.01, 0, 0, 0.032 * fit, 0.033 * fit],
  ], 32));
  for (const y of [0.004, 0.022]) {
    batch.add(m.horn, ellipsoid([side * 0.025 * fit, y, -0.035 * fit], [0.0048, 0.0051, 0.004], 14, 8));
  }
  batch.finish();
}

export function hand(parent: Object3D, profile: Profile, m: Materials, side: number) {
  const fit = profile.height < 1.7 ? 0.86 : 1;
  const batch = batches(parent);
  const p = (x: number, y: number, z: number): Point => [side * x * fit, y * fit, z * fit];
  batch.add(m.skin, loft([
    [-0.075 * fit, 0.002 * side, 0.002, 0.024 * fit, 0.013 * fit],
    [-0.062 * fit, 0.002 * side, 0.001, 0.029 * fit, 0.016 * fit],
    [-0.048 * fit, 0.001 * side, 0, 0.033 * fit, 0.018 * fit],
    [-0.031 * fit, 0, 0, 0.025 * fit, 0.018 * fit],
    [-0.007 * fit, 0, 0, 0.022 * fit, 0.019 * fit],
  ], 32));
  const fingers = [
    [-0.018, -0.121], [-0.003, -0.13], [0.012, -0.124], [0.025, -0.108],
  ] as const;
  for (const [x, end] of fingers) {
    const tip = p(x - 0.004, end + 0.004, 0.016);
    batch.add(m.skin, tube([
      p(x, -0.06, 0), p(x, -0.079, 0.001),
      p(x * 0.99, (end - 0.074) / 2, 0.005), tip,
    ], (u) => fit * (0.0073 - u * 0.002), 14, 9));
    batch.add(m.skin, ellipsoid(tip, [0.0051 * fit, 0.007 * fit, 0.005 * fit], 16, 10));
    batch.add(m.flush, ellipsoid(
      p(x - 0.004, end + 0.009, 0.0115), [0.004 * fit, 0.0067 * fit, 0.0016 * fit], 14, 8,
    ));
  }
  batch.add(m.skin, tube([
    p(-0.019, -0.036, 0.003), p(-0.031, -0.049, 0.01),
    p(-0.03, -0.068, 0.021), p(-0.024, -0.08, 0.024),
  ], (u) => fit * (0.0114 - 0.0046 * u), 16, 12));
  batch.add(m.skin, ellipsoid(p(-0.024, -0.081, 0.024), [0.0067 * fit, 0.0075 * fit, 0.0062 * fit], 18, 10));
  batch.finish();
}

export function skirt(parent: Object3D, profile: Profile, m: Materials) {
  const batch = batches(parent);
  batch.add(m.lower, loft([
    [0.561, 0, -0.005, 0.141, 0.094],
    [0.558, 0, -0.005, 0.147, 0.101],
    [0.568, 0, -0.005, 0.148, 0.103],
    [0.643, 0, -0.005, 0.151, 0.103],
    [0.745, 0, -0.01, 0.155, 0.105],
    [0.845, 0, -0.013, 0.156, 0.101],
    [profile.pelvis + 0.026, 0, -0.014, 0.145, 0.096],
  ], 56, (theta, row, [x, y, z]) => {
    const wave = Math.sin(theta * 6) * (0.003 - row * 0.00032);
    const backVent = smooth(0.958, 1, -Math.cos(theta)) * (1 - smooth(0.56, 0.644, y)) * 0.014;
    return [x + Math.sin(theta) * wave, y + backVent, z + Math.cos(theta) * wave];
  }));
  batch.add(m.facing, tube([
    [-0.003, 0.574, -0.097], [0.004, 0.643, -0.104], [0.004, 0.761, -0.115], [0.004, 0.853, -0.117],
  ], 0.00165, 20, 6));
  batch.finish();
}

export function leg(profile: Profile, hip: Point, knee: Point, ankle: Point): BufferGeometry {
  const female = profile.height < 1.7;
  const [hx, hy, hz] = hip;
  const [kx, ky, kz] = knee;
  const [ax, ay, az] = ankle;
  return loft([
    [ay - 0.009, ax, az, 0.029, 0.036],
    [ay + 0.007, ax, az, female ? 0.03 : 0.046, female ? 0.033 : 0.052],
    [ay + 0.055, ax, az, female ? 0.029 : 0.049, female ? 0.035 : 0.053],
    [ay + 0.12, ax, -0.008, female ? 0.035 : 0.052, female ? 0.041 : 0.055],
    [ky - 0.2, kx, -0.015, female ? 0.046 : 0.059, female ? 0.054 : 0.066],
    [ky - 0.098, kx, -0.011, female ? 0.049 : 0.066, female ? 0.055 : 0.071],
    [ky - 0.038, kx, kz, female ? 0.044 : 0.065, female ? 0.049 : 0.073],
    [ky, kx, kz, female ? 0.044 : 0.062, female ? 0.056 : 0.074],
    [ky + 0.046, kx, kz, female ? 0.049 : 0.064, female ? 0.053 : 0.077],
    [ky + 0.114, kx, -0.01, female ? 0.048 : 0.067, female ? 0.049 : 0.077],
    [hy - 0.09, hx, hz, female ? 0.051 : 0.072, female ? 0.053 : 0.068],
    [hy + 0.059, hx * 0.9, hz, female ? 0.054 : 0.073, female ? 0.056 : 0.067],
  ], 48, (theta, row, [x, y, z]) => {
    const crease = female ? 0 : 0.009 * Math.abs(Math.cos(theta)) ** 19;
    const breakFold = row === 2 ? 0.005 * Math.sin(theta * 4) : 0;
    return [x, y + breakFold, z + Math.cos(theta) * (crease + breakFold)];
  });
}

export function shoes(parent: Object3D, profile: Profile, m: Materials) {
  const female = profile.height < 1.7;
  const fit = profile.foot;
  const batch = batches(parent);
  const last = (theta: number, row: number, [x, y, z]: Point): Point => {
    const ball = smooth(-0.025, 0.095, z);
    return [x * (0.78 + 0.28 * ball) * fit, y + (female && z > 0 ? 0.0015 * ball * row : 0), z * fit];
  };
  const bottom: Ring[] = [
    [0, 0, 0.055, 0.045, 0.115],
    [0, 0, 0.055, 0.057, 0.123],
    [0.005, 0, 0.055, 0.061, 0.126],
    [0.015, 0, 0.055, 0.061, 0.126],
    [0.019, 0, 0.053, 0.058, 0.125],
  ];
  if (female) {
    batch.add(m.sole, loft([
      [0, 0, -0.018, 0.024, 0.029],
      [0.003, 0, -0.019, 0.025, 0.03],
      [0.023, 0, -0.02, 0.033, 0.035],
      [0.043, 0, -0.019, 0.043, 0.045],
    ], 36));
  }
  batch.add(m.sole, loft(bottom, 54, (theta, row, point) => {
    const [x, y, z] = last(theta, row, point);
    return [x, y + (female ? 0.034 * (1 - smooth(-0.015, 0.11, z)) : 0), z];
  }));
  batch.add(m.leather, loft([
    [0.015, 0, 0.053, 0.057, 0.124],
    [0.026, 0, 0.053, 0.057, 0.122],
    [0.042, 0, 0.051, 0.055, 0.111],
    [0.056, 0, 0.039, 0.051, 0.092],
    [0.073, 0, 0.017, 0.048, 0.07],
    [0.088, 0, 0, 0.043, 0.062],
    [0.098, 0, -0.012, 0.04, 0.054],
    [0.098, 0, -0.012, 0.025, 0.035],
  ], 54, (theta, row, point) => {
    const [x, y, z] = last(theta, row, point);
    return [x, y + (female ? 0.034 * (1 - smooth(-0.015, 0.11, z)) * (1 - row / 8) : 0), z];
  }));
  if (!female) {
    for (const z of [0.034, 0.047, 0.06, 0.073]) {
      const y = 0.09 - (z - 0.034) * 0.48;
      batch.add(m.lining, tube([[-0.023, y - 0.002, z], [0, y + 0.005, z + 0.009], [0.024, y - 0.003, z]], 0.0019, 12, 6));
    }
    batch.add(m.lining, tube([
      [-0.046, 0.037, 0.107], [-0.031, 0.051, 0.116], [0, 0.055, 0.117],
      [0.031, 0.051, 0.116], [0.046, 0.037, 0.107],
    ], 0.0011, 20, 6));
  }
  batch.finish();
}
