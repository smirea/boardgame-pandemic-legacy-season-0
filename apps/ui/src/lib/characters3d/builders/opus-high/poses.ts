import type { BuilderOption } from "../../types.ts";

/**
 * Procedural pose library. Rotations are model-space Euler deltas (radians, YXZ order) applied about each bone's
 * pivot relative to the sculpted A-pose: +X pitches a bone's tip toward +Z when it points up, +Y turns toward the
 * character's left, +Z lifts the left arm. Right-side values are mirrored with `mirror`.
 */
export type Euler3 = readonly [number, number, number];

export const BONES = [
  "root", "hips", "spine", "chest", "neck", "head",
  "clavicle_L", "upperarm_L", "forearm_L", "hand_L", "fingers_L", "thumb_L",
  "clavicle_R", "upperarm_R", "forearm_R", "hand_R", "fingers_R", "thumb_R",
  "thigh_L", "shin_L", "foot_L", "toes_L",
  "thigh_R", "shin_R", "foot_R", "toes_R",
] as const;

export type BoneName = (typeof BONES)[number];

export type IkGoal = {
  arm: "L" | "R";
  /** `head` = canonical head frame (socket_eyes), `chest` = socket_scarf frame, `model` = figure root. */
  space: "head" | "chest" | "model";
  offset: readonly [number, number, number];
  /** Model-space direction the elbow bends toward. */
  pole: readonly [number, number, number];
  /** Forearm roll about its own axis after aiming (radians). */
  twist?: number;
  /** Direction (in `space`) the hand's fingers should point once the wrist is placed. */
  aim?: readonly [number, number, number];
  /** Hand roll about the aim direction (radians). */
  roll?: number;
  weight: number;
};

export type PoseSample = {
  rot: Partial<Record<BoneName, Euler3>>;
  hips?: readonly [number, number, number];
  ik?: readonly IkGoal[];
};

export type PoseContext = { t: number; female: boolean; hat: boolean };

export type PoseDef = BuilderOption & { sample: (ctx: PoseContext) => PoseSample };

export const mirror = (e: Euler3): Euler3 => [e[0], -e[1], -e[2]];

const TAU = Math.PI * 2;
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function both(rot: PoseSample["rot"], side: "L" | "R" | "both", bone: string, e: Euler3) {
  const r = rot as Record<string, Euler3>;
  if (side !== "R") r[`${bone}_L`] = e;
  if (side !== "L") r[`${bone}_R`] = mirror(e);
}

/** Relaxed arms hanging from the A-pose, fingers loosely curled. */
function relaxedArms(rot: PoseSample["rot"], side: "L" | "R" | "both", sway = 0) {
  both(rot, side, "upperarm", [-0.05 + sway, 0.04, -0.27]);
  both(rot, side, "forearm", [-0.2, 0.0, 0.02]);
  both(rot, side, "hand", [0.0, 0.05, 0.04]);
  both(rot, side, "fingers", [0, 0, -0.32]);
  both(rot, side, "thumb", [0, 0, -0.12]);
}

function breathing(t: number) {
  const breath = Math.sin((t * TAU) / 4.2);
  const sway = Math.sin((t * TAU) / 9.0);
  const rot: PoseSample["rot"] = {
    hips: [0, 0.03 * sway, 0.016 * sway],
    spine: [0.012 * breath, -0.02 * sway, -0.012 * sway],
    chest: [-0.02 * breath, -0.012 * sway, -0.006 * sway],
    neck: [0.03, 0.03 * Math.sin(t * 0.43), 0],
    head: [0.02 * Math.sin(t * 0.83), 0.07 * Math.sin(t * 0.31 + 1), 0.012 * sway],
    clavicle_L: [0, 0, 0.012 * breath],
    clavicle_R: [0, 0, -0.012 * breath],
    thigh_L: [-0.02, 0.02, 0.012 - 0.01 * sway],
    thigh_R: [-0.01, -0.02, -0.012 - 0.01 * sway],
    shin_L: [0.035 + 0.02 * Math.max(0, sway), 0, 0],
    shin_R: [0.02 + 0.02 * Math.max(0, -sway), 0, 0],
    foot_L: [-0.015, 0, 0],
    foot_R: [-0.01, 0, 0],
  };
  return { rot, hips: [0.012 * sway, -0.003 - 0.002 * Math.abs(sway), 0] as const, breath, sway };
}

const idle: PoseDef = {
  id: "idle",
  label: "Idle",
  description: "Breathing, weight shift and wandering gaze",
  sample: ({ t }) => {
    const b = breathing(t);
    relaxedArms(b.rot, "both", 0.015 * b.sway);
    return { rot: b.rot, hips: b.hips };
  },
};

