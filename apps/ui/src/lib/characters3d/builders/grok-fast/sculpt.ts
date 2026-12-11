import { Vector3 } from "three";
import { Surf, faceOutward, stitchGrid, unitGrid } from "./geom.ts";
import type { FigureMetrics } from "./metrics.ts";

export const HEAD_STACKS = 40;
export const HEAD_SLICES = 56;

export type HeadVertex = {
  dir: Vector3;
  local: Vector3;
  world: Vector3;
  color: [number, number, number];
};

export type HeadGrid = {
  metrics: FigureMetrics;
  stacks: number;
  slices: number;
  verts: HeadVertex[][];
};

const gauss = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) =>
  Math.exp(-((x - cx) ** 2) / (2 * sx * sx) - ((y - cy) ** 2) / (2 * sy * sy));

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export type Sculpt = {
  x: number;
  y: number;
  z: number;
  cr: number;
  cg: number;
  cb: number;
};

/** Head-local sculpt. `dir` is a unit vector, +Y up, +Z forward, +X the figure's left. */
export function sculpt(dir: Vector3, female: boolean): Sculpt {
  const ux = dir.x;
  const uy = dir.y;
  const uz = dir.z;
  const rx = female ? 0.074 : 0.079;
  const ry = female ? 0.102 : 0.112;
  const rz = female ? 0.086 : 0.092;

  const lower = smooth(0.08, -0.78, uy);
  const jawPinch = female ? 0.38 : 0.14;
  let sx = rx * (1 - lower * jawPinch);
  if (female) {
    const point = gauss(ux, uy, 0, -0.62, 0.22, 0.16) * smooth(-0.3, -0.85, uy);
    sx *= 1 - point * 0.42;
  }
  const back = uz < 0 ? 0.94 : 1;
  let x = ux * sx;
  let y = uy * ry * (female ? 1.03 : 1);
  let z = uz * rz * back;

  const front = smooth(-0.05, 0.75, uz);
  const add = (ax: number, ay: number, az: number) => {
    x += ax;
    y += ay;
    z += az;
  };

  const brow = front * gauss(ux, uy, 0, 0.24, female ? 0.38 : 0.42, 0.075);
  add(0, brow * (female ? 0.002 : 0.004), brow * (female ? 0.004 : 0.012));

  for (const side of [1, -1]) {
    const socket = front * gauss(ux, uy, side * 0.2, 0.055, 0.1, 0.062);
    add(side * socket * 0.001, -socket * 0.005, -socket * (female ? 0.016 : 0.018));
    const boss = front * gauss(ux, uy, side * 0.2, 0.18, 0.1, 0.05);
    add(0, boss * 0.003, boss * (female ? 0.004 : 0.008));
  }

  const bridge = front * gauss(ux, uy, 0, 0.05, 0.05, 0.13);
  add(0, bridge * 0.002, bridge * (female ? 0.016 : 0.018));
  const tip = front * gauss(ux, uy, 0, -0.09, 0.05, 0.05);
  add(0, -tip * 0.006, tip * (female ? 0.022 : 0.026));
  for (const side of [1, -1]) {
    const ala = front * gauss(ux, uy, side * 0.055, -0.125, 0.035, 0.028);
    add(side * ala * 0.006, -ala * 0.002, ala * 0.012);
    const nostril = front * gauss(ux, uy, side * 0.04, -0.145, 0.022, 0.018);
    add(0, -nostril * 0.003, -nostril * 0.01);
  }

  const philtrum = front * gauss(ux, uy, 0, -0.2, 0.018, 0.04);
  add(0, 0, -philtrum * 0.007);
  const upper = front * gauss(ux, uy, 0, -0.275, 0.085, 0.026);
  add(0, upper * 0.002, upper * (female ? 0.009 : 0.007));
  for (const side of [1, -1]) {
    const cupid = front * gauss(ux, uy, side * 0.032, -0.262, 0.022, 0.016);
    add(0, cupid * 0.003, cupid * 0.005);
  }
  const slit = front * gauss(ux, uy, 0, -0.305, 0.072, 0.012);
  add(0, 0, -slit * 0.008);
  const lowerLip = front * gauss(ux, uy, 0, -0.34, 0.075, 0.03);
  add(0, -lowerLip * 0.001, lowerLip * (female ? 0.011 : 0.008));

  const chin = front * gauss(ux, uy, 0, female ? -0.58 : -0.55, female ? 0.1 : 0.12, 0.09);
  add(0, -chin * (female ? 0.008 : 0.002), chin * (female ? 0.006 : 0.014));

  if (!female) {
    for (const side of [1, -1]) {
      const jaw = gauss(ux, uy, side * 0.3, -0.38, 0.12, 0.11) * Math.max(0, uz + 0.25);
      add(side * jaw * 0.012, -jaw * 0.004, jaw * 0.005);
    }
  }

  for (const side of [1, -1]) {
    const cheek = gauss(ux, uy, side * 0.34, -0.02, 0.13, 0.11) * smooth(-0.15, 0.65, uz);
    add(side * cheek * (female ? 0.01 : 0.006), cheek * 0.002, cheek * (female ? 0.01 : 0.005));
    const hollow = gauss(ux, uy, side * 0.28, -0.22, 0.08, 0.06) * front;
    add(0, -hollow * 0.002, -hollow * (female ? 0.004 : 0.006));
  }

  const under = smooth(-0.05, -0.8, uy) * smooth(0.2, -0.45, uz);
  add(0, -under * (female ? 0.016 : 0.012), -under * 0.02);
  const forehead = front * gauss(ux, uy, 0, 0.5, 0.3, 0.16);
  add(0, 0, -forehead * 0.005);

  let cr = 1;
  let cg = 1;
  let cb = 1;
  const lip = front * (gauss(ux, uy, 0, -0.278, 0.08, 0.028) + gauss(ux, uy, 0, -0.34, 0.075, 0.028));
  cg -= lip * (female ? 0.48 : 0.3);
  cb -= lip * (female ? 0.42 : 0.28);
  const slitDark = front * gauss(ux, uy, 0, -0.305, 0.07, 0.014);
  cr -= slitDark * 0.55;
  cg -= slitDark * 0.6;
  cb -= slitDark * 0.58;
  const nostrilDark =
    front *
    (gauss(ux, uy, 0.04, -0.145, 0.02, 0.016) + gauss(ux, uy, -0.04, -0.145, 0.02, 0.016));
  cr -= nostrilDark * 0.35;
  cg -= nostrilDark * 0.35;
  cb -= nostrilDark * 0.32;
  const socketDark = gauss(ux, uy, 0.2, 0.055, 0.09, 0.055) + gauss(ux, uy, -0.2, 0.055, 0.09, 0.055);
  cr -= socketDark * 0.16;
  cg -= socketDark * 0.16;
  cb -= socketDark * 0.14;
  if (female) {
    const blush = gauss(ux, uy, 0.3, -0.08, 0.12, 0.08) + gauss(ux, uy, -0.3, -0.08, 0.12, 0.08);
    cg -= blush * 0.14;
    cb -= blush * 0.1;
  }

  return {
    x,
    y,
    z,
    cr: Math.min(1, Math.max(0, cr)),
    cg: Math.min(1, Math.max(0, cg)),
    cb: Math.min(1, Math.max(0, cb)),
  };
}

