import { Quaternion, Vector3 } from "three";
import type { ArmRig, Figure } from "./rig.ts";

export type PoseId = "idle" | "brim" | "watch" | "collar" | "patrol";

const REST = new Vector3(0, -1, 0);
const parentQ = new Quaternion();
const invParent = new Quaternion();
const shoulderWorld = new Vector3();
const localTarget = new Vector3();
const localPole = new Vector3();
const direction = new Vector3();
const plane = new Vector3();
const upperDir = new Vector3();
const lowerDir = new Vector3();
const shoulderQuat = new Quaternion();
const forearmQuat = new Quaternion();
const target = new Vector3();
const pole = new Vector3();

function smoother(edge0: number, edge1: number, x: number): number {
  const span = edge1 - edge0;
  const t = span === 0 ? 0 : Math.min(1, Math.max(0, (x - edge0) / span));
  return t * t * (3 - 2 * t);
}

export function poseId(id: string): PoseId {
  switch (id) {
    case "idle":
    case "brim":
    case "watch":
    case "collar":
    case "patrol":
      return id;
    default:
      return "idle";
  }
}

function solve(arm: ArmRig, goal: Vector3, bend: Vector3) {
  arm.clavicle.updateWorldMatrix(true, false);
  arm.clavicle.getWorldQuaternion(parentQ);
  invParent.copy(parentQ).invert();
  arm.shoulder.getWorldPosition(shoulderWorld);
  localTarget.copy(goal).sub(shoulderWorld).applyQuaternion(invParent);
  localPole.copy(bend).applyQuaternion(invParent);

  const upperLen = arm.upperLength;
  const lowerLen = arm.lowerLength;
  let distance = localTarget.length();
  if (distance < 1e-5) {
    localTarget.copy(REST);
    distance = 1;
  }
  const maxReach = upperLen + lowerLen - 0.001;
  const minReach = Math.abs(upperLen - lowerLen) + 0.001;
  distance = Math.min(maxReach, Math.max(minReach, distance));
  direction.copy(localTarget).multiplyScalar(1 / localTarget.length());

  const along = (upperLen * upperLen - lowerLen * lowerLen + distance * distance) / (2 * distance);
  const bendLen = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  plane.copy(localPole).addScaledVector(direction, -localPole.dot(direction));
  if (plane.lengthSq() < 1e-8) plane.set(arm.side, 0, -0.25);
  plane.normalize();
  upperDir.copy(direction).multiplyScalar(along).addScaledVector(plane, bendLen);
  lowerDir.copy(direction).multiplyScalar(distance).sub(upperDir).normalize();
  upperDir.normalize();

  shoulderQuat.setFromUnitVectors(arm.upperRest, upperDir);
  forearmQuat.setFromUnitVectors(arm.lowerRest, lowerDir);
  arm.shoulder.quaternion.copy(shoulderQuat);
  arm.elbow.quaternion.copy(shoulderQuat).invert().multiply(forearmQuat);
  arm.wrist.rotation.set(0.15, arm.side * -0.2, arm.side * 0.1);
}

function relax(figure: Figure, seconds: number) {
  const breath = Math.sin(seconds * 1.5);
  for (const arm of figure.arms) {
    const side = arm.side;
    arm.clavicle.rotation.set(0, 0, side * 0.03);
    arm.shoulder.rotation.set(Math.sin(seconds * 1.1) * 0.03, 0, side * 0.05);
    arm.elbow.rotation.set(-0.2 + breath * 0.02, side * 0.04, side * -0.03);
    arm.wrist.rotation.set(0.08, 0, side * 0.06);
  }
}

function plant(figure: Figure) {
  figure.thighL.rotation.set(0, 0, 0);
  figure.thighR.rotation.set(0, 0, 0);
  figure.kneeL.rotation.set(0, 0, 0);
  figure.kneeR.rotation.set(0, 0, 0);
  figure.footL.rotation.set(0, 0, 0);
  figure.footR.rotation.set(0, 0, 0);
}

function levelFoot(thigh: Figure["thighL"], knee: Figure["kneeL"], foot: Figure["footL"]) {
  foot.rotation.x = -(thigh.rotation.x + knee.rotation.x);
}

