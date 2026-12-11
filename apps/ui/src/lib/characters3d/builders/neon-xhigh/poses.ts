import { Bone, Euler, Quaternion, Vector3, type Object3D } from "three";

export type PoseId = "idle" | "hat-tip" | "watch-check" | "walk" | "t-pose";

export type BoneRestState = {
  bone: Bone;
  restLocalQuat: Quaternion;
  restLocalPos: Vector3;
  parentWorldRestQuat: Quaternion;
  parentWorldRestInv: Quaternion;
};

export type RigPoseController = {
  bones: Map<string, BoneRestState>;
  currentCharQuats: Map<string, Quaternion>;
  currentHipOffset: Vector3;
  applyInstant: (pose: PoseId, elapsedSec: number, isFemale: boolean) => HatTipExtra;
  step: (deltaSec: number, elapsedSec: number, pose: PoseId, isFemale: boolean) => HatTipExtra;
};

export type HatTipExtra = {
  pitch: number;
  roll: number;
};

type EulerTriple = readonly [rx: number, ry: number, rz: number];

type PoseFrame = {
  hipOffset: readonly [x: number, y: number, z: number];
  rotations: Record<string, EulerTriple>;
  hatTip: HatTipExtra;
};

const ZERO: EulerTriple = [0, 0, 0];

/**
 * Captures exact bind-pose local & parent-world transforms for every `THREE.Bone`
 * so animations can be authored cleanly in intuitive character space (+Y up, +Z forward, +X left).
 */
export function createRigPoseController(rigRoot: Object3D): RigPoseController {
  rigRoot.updateMatrixWorld(true);
  const bones = new Map<string, BoneRestState>();
  const currentCharQuats = new Map<string, Quaternion>();

  const rootWorldInv = new Quaternion();
  rigRoot.getWorldQuaternion(rootWorldInv).invert();

  rigRoot.traverse((obj) => {
    if (!(obj instanceof Bone)) return;
    const parentWorldRestQuat = new Quaternion();
    if (obj.parent) {
      obj.parent.getWorldQuaternion(parentWorldRestQuat);
      parentWorldRestQuat.premultiply(rootWorldInv);
    }
    const parentWorldRestInv = parentWorldRestQuat.clone().invert();
    bones.set(obj.name, {
      bone: obj,
      restLocalQuat: obj.quaternion.clone(),
      restLocalPos: obj.position.clone(),
      parentWorldRestQuat,
      parentWorldRestInv,
    });
    currentCharQuats.set(obj.name, new Quaternion());
  });

  const currentHipOffset = new Vector3();
  const tempEuler = new Euler(0, 0, 0, "YXZ");
  const targetQuat = new Quaternion();
  const conjugated = new Quaternion();
  const targetHipVec = new Vector3();

  function writeBonesToSkeleton() {
    for (const [name, rest] of bones) {
      const charQ = currentCharQuats.get(name);
      if (!charQ) continue;
      // q_local = (P^-1 * R_char * P) * q_local_rest
      conjugated
        .copy(rest.parentWorldRestInv)
        .multiply(charQ)
        .multiply(rest.parentWorldRestQuat);
      rest.bone.quaternion.copy(conjugated).multiply(rest.restLocalQuat);

      if (name === "bone_hips") {
        // Transform character-space hip offset into bone_hips parent local space
        targetHipVec.copy(currentHipOffset).applyQuaternion(rest.parentWorldRestInv);
        rest.bone.position.copy(rest.restLocalPos).add(targetHipVec);
      }
    }
  }

  function applyPoseFrame(frame: PoseFrame, blendAlpha: number): HatTipExtra {
    targetHipVec.set(frame.hipOffset[0], frame.hipOffset[1], frame.hipOffset[2]);
    if (blendAlpha >= 0.999) {
      currentHipOffset.copy(targetHipVec);
    } else {
      currentHipOffset.lerp(targetHipVec, blendAlpha);
    }

    for (const name of bones.keys()) {
      const eulerVals = frame.rotations[name] ?? ZERO;
      tempEuler.set(eulerVals[0], eulerVals[1], eulerVals[2], "YXZ");
      targetQuat.setFromEuler(tempEuler);
      const cur = currentCharQuats.get(name)!;
      if (blendAlpha >= 0.999) {
        cur.copy(targetQuat);
      } else {
        cur.slerp(targetQuat, blendAlpha);
      }
    }

    writeBonesToSkeleton();
    return frame.hatTip;
  }

  return {
    bones,
    currentCharQuats,
    currentHipOffset,
    applyInstant(pose, elapsedSec, isFemale) {
      const frame = evaluatePose(pose, elapsedSec, isFemale);
      return applyPoseFrame(frame, 1.0);
    },
    step(deltaSec, elapsedSec, pose, isFemale) {
      const frame = evaluatePose(pose, elapsedSec, isFemale);
      const alpha = 1 - Math.exp(-Math.max(0.001, deltaSec) * 9.5);
      return applyPoseFrame(frame, alpha);
    },
  };
}