const walk: PoseDef = {
  id: "walk",
  label: "Walk",
  description: "Brisk in-place street walk with counter-swing",
  sample: ({ t, female }) => {
    const ph = (t * TAU) / (female ? 1.0 : 1.08);
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const stride = female ? 0.3 : 0.36;
    const kneeL = 0.07 + 0.62 * Math.max(0, c) ** 1.4;
    const kneeR = 0.07 + 0.62 * Math.max(0, -c) ** 1.4;
    const thighL = -stride * s;
    const thighR = stride * s;
    const rot: PoseSample["rot"] = {
      hips: [0, 0.07 * s, 0.03 * c],
      spine: [0.04, -0.05 * s, -0.01 * c],
      chest: [0.0, -0.06 * s, 0],
      neck: [0.02, 0.06 * s, 0],
      head: [0.0, 0.04 * s, -0.02 * c],
      thigh_L: [thighL - 0.05, 0, 0.01],
      thigh_R: [thighR - 0.05, 0, -0.01],
      shin_L: [kneeL, 0, 0],
      shin_R: [kneeR, 0, 0],
      foot_L: [-0.4 * (thighL + kneeL) + 0.18 * Math.max(0, s), 0, 0],
      foot_R: [-0.4 * (thighR + kneeR) + 0.18 * Math.max(0, -s), 0, 0],
      toes_L: [-0.25 * Math.max(0, -s), 0, 0],
      toes_R: [-0.25 * Math.max(0, s), 0, 0],
    };
    relaxedArms(rot, "both");
    const armL = 0.3 * s;
    rot.upperarm_L = [-0.05 + armL, 0.04, -0.25];
    rot.upperarm_R = mirror([-0.05 - armL, 0.04, -0.25]);
    rot.forearm_L = [-0.25 - 0.22 * Math.max(0, -s), 0, 0];
    rot.forearm_R = mirror([-0.25 - 0.22 * Math.max(0, s), 0, 0]);
    return { rot, hips: [0.012 * s, 0.014 * Math.cos(2 * ph) - 0.012, 0] };
  },
};

const hatTip: PoseDef = {
  id: "hat-tip",
  label: "Hat tip",
  description: "Right hand rises to the brim (or brow) in a discreet greeting",
  sample: ({ t, hat }) => {
    const b = breathing(t);
    relaxedArms(b.rot, "both");
    const p = (t % 4.0) / 4.0;
    const e = smooth(0.04, 0.24, p) * (1 - smooth(0.66, 0.86, p));
    const nod = Math.sin(Math.min(1, Math.max(0, (p - 0.3) / 0.25)) * Math.PI);
    b.rot.head = [0.08 * e + 0.14 * nod * e, -0.12 * e, -0.04 * e];
    b.rot.neck = [0.03 + 0.04 * e, -0.06 * e, 0];
    b.rot.hand_R = mirror([-0.15 * e, -0.5 * e, 0.2 * e]);
    b.rot.fingers_R = mirror([0, 0, -0.32 - 0.5 * e]);
    b.rot.thumb_R = mirror([0, 0, -0.12 - 0.4 * e]);
    return {
      rot: b.rot,
      hips: b.hips,
      ik: [
        {
          arm: "R",
          space: "head",
          offset: hat ? [-0.118, -0.03, 0.06] : [-0.112, -0.055, 0.06],
          aim: [0.5, 0.5, 0.72],
          roll: -1.1,
          pole: [-1, -0.6, -0.4],
          twist: -0.5,
          weight: e,
        },
      ],
    };
  },
};

const checkWatch: PoseDef = {
  id: "check-watch",
  label: "Check watch",
  description: "Left wrist raised, glance down at the gold wristwatch",
  sample: ({ t }) => {
    const b = breathing(t);
    relaxedArms(b.rot, "R");
    const glance = 0.5 + 0.5 * Math.sin(t * 0.9);
    b.rot.neck = [0.2, 0.1, 0];
    b.rot.head = [0.22 + 0.04 * glance, 0.16, 0.06];
    b.rot.spine = [0.03, 0.04, 0];
    b.rot.hand_L = [0.0, 0.0, 0.18];
    b.rot.fingers_L = [0, 0, -0.45];
    b.rot.thumb_L = [0, 0, -0.2];
    return {
      rot: b.rot,
      hips: b.hips,
      ik: [{ arm: "L", space: "chest", offset: [0.02, -0.08, 0.27 + 0.005 * glance], pole: [1, -0.5, -0.35], twist: 1.85, weight: 1 }],
    };
  },
};

const collar: PoseDef = {
  id: "collar",
  label: "Turn up collar",
  description: "Both hands grip the coat collar against the cold",
  sample: ({ t }) => {
    const b = breathing(t);
    const shiver = Math.sin(t * 13) * 0.004;
    b.rot.spine = [0.07, 0, 0];
    b.rot.chest = [0.04 + shiver, 0, 0];
    b.rot.neck = [0.1, 0, 0];
    b.rot.head = [0.12, 0.05 * Math.sin(t * 0.4), 0];
    both(b.rot, "both", "clavicle", [0.04, 0, 0.13]);
    both(b.rot, "both", "hand", [0.2, 0, -0.1]);
    both(b.rot, "both", "fingers", [0, 0, -1.05]);
    both(b.rot, "both", "thumb", [0, 0, -0.55]);
    return {
      rot: b.rot,
      hips: b.hips,
      ik: [
        { arm: "L", space: "chest", offset: [0.105, -0.06, 0.05], aim: [-0.2, 1, -0.12], pole: [1, -1, -0.25], twist: 0.6, weight: 1 },
        { arm: "R", space: "chest", offset: [-0.105, -0.06, 0.05], aim: [0.2, 1, -0.12], pole: [-1, -1, -0.25], twist: -0.6, weight: 1 },
      ],
    };
  },
};

const tPose: PoseDef = {
  id: "t-pose",
  label: "T-pose",
  description: "Arms horizontal to inspect the rig and skin weights",
  sample: ({ t }) => {
    const breath = Math.sin((t * TAU) / 4.2);
    return {
      rot: {
        chest: [-0.01 * breath, 0, 0],
        upperarm_L: [0, 0, 1.13],
        upperarm_R: [0, 0, -1.13],
        forearm_L: [0.03, 0, 0.05],
        forearm_R: [0.03, 0, -0.05],
      },
    };
  },
};

export const POSES: readonly PoseDef[] = [idle, walk, hatTip, checkWatch, collar, tPose];

export function poseById(id: string): PoseDef {
  return POSES.find((p) => p.id === id) ?? idle;
}
