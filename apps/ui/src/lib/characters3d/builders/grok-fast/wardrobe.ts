import { Matrix4, Vector3 } from "three";
import {
  Surf,
  cuboid,
  disc,
  ellipticalBand,
  ellipsoid,
  loft,
  mergeSurfs,
  ribbon,
  transformed,
  tube,
  type RibbonPath,
  type TubeSample,
} from "./geom.ts";
import type { FigureMetrics } from "./metrics.ts";
import { sampleHead } from "./sculpt.ts";

const up = new Vector3(0, 1, 0);

function place(surf: Surf, matrix: Matrix4): Surf {
  return transformed(surf, matrix);
}

export function eyeSurfaces(m: FigureMetrics, side: 1 | -1): {
  sclera: Surf;
  iris: Surf;
  pupil: Surf;
  glint: Surf;
  lid: Surf;
  lash: Surf;
} {
  const dir = new Vector3(side * 0.2, 0.06, 0.62).normalize();
  const surface = sampleHead(m, dir);
  const center = surface.clone().lerp(new Vector3(m.headCenter.x, m.headCenter.y, m.headCenter.z), 0.16);
  const radius = m.female ? 0.0112 : 0.0122;
  const forward = new Vector3(0, 0, 1);
  const sclera = place(ellipsoid(radius, radius * 0.92, radius * 0.78, 14, 16), new Matrix4().makeTranslation(center.x, center.y, center.z));
  const irisCenter = center.clone().addScaledVector(forward, radius * 0.55);
  const iris = place(
    ellipsoid(radius * 0.48, radius * 0.48, radius * 0.22, 12, 14),
    new Matrix4().makeTranslation(irisCenter.x, irisCenter.y, irisCenter.z),
  );
  const pupilCenter = center.clone().addScaledVector(forward, radius * 0.72);
  const pupil = place(
    ellipsoid(radius * 0.22, radius * 0.22, radius * 0.12, 8, 10),
    new Matrix4().makeTranslation(pupilCenter.x, pupilCenter.y, pupilCenter.z),
  );
  const catchCenter = center.clone().add(new Vector3(radius * 0.18, radius * 0.22, radius * 0.78));
  const glint = place(
    ellipsoid(0.0016, 0.0016, 0.0012, 6, 8),
    new Matrix4().makeTranslation(catchCenter.x, catchCenter.y, catchCenter.z),
  );
  const lid = eyelid(center, radius, m.female);
  const lash = lashLine(center, radius, side, m.female);
  return { sclera, iris, pupil, glint, lid, lash };
}

function eyelid(center: Vector3, radius: number, female: boolean): Surf {
  const surf = new Surf();
  const cols = 12;
  const rows = 5;
  const ids: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: number[] = [];
    const v = j / rows;
    const pitch = 0.02 + v * (female ? 0.95 : 0.82);
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const yaw = (u - 0.5) * 1.25;
      const x = Math.sin(yaw) * Math.cos(pitch * 0.85);
      const y = Math.sin(pitch);
      const z = Math.cos(yaw) * Math.cos(pitch * 0.35);
      const dir = new Vector3(x, y, z).normalize();
      const p = center.clone().addScaledVector(dir, radius * (1.08 + v * 0.04));
      row.push(surf.vertex(p.x, p.y, p.z, u, v, 1, 0.96, 0.94));
    }
    ids.push(row);
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = ids[j]![i]!;
      const b = ids[j]![i + 1]!;
      const c = ids[j + 1]![i + 1]!;
      const d = ids[j + 1]![i]!;
      surf.tri(a, b, d);
      surf.tri(b, c, d);
    }
  }
  return surf;
}

function lashLine(center: Vector3, radius: number, side: number, female: boolean): Surf {
  const samples: TubeSample[] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const yaw = (u - 0.5) * 1.15;
    const pitch = 0.08;
    const dir = new Vector3(Math.sin(yaw), Math.sin(pitch), Math.cos(yaw) * 0.92).normalize();
    samples.push({
      p: center.clone().addScaledVector(dir, radius * 1.12).add(new Vector3(0, -0.001, 0.001)),
      rx: (female ? 0.0016 : 0.0013) * (0.7 + Math.sin(u * Math.PI) * 0.5),
      rz: female ? 0.0024 : 0.0018,
    });
  }
  void side;
  return tube(samples, 5, true);
}

export function browSurface(m: FigureMetrics, side: 1 | -1): Surf {
  const path: RibbonPath[] = [];
  const steps = 7;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ux = side * (0.07 + t * 0.24);
    const arch = Math.sin(t * Math.PI) * (m.female ? 0.045 : 0.012);
    const uy = (m.female ? 0.2 : 0.175) + arch - t * (m.female ? 0.01 : 0.02);
    const dir = new Vector3(ux, uy, 0.72).normalize();
    const p = sampleHead(m, dir).addScaledVector(dir, 0.0035);
    const width = (m.female ? 0.0032 : 0.0042) * (0.55 + Math.sin(t * Math.PI) * 0.7);
    path.push({ p, halfWidth: width, halfThick: 0.0016 });
  }
  return ribbon(path, up);
}