function evaluatePose(pose: PoseId, t: number, isFemale: boolean): PoseFrame {
  const breath = Math.sin(t * 1.85);
  const slowSway = Math.sin(t * 0.72);
  const glance = Math.sin(t * 0.52);

  switch (pose) {
    case "t-pose": {
      return {
        hipOffset: [0, 0, 0],
        rotations: {
          bone_clavicle_L: [0, 0, 0.08],
          bone_clavicle_R: [0, 0, -0.08],
          bone_upperarm_L: [0, 0, 1.18],
          bone_upperarm_R: [0, 0, -1.18],
          bone_forearm_L: [0, 0, 0.04],
          bone_forearm_R: [0, 0, -0.04],
          bone_scarf_tail_L: [0.02 * breath, 0, 0],
          bone_scarf_tail_R: [0.025 * breath, 0, 0],
        },
        hatTip: { pitch: 0, roll: 0 },
      };
    }

    case "hat-tip": {
      const tipPulse = 0.5 + 0.5 * Math.sin(t * 1.45 - 0.6);
      const reach = 0.85 + 0.15 * tipPulse;
      return {
        hipOffset: [0.012, -0.006, 0],
        rotations: {
          bone_hips: [0, 0.14, 0.03],
          bone_spine: [0.03 + 0.01 * breath, -0.04, -0.02],
          bone_chest: [0.04 + 0.015 * breath, -0.06, -0.02],
          bone_neck: [0.04, -0.06, 0.02],
          bone_head: [0.08 + 0.04 * tipPulse, -0.14, 0.05],

          // Natural human anatomy hat-tip: lift upper arm forward-out with slight inward shoulder roll, then flex elbow hinge!
          bone_clavicle_R: [-0.06, 0.08, -0.14 * reach],
          bone_upperarm_R: [-1.22 * reach, 0.42 * reach, -0.30 * reach],
          bone_forearm_R: [-1.52 * reach, 0.12, 0.08],
          bone_hand_R: [-0.10, 0.14, 0.06],

          // Left arm poised naturally by waist/coat pocket
          bone_clavicle_L: [0, 0, -0.04],
          bone_upperarm_L: [0.10, 0.04, -0.14],
          bone_forearm_L: [-0.46, 0.12, -0.14],
          bone_hand_L: [0, 0, -0.08],

          // Subtle contrapposto stance
          bone_thigh_L: [-0.04, 0.06, -0.03],
          bone_shin_L: [0.06, 0, 0],
          bone_foot_L: [-0.02, 0, 0.03],
          bone_thigh_R: [0.05, -0.06, 0.03],
          bone_shin_R: [0.02, 0, 0],
          bone_foot_R: [-0.04, 0, -0.03],

          bone_coat_tail_L: [-0.04, 0, 0.03],
          bone_coat_tail_R: [0.04, 0, -0.03],
          bone_scarf_tail_L: [-0.03 - 0.02 * breath, 0, 0.02 * slowSway],
          bone_scarf_tail_R: [-0.04 - 0.025 * breath, 0, -0.02 * slowSway],
        },
        hatTip: {
          pitch: 0.075 * tipPulse,
          roll: -0.045 * tipPulse,
        },
      };
    }

    case "watch-check": {
      const checkPulse = Math.sin(t * 1.15);
      return {
        hipOffset: [-0.010, -0.005, 0],
        rotations: {
          bone_hips: [0, -0.10, -0.02],
          bone_spine: [0.05 + 0.012 * breath, 0.05, 0.02],
          bone_chest: [0.06 + 0.014 * breath, 0.08, 0.01],
          bone_neck: [0.14, 0.08, -0.03],
          bone_head: [0.24 + 0.03 * checkPulse, 0.16, -0.05],

          // Left arm folds cleanly across upper torso displaying Gold Chronograph Watch!
          bone_clavicle_L: [-0.04, -0.10, 0.05],
          bone_upperarm_L: [-0.62, 0.24, -0.16],
          bone_forearm_L: [-1.18, -0.78, -0.52 + 0.04 * checkPulse],
          bone_hand_L: [-0.08, -0.10, 0.04],

          // Right arm poised quietly at side/slightly back
          bone_clavicle_R: [0.02, 0, 0.04],
          bone_upperarm_R: [0.14, -0.06, 0.22],
          bone_forearm_R: [-0.28, -0.06, 0.06],
          bone_hand_R: [0.04, 0, 0.05],

          bone_thigh_L: [-0.04, 0.04, 0.02],
          bone_shin_L: [0.06, 0, 0],
          bone_foot_L: [-0.02, 0, -0.02],
          bone_thigh_R: [0.04, -0.04, -0.02],
          bone_shin_R: [0.02, 0, 0],
          bone_foot_R: [-0.04, 0, 0.02],

          bone_coat_tail_L: [-0.02, 0, 0.02],
          bone_coat_tail_R: [0.03, 0, -0.02],
          bone_scarf_tail_L: [-0.05 - 0.02 * breath, 0, 0.015 * slowSway],
          bone_scarf_tail_R: [-0.06 - 0.025 * breath, 0, -0.015 * slowSway],
        },
        hatTip: { pitch: 0, roll: 0 },
      };
    }

    case "walk": {
      const w = t * 3.35;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const stride = isFemale ? 0.30 : 0.34;
      const kneeL = Math.max(0, 0.56 * (-c + 0.14));
      const kneeR = Math.max(0, 0.56 * (c + 0.14));
      const hipDrop = -0.024 * Math.abs(s);
      const armBase = isFemale ? 0.22 : 0.24;

      return {
        hipOffset: [0.014 * s, hipDrop, 0],
        rotations: {
          bone_hips: [0.03, 0.09 * s, 0.045 * s],
          bone_spine: [0.03, -0.06 * s, -0.03 * s],
          bone_chest: [0.03 + 0.012 * Math.cos(2 * w), -0.10 * s, -0.025 * s],
          bone_neck: [-0.02, 0.05 * s, 0.01 * s],
          bone_head: [-0.02, 0.05 * s + 0.04 * glance, 0],

          // Opposite arm swing
          bone_clavicle_L: [0, -0.04 * s, -0.04],
          bone_clavicle_R: [0, 0.04 * s, 0.04],
          bone_upperarm_L: [0.32 * s, 0, -armBase],
          bone_forearm_L: [-0.20 - 0.22 * Math.max(0, -s), 0, -0.04],
          bone_hand_L: [-0.04, 0, -0.06],

          bone_upperarm_R: [-0.32 * s, 0, armBase],
          bone_forearm_R: [-0.20 - 0.22 * Math.max(0, s), 0, 0.04],
          bone_hand_R: [-0.04, 0, 0.06],

          // Grounded rhythmic stride
          bone_thigh_L: [-stride * s, 0, 0.02],
          bone_shin_L: [kneeL, 0, 0],
          bone_foot_L: [0.14 * s - 0.26 * kneeL, 0, 0],
          bone_toe_L: [Math.max(0, 0.16 * s), 0, 0],

          bone_thigh_R: [stride * s, 0, -0.02],
          bone_shin_R: [kneeR, 0, 0],
          bone_foot_R: [-0.14 * s - 0.26 * kneeR, 0, 0],
          bone_toe_R: [Math.max(0, -0.16 * s), 0, 0],

          // Flowing coat skirt & scarf secondary motion!
          bone_coat_tail_L: [-0.16 * s + 0.04, 0, 0.06 + 0.04 * Math.abs(s)],
          bone_coat_tail_R: [0.16 * s + 0.04, 0, -0.06 - 0.04 * Math.abs(s)],
          bone_scarf_tail_L: [-0.06 + 0.05 * Math.sin(w - 0.7), 0, 0.07 * Math.cos(w - 0.5)],
          bone_scarf_tail_R: [-0.08 + 0.07 * Math.sin(w - 0.9), 0, -0.08 * Math.cos(w - 0.6)],
        },
        hatTip: { pitch: 0, roll: 0 },
      };
    }

    case "idle":
    default: {
      const armTuck = isFemale ? 0.24 : 0.26;
      return {
        hipOffset: [0.008 * slowSway, -0.004 + 0.003 * breath, 0],
        rotations: {
          bone_hips: [0, 0.05 + 0.03 * slowSway, 0.022 * slowSway],
          bone_spine: [0.015 + 0.012 * breath, -0.02, -0.014 * slowSway],
          bone_chest: [0.015 + 0.018 * breath, -0.03, -0.010 * slowSway],
          bone_neck: [-0.01, 0.04 * glance, 0.01 * slowSway],
          bone_head: [0.015 * breath, 0.10 * glance, 0.025 * Math.sin(t * 0.41)],

          bone_clavicle_L: [0, 0, -0.04 + 0.012 * breath],
          bone_clavicle_R: [0, 0, 0.04 - 0.012 * breath],
          bone_upperarm_L: [0.03 + 0.015 * slowSway, 0.04, -armTuck + 0.018 * breath],
          bone_forearm_L: [-0.20 - 0.03 * slowSway, 0.06, -0.04],
          bone_hand_L: [0.02, 0, -0.06],

          bone_upperarm_R: [-0.02 - 0.015 * slowSway, -0.04, armTuck - 0.018 * breath],
          bone_forearm_R: [-0.18 + 0.03 * slowSway, -0.06, 0.04],
          bone_hand_R: [0.02, 0, 0.06],

          bone_thigh_L: [-0.03, 0.04, -0.025 * slowSway],
          bone_shin_L: [0.04, 0, 0],
          bone_foot_L: [-0.01, 0, 0.02 * slowSway],

          bone_thigh_R: [0.02, -0.05, -0.02 * slowSway],
          bone_shin_R: [0.02, 0, 0],
          bone_foot_R: [-0.02, 0, 0.02 * slowSway],

          bone_coat_tail_L: [0.01 * breath, 0, 0.02 + 0.012 * slowSway],
          bone_coat_tail_R: [0.01 * breath, 0, -0.02 + 0.012 * slowSway],
          bone_scarf_tail_L: [-0.02 - 0.022 * breath, 0, 0.02 * slowSway],
          bone_scarf_tail_R: [-0.03 - 0.028 * breath, 0, -0.022 * slowSway],
        },
        hatTip: { pitch: 0, roll: 0 },
      };
    }
  }
}
