import { Euler, Quaternion, Vector3 } from "three";
import { clamp, smooth } from "./geometry.ts";
import type { Rig } from "./rig.ts";

export function createAnimator(rig: Rig) {
  const direction = new Vector3();
  const plane = new Vector3();
  const upperDirection = new Vector3();
  const lowerDirection = new Vector3();
  const shoulderRotation = new Quaternion();
  const forearmRotation = new Quaternion();
  const handRotation = new Quaternion();
  const wristTwist = new Quaternion();
  const euler = new Euler();
  const restAxis = new Vector3(0, -1, 0);
  const previous = rig.bones.map(() => new Quaternion());
  let pose = "";
  let transition: number | null = null;
  let poseSelectedAt = 0;

  function solve(
    arm: Rig["solvers"][number], target: Vector3, pole: Vector3, fingers?: Vector3, roll = 0,
  ) {
    direction.subVectors(target, arm.start);
    const distance = clamp(direction.length(), 0.065, arm.upperLength + arm.lowerLength - 0.001);
    direction.normalize();
    const along = (arm.upperLength ** 2 - arm.lowerLength ** 2 + distance ** 2) / (2 * distance);
    const bend = Math.sqrt(Math.max(0, arm.upperLength ** 2 - along ** 2));
    plane.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize();
    upperDirection.copy(direction).multiplyScalar(along).addScaledVector(plane, bend);
    lowerDirection.copy(direction).multiplyScalar(distance).sub(upperDirection).normalize();
    upperDirection.normalize();
    shoulderRotation.setFromUnitVectors(arm.upperDirection, upperDirection);
    forearmRotation.setFromUnitVectors(arm.lowerDirection, lowerDirection);
    arm.shoulder.quaternion.copy(shoulderRotation);
    arm.elbow.quaternion.copy(shoulderRotation).invert().multiply(forearmRotation);
    if (fingers) {
      handRotation.setFromUnitVectors(restAxis, fingers.normalize());
      handRotation.multiply(wristTwist.setFromEuler(euler.set(0, roll, 0)));
      arm.wrist.quaternion.copy(forearmRotation).invert().multiply(handRotation);
    } else {
      arm.wrist.rotation.set(0.035, arm.side * -0.17, arm.side * -0.032);
    }
  }

  const target = new Vector3();
  const pole = new Vector3();
  const fingers = new Vector3();

  function sample(pose: string, seconds: number) {
    const { head, spine, neck, chest, tails, profile } = rig;
    const cycle = Math.sin(seconds * 1.8);
    const sway = Math.sin(seconds * 0.92 + 0.45);
    const collar = pose === "collar";
    const salute = pose === "salute";
    const time = pose === "time-check";
    spine.rotation.set(0.004 * cycle, 0.009 * sway + (time ? 0.024 : 0), 0.01 * sway);
    chest.rotation.set(0.009 * cycle + (time ? 0.034 : 0), collar ? -0.05 : salute ? 0.052 : 0, -0.004 * sway);
    neck.rotation.set(0.005 * cycle, 0.012 * sway, (salute ? 0.032 : 0) - 0.009 * sway);
    head.rotation.set(time ? 0.37 + cycle * 0.025 : collar ? -0.045 : salute ? 0.024 : -0.009,
      (time ? 0.23 : collar ? -0.26 : salute ? -0.105 : 0.055) + sway * 0.048,
      (time ? 0.042 : collar ? -0.044 : 0) + 0.007 * cycle);
    for (const [index, tail] of tails.entries()) {
      tail.rotation.x = 0.013 * Math.sin(seconds * 2.4 + index * 0.7) + (collar ? -0.042 : 0);
      tail.rotation.z = 0.011 * Math.sin(seconds * 2 + index);
    }

    for (const arm of rig.solvers) {
      const side = arm.side;
      target.set(...arm.wristOrigin);
      target.x += side * (0.007 + cycle * 0.003);
      target.z += sway * side * 0.004;
      pole.set(side * 0.8, 0, -0.37);
      if (salute && side === -1) {
        target.set(-0.157, profile.height - 0.115 + cycle * 0.003, 0.12);
        pole.set(-1, -0.24, -0.25);
        solve(arm, target, pole, fingers.set(0.51, 0.79, -0.28), 0.25);
      } else if (collar && side === 1) {
        target.set(0.153, profile.chest + 0.023 + cycle * 0.004, 0.162);
        pole.set(0.78, -1, 0.09);
        solve(arm, target, pole, fingers.set(-0.54, 0.52, -0.57), -0.46);
      } else if (time && side === 1) {
        target.set(0.069, profile.chest - 0.075 + cycle * 0.004, 0.215);
        pole.set(0.60, -1, -0.1);
        solve(arm, target, pole, fingers.set(-0.95, 0.04, 0.25), 0.83);
      } else {
        solve(arm, target, pole);
      }
    }
  }

  return {
    apply(nextPose: string, instant: boolean) {
      if (nextPose === pose && !instant) return;
      rig.bones.forEach((bone, index) => previous[index]!.copy(bone.quaternion));
      transition = instant ? null : 0;
      poseSelectedAt = performance.now();
      pose = nextPose;
      sample(pose, 0);
    },
    update(delta: number, seconds: number) {
      sample(pose, seconds);
      if (transition === null || performance.now() - poseSelectedAt > 380) {
        transition = null;
        return;
      }
      transition += delta;
      const blend = smooth(0, 0.31, transition);
      rig.bones.forEach((bone, index) => bone.quaternion.slerp(previous[index]!, 1 - blend));
      if (blend >= 1) transition = null;
    },
  };
}