export function createAnimator(figure: Figure) {
  const previous = figure.bones.map(() => new Quaternion());
  let pose: PoseId = "idle";
  let transition: number | null = null;
  let posed = false;

  function sample(next: PoseId, seconds: number) {
    const breath = Math.sin(seconds * 1.6);
    const sway = Math.sin(seconds * 0.85);
    figure.spine.rotation.set(0.015 + breath * 0.012, sway * 0.035, sway * 0.02);
    figure.chest.rotation.set(breath * 0.02, 0, -sway * 0.012);
    figure.neck.rotation.set(0.02 + breath * 0.01, sway * 0.04, 0);
    figure.head.rotation.set(-0.06 + breath * 0.012, sway * 0.06, 0);
    figure.scarfTail.rotation.set(Math.sin(seconds * 2.1) * 0.22, 0, Math.sin(seconds * 1.6) * 0.14);
    plant(figure);
    relax(figure, seconds);

    const right = figure.arms[1];
    const left = figure.arms[0];
    switch (next) {
      case "idle":
        break;
      case "brim":
        figure.chest.rotation.y = -0.12;
        figure.neck.rotation.y = -0.18;
        figure.head.rotation.set(0.08, -0.35, 0.04);
        figure.root.updateMatrixWorld(true);
        figure.hatSocket.getWorldPosition(target);
        target.x -= 0.1;
        target.y -= 0.02;
        target.z += 0.07;
        pole.set(-1, -0.35, -0.15);
        solve(right, target, pole);
        right.wrist.rotation.set(0.9, -0.45, -0.35);
        break;
      case "watch":
        figure.chest.rotation.x = 0.06;
        figure.head.rotation.set(0.55, 0.42, 0.08);
        figure.root.updateMatrixWorld(true);
        figure.chest.getWorldPosition(target);
        target.x += 0.02;
        target.y += 0.02;
        target.z += 0.2;
        pole.set(1, -0.45, 0.15);
        solve(left, target, pole);
        left.wrist.rotation.set(-0.4, 0.8, 0.35);
        break;
      case "collar":
        figure.chest.rotation.y = 0.1;
        figure.head.rotation.set(-0.12, 0.28, -0.04);
        figure.root.updateMatrixWorld(true);
        figure.neck.getWorldPosition(target);
        target.x += 0.04;
        target.y -= 0.02;
        target.z += 0.12;
        pole.set(-0.7, -0.4, 0.2);
        solve(right, target, pole);
        right.wrist.rotation.set(0.55, -0.2, -0.45);
        break;
      case "patrol": {
        const step = Math.sin(seconds * 4.2);
        const liftL = Math.max(0, step);
        const liftR = Math.max(0, -step);
        figure.spine.rotation.y = step * 0.08;
        figure.spine.rotation.z = step * 0.04;
        figure.thighL.rotation.x = -0.48 * liftL;
        figure.kneeL.rotation.x = 0.72 * liftL;
        figure.thighR.rotation.x = -0.48 * liftR;
        figure.kneeR.rotation.x = 0.72 * liftR;
        levelFoot(figure.thighL, figure.kneeL, figure.footL);
        levelFoot(figure.thighR, figure.kneeR, figure.footR);
        left.shoulder.rotation.x = step * 0.35;
        right.shoulder.rotation.x = -step * 0.35;
        left.elbow.rotation.x = -0.25 - liftR * 0.2;
        right.elbow.rotation.x = -0.25 - liftL * 0.2;
        break;
      }
      default: {
        const exhaustive: never = next;
        return exhaustive;
      }
    }
  }

  return {
    apply(nextPose: string, instant: boolean) {
      const next = poseId(nextPose);
      if (posed && next === pose && !instant) return;
      figure.bones.forEach((bone, index) => previous[index]!.copy(bone.quaternion));
      pose = next;
      posed = true;
      transition = instant ? null : 0;
      if (instant) sample(pose, 0);
    },
    update(delta: number, seconds: number) {
      sample(pose, seconds);
      if (transition === null) return;
      transition += delta;
      const blend = smoother(0, 0.32, transition);
      figure.bones.forEach((bone, index) => {
        bone.quaternion.slerp(previous[index]!, 1 - blend);
      });
      if (blend >= 1) transition = null;
    },
  };
}