export function mustacheSurface(m: FigureMetrics): Surf {
  const path: RibbonPath[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const x = (t - 0.5) * 0.05;
    const y = -0.012 * Math.sin(t * Math.PI);
    const dir = new Vector3(x * 4, -0.3 + y, 0.7).normalize();
    const p = sampleHead(m, dir).addScaledVector(dir, 0.002);
    path.push({ p, halfWidth: 0.0045 * (0.4 + Math.sin(t * Math.PI)), halfThick: 0.0018 });
  }
  return ribbon(path, up);
}

export function fedoraSurface(m: FigureMetrics): { crown: Surf; brim: Surf; band: Surf } {
  const socket = m.sockets.hat;
  const brimY = socket.y;
  const rx = m.headRadius.x + 0.03;
  const rz = m.headRadius.z + 0.028;
  const top = m.headCenter.y + m.headRadius.y + 0.018;
  const crownH = Math.max(0.072, top - brimY);
  const crown = loft(
    [
      { y: brimY, x: socket.x, z: socket.z, rx, rz },
      { y: brimY + crownH * 0.28, x: socket.x, z: socket.z, rx: rx * 0.98, rz: rz * 0.98 },
      { y: brimY + crownH * 0.6, x: socket.x, z: socket.z - 0.004, rx: rx * 0.7, rz: rz * 0.76 },
      { y: brimY + crownH * 0.86, x: socket.x, z: socket.z, rx: rx * 0.34, rz: rz * 0.38 },
      { y: brimY + crownH, x: socket.x, z: socket.z, rx: 0.004, rz: 0.004 },
    ],
    36,
  );
  const brim = hatBrim(socket.x, brimY, socket.z, rx * 0.96, rz * 0.96, rx + 0.068, rz + 0.09);
  const band = ellipticalBand(rx * 0.98, rz * 0.98, 0.0065, 0, 36, 8);
  band.translate(socket.x, brimY + 0.012, socket.z);
  return { crown, brim, band };
}

function hatBrim(cx: number, cy: number, cz: number, innerX: number, innerZ: number, outerX: number, outerZ: number): Surf {
  const surf = new Surf();
  const rings = 5;
  const segments = 40;
  const rows: number[][] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const rx = innerX + (outerX - innerX) * t;
    const rz = innerZ + (outerZ - innerZ) * t;
    const row: number[] = [];
    for (let j = 0; j <= segments; j++) {
      const phi = (j / segments) * Math.PI * 2;
      const x = cx - Math.cos(phi) * rx;
      const z = cz + Math.sin(phi) * rz;
      const front = Math.max(0, Math.sin(phi));
      const side = Math.abs(Math.cos(phi));
      const y = cy - t * t * 0.016 - front * t * 0.014 + side * t * 0.006;
      row.push(surf.vertex(x, y, z, j / segments, t));
    }
    rows.push(row);
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = rows[i]![j]!;
      const b = rows[i]![j + 1]!;
      const c = rows[i + 1]![j + 1]!;
      const d = rows[i + 1]![j]!;
      surf.tri(a, d, b);
      surf.tri(b, d, c);
    }
  }
  return surf;
}

export function ushankaSurface(m: FigureMetrics): { crown: Surf; fur: Surf; flaps: Surf } {
  const center = m.headCenter;
  const bandY = center.y + m.headRadius.y * 0.18;
  const top = center.y + m.headRadius.y + 0.028;
  const rx = m.headRadius.x + 0.038;
  const rz = m.headRadius.z + 0.034;
  const crown = loft(
    [
      { y: bandY - 0.008, x: center.x, z: center.z, rx, rz },
      { y: (bandY + top) * 0.5, x: center.x, z: center.z + 0.004, rx: rx * 0.96, rz: rz * 0.96 },
      { y: top - 0.012, x: center.x, z: center.z, rx: rx * 0.62, rz: rz * 0.64 },
      { y: top, x: center.x, z: center.z, rx: 0.006, rz: 0.006 },
    ],
    32,
  );
  const fur = ellipticalBand(rx, rz, 0.014, 0, 28, 8);
  fur.translate(center.x, bandY, center.z);
  const flaps = mergeSurfs([earFlap(m, 1, bandY), earFlap(m, -1, bandY)]);
  return { crown, fur, flaps };
}

function earFlap(m: FigureMetrics, side: 1 | -1, top: number): Surf {
  const center = m.headCenter;
  const drop = m.headRadius.y * 1.15;
  const surf = new Surf();
  const cols = 7;
  const rows = 9;
  const ids: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: number[] = [];
    const v = j / rows;
    const bow = Math.sin(v * Math.PI);
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const x = side * (m.headRadius.x + 0.02 + bow * 0.014) + (u - 0.5) * (0.072 - v * 0.02);
      const y = top - v * drop;
      const z = center.z - 0.008 - v * 0.02 + (u - 0.5) * 0.012;
      row.push(surf.vertex(x, y, z, u, v));
    }
    ids.push(row);
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = ids[j]![i]!;
      const b = ids[j]![i + 1]!;
      const c = ids[j + 1]![i + 1]!;
      const d = ids[j + 1]![i]!;
      surf.tri(a, b, d);
      surf.tri(b, c, d);
    }
  }
  return surf;
}