export function buildHeadGrid(metrics: FigureMetrics): HeadGrid {
  const dirs = unitGrid(HEAD_STACKS, HEAD_SLICES);
  const verts: HeadVertex[][] = [];
  for (let iy = 0; iy <= HEAD_STACKS; iy++) {
    const row: HeadVertex[] = [];
    for (let ix = 0; ix <= HEAD_SLICES; ix++) {
      const dir = dirs[iy]![ix]!;
      const shaped = sculpt(dir, metrics.female);
      const local = new Vector3(shaped.x, shaped.y, shaped.z);
      const world = local.clone().add(new Vector3(metrics.headCenter.x, metrics.headCenter.y, metrics.headCenter.z));
      row.push({ dir, local, world, color: [shaped.cr, shaped.cg, shaped.cb] });
    }
    verts.push(row);
  }
  return { metrics, stacks: HEAD_STACKS, slices: HEAD_SLICES, verts };
}

export function headSurface(grid: HeadGrid): Surf {
  const surf = new Surf();
  const ids: number[][] = [];
  for (let iy = 0; iy <= grid.stacks; iy++) {
    const row: number[] = [];
    for (let ix = 0; ix <= grid.slices; ix++) {
      const sample = grid.verts[iy]![ix]!;
      row.push(
        surf.vertex(
          sample.world.x,
          sample.world.y,
          sample.world.z,
          ix / grid.slices,
          iy / grid.stacks,
          sample.color[0],
          sample.color[1],
          sample.color[2],
        ),
      );
    }
    ids.push(row);
  }
  stitchGrid(surf, ids, grid.stacks, grid.slices);
  faceOutward(surf, [new Vector3(grid.metrics.headCenter.x, grid.metrics.headCenter.y, grid.metrics.headCenter.z)]);
  return surf;
}

