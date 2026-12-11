import type { CharacterGender } from "../../types.ts";

export type V3 = { readonly x: number; readonly y: number; readonly z: number };

export type FigureMetrics = {
  gender: CharacterGender;
  female: boolean;
  height: number;
  headCenter: V3;
  headRadius: V3;
  joints: {
    hips: V3;
    spine: V3;
    chest: V3;
    neck: V3;
    head: V3;
    headEnd: V3;
    shoulderL: V3;
    elbowL: V3;
    wristL: V3;
    handEndL: V3;
    shoulderR: V3;
    elbowR: V3;
    wristR: V3;
    handEndR: V3;
    hipL: V3;
    kneeL: V3;
    ankleL: V3;
    toeL: V3;
    hipR: V3;
    kneeR: V3;
    ankleR: V3;
    toeR: V3;
  };
  sockets: {
    hair: V3;
    hat: V3;
    glasses: V3;
    scarf: V3;
    jewelry1: V3;
    jewelry2: V3;
  };
  /** Brim plane of a bare head, used as the hat socket. */
  brimY: number;
};

const v = (x: number, y: number, z: number): V3 => ({ x, y, z });

export function figureMetrics(gender: CharacterGender): FigureMetrics {
  if (gender === "female") return femaleMetrics();
  return maleMetrics();
}

function maleMetrics(): FigureMetrics {
  const headCenter = v(0, 1.668, 0.005);
  const shoulderL = v(0.205, 1.43, 0.02);
  const shoulderR = v(-0.205, 1.43, 0.02);
  const elbowL = v(0.222, 1.125, 0.03);
  const elbowR = v(-0.222, 1.125, 0.03);
  const wristL = v(0.214, 0.855, 0.038);
  const wristR = v(-0.214, 0.855, 0.038);
  const hipL = v(0.1, 0.94, 0);
  const hipR = v(-0.1, 0.94, 0);
  const kneeL = v(0.108, 0.5, 0.012);
  const kneeR = v(-0.108, 0.5, 0.012);
  const ankleL = v(0.112, 0.088, 0.01);
  const ankleR = v(-0.112, 0.088, 0.01);
  return {
    gender: "male",
    female: false,
    height: 1.78,
    headCenter,
    headRadius: v(0.079, 0.112, 0.092),
    joints: {
      hips: v(0, 0.94, 0),
      spine: v(0, 1.1, 0.008),
      chest: v(0, 1.28, 0.016),
      neck: v(0, 1.45, 0.008),
      head: v(0, 1.545, -0.004),
      headEnd: v(0, 1.8, 0.01),
      shoulderL,
      elbowL,
      wristL,
      handEndL: v(wristL.x, wristL.y - 0.17, wristL.z + 0.02),
      shoulderR,
      elbowR,
      wristR,
      handEndR: v(wristR.x, wristR.y - 0.17, wristR.z + 0.02),
      hipL,
      kneeL,
      ankleL,
      toeL: v(ankleL.x, 0.03, 0.17),
      hipR,
      kneeR,
      ankleR,
      toeR: v(ankleR.x, 0.03, 0.17),
    },
    sockets: {
      hair: headCenter,
      hat: v(0, headCenter.y + 0.047, 0.008),
      glasses: v(0, headCenter.y + 0.006, 0.07),
      scarf: v(0, 1.46, 0.02),
      jewelry1: v(wristL.x + 0.052, wristL.y + 0.008, wristL.z + 0.012),
      jewelry2: v(0.06, 1.34, 0.172),
    },
    brimY: headCenter.y + 0.047,
  };
}

function femaleMetrics(): FigureMetrics {
  const headCenter = v(0, 1.578, 0.004);
  const shoulderL = v(0.168, 1.355, 0.016);
  const shoulderR = v(-0.168, 1.355, 0.016);
  const elbowL = v(0.182, 1.075, 0.026);
  const elbowR = v(-0.182, 1.075, 0.026);
  const wristL = v(0.176, 0.83, 0.032);
  const wristR = v(-0.176, 0.83, 0.032);
  const hipL = v(0.092, 0.9, 0);
  const hipR = v(-0.092, 0.9, 0);
  const kneeL = v(0.098, 0.49, 0.01);
  const kneeR = v(-0.098, 0.49, 0.01);
  const ankleL = v(0.1, 0.118, 0.008);
  const ankleR = v(-0.1, 0.118, 0.008);
  return {
    gender: "female",
    female: true,
    height: 1.68,
    headCenter,
    headRadius: v(0.074, 0.102, 0.086),
    joints: {
      hips: v(0, 0.9, 0),
      spine: v(0, 1.05, 0.008),
      chest: v(0, 1.22, 0.02),
      neck: v(0, 1.385, 0.006),
      head: v(0, 1.47, -0.004),
      headEnd: v(0, 1.7, 0.008),
      shoulderL,
      elbowL,
      wristL,
      handEndL: v(wristL.x, wristL.y - 0.155, wristL.z + 0.018),
      shoulderR,
      elbowR,
      wristR,
      handEndR: v(wristR.x, wristR.y - 0.155, wristR.z + 0.018),
      hipL,
      kneeL,
      ankleL,
      toeL: v(ankleL.x, 0.045, 0.155),
      hipR,
      kneeR,
      ankleR,
      toeR: v(ankleR.x, 0.045, 0.155),
    },
    sockets: {
      hair: headCenter,
      hat: v(0, headCenter.y + 0.043, 0.006),
      glasses: v(0, headCenter.y + 0.004, 0.064),
      scarf: v(0, 1.39, 0.018),
      jewelry1: v(wristL.x + 0.046, wristL.y + 0.008, wristL.z + 0.01),
      jewelry2: v(0.05, 1.26, 0.165),
    },
    brimY: headCenter.y + 0.043,
  };
}

export function dist(a: V3, b: V3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.hypot(dx, dy, dz);
}