export function scarfSurface(m: FigureMetrics): { wrap: Surf; fringe: Surf } {
  const y0 = m.joints.neck.y + 0.005;
  const rx = m.female ? 0.078 : 0.088;
  const rz = m.female ? 0.068 : 0.076;
  const path: RibbonPath[] = [];
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * 1.12 - 0.6;
    path.push({
      p: new Vector3(Math.cos(t) * rx, y0 + Math.sin(t * 2) * 0.01 - i * 0.0008, Math.sin(t) * rz + 0.008),
      halfWidth: 0.032,
      halfThick: 0.005,
    });
  }
  const last = path[path.length - 1]!.p;
  for (let i = 1; i <= 14; i++) {
    const u = i / 14;
    path.push({
      p: new Vector3(last.x + u * 0.02, last.y - u * 0.2 - u * u * 0.04, last.z + 0.03 + Math.sin(u * 1.4) * 0.015),
      halfWidth: 0.03,
      halfThick: 0.0045,
    });
  }
  const wrap = ribbon(path, up);
  const end = path[path.length - 1]!.p;
  const fringe = mergeSurfs(
    [0, 1, 2, 3, 4].map((i) =>
      cuboid(end.x - 0.02 + i * 0.01, end.y - 0.03, end.z, 0.004, 0.04, 0.004),
    ),
  );
  return { wrap, fringe };
}

export function watchSurface(m: FigureMetrics): { metal: Surf; face: Surf; strap: Surf } {
  const at = m.sockets.jewelry1;
  const caseMesh = place(ellipsoid(0.008, 0.014, 0.014, 12, 16), new Matrix4().makeTranslation(at.x, at.y, at.z));
  const face = place(
    disc(0.01, 18),
    new Matrix4().makeTranslation(at.x + 0.008, at.y, at.z).multiply(new Matrix4().makeRotationY(Math.PI / 2)),
  );
  const hand = cuboid(at.x + 0.0095, at.y + 0.003, at.z, 0.001, 0.008, 0.001);
  const strap = place(
    ellipticalBand(0.012, 0.016, 0.0032, 0, 16, 6),
    new Matrix4().makeTranslation(at.x - 0.006, at.y, at.z).multiply(new Matrix4().makeRotationZ(Math.PI / 2)),
  );
  const crown = cuboid(at.x, at.y + 0.016, at.z, 0.004, 0.004, 0.004);
  return { metal: mergeSurfs([caseMesh, crown]), face: mergeSurfs([face, hand]), strap };
}

export function pinSurface(m: FigureMetrics): Surf {
  const at = m.sockets.jewelry2;
  const discMesh = place(disc(0.009, 16), new Matrix4().makeTranslation(at.x, at.y, at.z));
  const boss = place(disc(0.004, 12), new Matrix4().makeTranslation(at.x, at.y, at.z + 0.002));
  return mergeSurfs([discMesh, boss]);
}

export function spectaclesSurface(m: FigureMetrics): { frame: Surf; lenses: Surf } {
  return glasses(m, false);
}

export function shadesSurface(m: FigureMetrics): { frame: Surf; lenses: Surf } {
  return glasses(m, true);
}

function glasses(m: FigureMetrics, shades: boolean): { frame: Surf; lenses: Surf } {
  const bridge = sampleHead(m, new Vector3(0, 0.02, 0.85));
  const eyeY = bridge.y;
  const eyeZ = bridge.z + 0.012;
  const spread = m.female ? 0.03 : 0.032;
  const radius = shades ? 0.02 : 0.018;
  const frame: Surf[] = [];
  const lenses: Surf[] = [];
  for (const side of [1, -1] as const) {
    const ring = ellipticalBand(radius, radius * (shades ? 0.78 : 0.92), shades ? 0.0024 : 0.002, 0, 18, 6);
    frame.push(
      place(
        ring,
        new Matrix4()
          .makeTranslation(side * spread, eyeY, eyeZ)
          .multiply(new Matrix4().makeRotationX(Math.PI / 2)),
      ),
    );
    lenses.push(
      place(disc(radius * (shades ? 0.86 : 0.78), 16), new Matrix4().makeTranslation(side * spread, eyeY, eyeZ + 0.001)),
    );
    frame.push(cuboid(side * (spread + radius), eyeY, eyeZ - 0.04, 0.003, 0.003, 0.07));
  }
  frame.push(cuboid(0, eyeY + (shades ? 0.004 : 0), eyeZ, Math.max(0.01, spread * 2 - radius), shades ? 0.004 : 0.003, 0.003));
  return { frame: mergeSurfs(frame), lenses: mergeSurfs(lenses) };
}
