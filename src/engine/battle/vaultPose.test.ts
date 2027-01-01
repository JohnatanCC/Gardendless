import { Bone, Group, MathUtils, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { ZombieRig } from './ZombieRig';
import { poseVault, RELEASE, type PoleBody } from './vaultPose';

const POLE: PoleBody = {
  center: [0, 0, 0],
  height: 1.15,
  front: 1.25,
  back: 1.2,
  turn: MathUtils.degToRad(18),
};

/** Só os ossos que importam, nos lugares do zumbi-saltador. */
function skeleton() {
  const bone = (parent: Group | Bone, x: number, y: number, z: number) => {
    const made = new Bone();
    made.position.set(x, y, z);
    parent.add(made);
    return made;
  };
  const actor = new Group();
  const root = new Group();
  actor.add(root);
  const torso = bone(root, 0, 0.642, -0.04);
  const rightArm = bone(torso, -0.08, 0.264, 0.208);
  const rightHand = bone(rightArm, 0.024, -0.032, 0.272);
  const pole = bone(rightHand, 0, 0.306, 0.136);
  const loose = () => bone(root, 0, 0, 0);
  const bones = Object.fromEntries(
    ['head', 'jaw', 'leftArm', 'leftHand'].map((name) => [name, loose()]),
  );
  for (const side of ['left', 'right']) {
    for (const part of ['Thigh', 'Shin', 'Foot']) bones[side + part] = loose();
  }
  const rig = { root, pole, bones: { ...bones, torso, rightArm, rightHand } };
  return { actor, pole, rig: rig as unknown as ZombieRig };
}

describe('salto com vara', () => {
  it('finca a ponta da frente no chão e ela não sai do lugar até ele largar', () => {
    const { actor, pole, rig } = skeleton();
    const tips = [0.18, 0.25, 0.35, 0.45, RELEASE + 0.02].map((k) => {
      const travelled = 1.5 * k;
      actor.position.z = travelled;
      poseVault(rig, k, POLE, 0.2, travelled, true);
      actor.updateMatrixWorld(true);
      const ahead = new Vector3(Math.sin(POLE.turn), 0, Math.cos(POLE.turn));
      return pole.localToWorld(ahead.multiplyScalar(POLE.front));
    });
    for (const tip of tips) {
      expect(tip.y).toBeCloseTo(0, 1);
      expect(tip.z).toBeCloseTo(tips[0].z, 1);
    }
  });

  it('a mão não escorrega para fora da vara', () => {
    const { actor, pole, rig } = skeleton();
    const rest = pole.position.clone();
    for (let k = 0.02; k < RELEASE; k += 0.02) {
      poseVault(rig, k, POLE, 0.2, 1.5 * k, true);
      actor.updateMatrixWorld(true);
      expect(pole.position.distanceTo(rest)).toBeLessThan(POLE.back);
    }
  });
});