export type HairKind = "side" | "crew" | "bouffant" | "flip";

function hairField(dir: Vector3, kind: HairKind): { on: boolean; volume: number } {
  const x = dir.x;
  const y = dir.y;
  const z = dir.z;
  const ax = Math.abs(x);
  const ear =
    ax > 0.7 && y < 0.14 && y > -0.32 && z < 0.42 && z > -0.42
      ? smooth(0.7, 0.92, ax) * smooth(0.42, 0.05, Math.abs(z))
      : 0;

  if (kind === "side") {
    let on = false;
    if (y > 0.34) on = true;
    if (z < -0.02 && y > -0.42) on = true;
    if (ax > 0.5 && y > 0.02 && z < 0.5) on = true;
    if (ax > 0.62 && y > -0.18 && y < 0.2 && z > -0.15 && z < 0.5) on = true;
    if (z > 0.15 && y > 0.3 && ax < 0.72) on = true;
    if (z > 0.45 && y < 0.26 && ax < 0.48) on = false;
    if (ear > 0.55) on = false;
    let volume = y > 0.25 ? 0.016 : 0.005;
    if (ax > 0.55) volume = 0.0055;
    if (y < 0) volume = 0.004;
    const part = Math.exp(-((x - 0.18) ** 2) / 0.0035 - ((y - 0.5) ** 2) / 0.12);
    volume *= 1 - part * 0.72;
    return { on, volume };
  }

  if (kind === "crew") {
    let on = y > 0.12 && !(z > 0.55 && y < 0.42 && ax < 0.4);
    if (z < -0.1 && y > -0.05) on = true;
    if (y < 0.02) on = false;
    if (z > 0.62 && y < 0.48) on = false;
    if (ear > 0.4) on = false;
    let volume = y > 0.72 ? 0.0045 : 0.008;
    if (y > 0.9) volume = 0.003;
    if (ax > 0.6) volume = 0.0035;
    return { on, volume };
  }

  if (kind === "bouffant") {
    let on = y > 0.15 || (z < 0.05 && y > -0.42) || (ax > 0.32 && y > -0.38 && z < 0.35);
    if (z > 0.42 && y < 0.18 && ax < 0.42) on = false;
    if (ear > 0.65 && y < 0.05) on = false;
    let volume = 0.008 + Math.max(0, y) * 0.008;
    if (y > 0.5) volume = 0.01;
    if (ax > 0.28 && y > -0.05 && y < 0.5) volume += 0.01;
    if (z < -0.2) volume += 0.004;
    return { on, volume };
  }

  let on = y > 0.2 || (z < 0.2 && y > -0.48) || (ax > 0.28 && y > -0.5 && z < 0.45);
  const bangs = z > 0.35 && y > 0.12 && y < 0.36 && ax < 0.42;
  if (bangs) on = true;
  if (z > 0.5 && y < 0.12 && ax < 0.38) on = false;
  if (ear > 0.7 && y < 0.02 && y > -0.2) on = false;
  let volume = 0.008 + Math.max(0, y) * 0.005;
  if (y > 0.45) volume = 0.009;
  if (bangs) volume = 0.01;
  if (y < -0.02 && (ax > 0.25 || z < 0.05)) volume += 0.014;
  return { on, volume };
}

