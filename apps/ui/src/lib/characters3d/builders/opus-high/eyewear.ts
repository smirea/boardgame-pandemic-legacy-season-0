import {
  BufferGeometry,
  CatmullRomCurve3,
  Group,
  Mesh,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import type { EyewearId, Wardrobe } from "./looks.ts";

/**
 * 1962 eyewear built procedurally in the canonical head frame of the GLB sculpt (origin between the ears at eye
 * level, metres, +Z forward). `socket_eyes` carries the per-gender head scale, so one build fits both operatives.
 */
const EYE_X = 0.0315;

type Spec = {
  center: [number, number];
  outline: (t: number) => [number, number];
  z0: number;
  upperRim: number;
  lowerRim: number;
  upperMat: string;
  lowerMat: string;
  lensMat: string;
  temple: number;
  templeMat: string;
  doubleBridge: boolean;
};

const SPECS: Record<Exclude<EyewearId, "none">, Spec> = {
  browline: {
    center: [EYE_X, 0.0055],
    outline: (t) => {
      const c = Math.cos(t);
      const s = Math.sin(t);
      const n = s > 0 ? 3.4 : 2.4;
      const x = 0.0245 * Math.sign(c) * Math.abs(c) ** (2 / n);
      const y = (s > 0 ? 0.0165 : 0.018) * Math.sign(s) * Math.abs(s) ** (2 / n);
      return [x, y];
    },
    z0: 0.0995,
    upperRim: 0.0026,
    lowerRim: 0.00075,
    upperMat: "frame_acetate",
    lowerMat: "frame_metal",
    lensMat: "lens_clear",
    temple: 0.0015,
    templeMat: "frame_acetate",
    doubleBridge: false,
  },
  aviators: {
    center: [EYE_X + 0.0015, 0.0015],
    outline: (t) => {
      const c = Math.cos(t);
      const s = Math.sin(t);
      const x = 0.0272 * c;
      const droop = s < 0 ? 0.0085 * -s * (0.45 + 0.55 * Math.max(c, 0)) : 0;
      return [x, 0.0195 * s - droop + (s > 0 ? 0.002 * c : 0)];
    },
    z0: 0.1005,
    upperRim: 0.00085,
    lowerRim: 0.00085,
    upperMat: "frame_metal",
    lowerMat: "frame_metal",
    lensMat: "lens_shade",
    temple: 0.00095,
    templeMat: "frame_metal",
    doubleBridge: true,
  },
};

function lensZ(spec: Spec, x: number, y: number): number {
  const dx = Math.abs(x) - spec.center[0];
  return spec.z0 - 1.5 * dx * dx - 0.5 * (y - spec.center[1]) ** 2 - 0.12 * Math.max(dx, 0);
}

function rimPoint(spec: Spec, side: number, t: number): Vector3 {
  const [ox, oy] = spec.outline(t);
  const x = side * (spec.center[0] + ox);
  const y = spec.center[1] + oy;
  return new Vector3(x, y, lensZ(spec, x, y));
}

function rimPoints(spec: Spec, side: number, from: number, to: number, steps: number): Vector3[] {
  return Array.from({ length: steps + 1 }, (_, i) => rimPoint(spec, side, from + ((to - from) * i) / steps));
}

export function buildEyewear(kind: Exclude<EyewearId, "none">, wardrobe: Wardrobe): { group: Group; geometries: BufferGeometry[] } {
  const spec = SPECS[kind];
  const group = new Group();
  group.name = `eyewear_${kind}`;
  const geometries: BufferGeometry[] = [];
  const add = (geo: BufferGeometry, mat: string) => {
    geometries.push(geo);
    const mesh = new Mesh(geo, wardrobe.material(mat));
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const tube = (pts: Vector3[], radius: number, mat: string, closed = false) =>
    add(new TubeGeometry(new CatmullRomCurve3(pts, closed, "centripetal"), Math.max(24, pts.length * 3), radius, 8, closed), mat);

  for (const side of [1, -1]) {
    tube(rimPoints(spec, side, 0, Math.PI, 40), spec.upperRim, spec.upperMat);
    tube(rimPoints(spec, side, Math.PI, Math.PI * 2, 40), spec.lowerRim, spec.lowerMat);
    const outline: Vector2[] = [];
    for (let i = 0; i < 64; i++) {
      const [ox, oy] = spec.outline((i / 64) * Math.PI * 2);
      outline.push(new Vector2(side * (spec.center[0] + ox), spec.center[1] + oy));
    }
    const lensGeo = new ShapeGeometry(new Shape(outline), 6);
    const pos = lensGeo.getAttribute("position");
    for (let i = 0; i < pos.count; i++) pos.setZ(i, lensZ(spec, pos.getX(i), pos.getY(i)) - 0.0004);
    lensGeo.computeVertexNormals();
    const lens = add(lensGeo, spec.lensMat);
    lens.castShadow = false;
    lens.renderOrder = 2;

    const hinge = rimPoint(spec, side, 0.05);
    const hx = hinge.x + side * 0.002;
    tube(
      [
        new Vector3(hx, hinge.y + 0.002, hinge.z - 0.002),
        new Vector3(side * 0.066, 0.0165, 0.07),
        new Vector3(side * 0.0735, 0.0195, 0.025),
        new Vector3(side * 0.0755, 0.0185, -0.004),
        new Vector3(side * 0.0735, 0.009, -0.02),
        new Vector3(side * 0.069, -0.008, -0.031),
      ],
      spec.temple,
      spec.templeMat,
    );
    if (kind === "aviators") {
      const pad = new SphereGeometry(0.0028, 10, 8);
      pad.scale(0.6, 1, 0.4);
      const m = add(pad, "lens_clear");
      m.position.set(side * 0.0098, -0.004, 0.0935);
    }
  }
  const inner = rimPoint(spec, 1, Math.PI * 0.92);
  tube(
    [new Vector3(-inner.x, inner.y, inner.z), new Vector3(0, inner.y + 0.0035, inner.z + 0.0015), new Vector3(inner.x, inner.y, inner.z)],
    spec.upperRim * 0.6 + 0.0004,
    spec.upperMat,
  );
  if (spec.doubleBridge) {
    const top = rimPoint(spec, 1, Math.PI * 0.62);
    tube([new Vector3(-top.x, top.y, top.z), new Vector3(0, top.y + 0.0012, top.z + 0.001), new Vector3(top.x, top.y, top.z)], 0.0008, "frame_metal");
  }
  return { group, geometries };
}