export function hairSurface(grid: HeadGrid, kind: HairKind): Surf {
  const { stacks, slices, verts, metrics } = grid;
  const on: boolean[][] = [];
  const volume: number[][] = [];
  for (let iy = 0; iy <= stacks; iy++) {
    const rowOn: boolean[] = [];
    const rowVol: number[] = [];
    for (let ix = 0; ix <= slices; ix++) {
      const field = hairField(verts[iy]![ix]!.dir, kind);
      rowOn.push(field.on);
      rowVol.push(field.volume);
    }
    on.push(rowOn);
    volume.push(rowVol);
  }

  const surf = new Surf();
  const outer: number[][] = [];
  const inner: number[][] = [];
  const center = new Vector3(metrics.headCenter.x, metrics.headCenter.y, metrics.headCenter.z);
  for (let iy = 0; iy <= stacks; iy++) {
    const oRow: number[] = [];
    const iRow: number[] = [];
    for (let ix = 0; ix <= slices; ix++) {
      const sample = verts[iy]![ix]!;
      const outward = sample.local.clone();
      if (outward.lengthSq() < 1e-8) outward.copy(sample.dir);
      outward.normalize();
      const skin = sample.world.clone().addScaledVector(outward, 0.0015);
      const shell = sample.world.clone().addScaledVector(outward, 0.0025 + volume[iy]![ix]!);
      iRow.push(surf.vertex(skin.x, skin.y, skin.z, ix / slices, iy / stacks, 0.92, 0.9, 0.88));
      oRow.push(surf.vertex(shell.x, shell.y, shell.z, ix / slices, iy / stacks));
    }
    inner.push(iRow);
    outer.push(oRow);
  }

  const quadOn = (iy: number, ix: number) =>
    on[iy]![ix]! && on[iy]![ix + 1]! && on[iy + 1]![ix]! && on[iy + 1]![ix + 1]!;

  const insides: Vector3[] = [];
  for (let iy = 0; iy < stacks; iy++) {
    for (let ix = 0; ix < slices; ix++) {
      if (!quadOn(iy, ix)) continue;
      const a = outer[iy]![ix + 1]!;
      const b = outer[iy]![ix]!;
      const c = outer[iy + 1]![ix]!;
      const d = outer[iy + 1]![ix + 1]!;
      surf.tri(a, b, d);
      surf.tri(b, c, d);
      const ia = inner[iy]![ix + 1]!;
      const ib = inner[iy]![ix]!;
      const ic = inner[iy + 1]![ix]!;
      const id = inner[iy + 1]![ix + 1]!;
      surf.tri(ia, id, ib);
      surf.tri(ib, id, ic);
      const mid = verts[iy]![ix]!.world.clone().add(verts[iy + 1]![ix + 1]!.world).multiplyScalar(0.5);
      insides.push(mid);

      const neighborOff = (ny: number, nx: number) => {
        if (ny < 0 || nx < 0 || ny >= stacks || nx >= slices) return true;
        return !quadOn(ny, nx);
      };
      const wall = (aOuter: number, bOuter: number, bInner: number, aInner: number) => {
        surf.tri(aOuter, bOuter, aInner);
        surf.tri(bOuter, bInner, aInner);
      };
      if (neighborOff(iy - 1, ix)) wall(outer[iy]![ix]!, outer[iy]![ix + 1]!, inner[iy]![ix + 1]!, inner[iy]![ix]!);
      if (neighborOff(iy + 1, ix)) wall(outer[iy + 1]![ix + 1]!, outer[iy + 1]![ix]!, inner[iy + 1]![ix]!, inner[iy + 1]![ix + 1]!);
      if (neighborOff(iy, ix - 1)) wall(outer[iy + 1]![ix]!, outer[iy]![ix]!, inner[iy]![ix]!, inner[iy + 1]![ix]!);
      if (neighborOff(iy, ix + 1)) wall(outer[iy]![ix + 1]!, outer[iy + 1]![ix + 1]!, inner[iy + 1]![ix + 1]!, inner[iy]![ix + 1]!);
    }
  }
  // Orient the outer shell away from the skull; walls and the inner sheet are wound with it.
  // A second pass only nudges a fully inverted shell (vote is dominated by the outer surface).
  if (insides.length > 0) faceOutward(surf, [center, ...insides.slice(0, 12)]);
  return surf;
}

export function sampleHead(metrics: FigureMetrics, dir: Vector3): Vector3 {
  const shaped = sculpt(dir.clone().normalize(), metrics.female);
  return new Vector3(
    metrics.headCenter.x + shaped.x,
    metrics.headCenter.y + shaped.y,
    metrics.headCenter.z + shaped.z,
  );
}
