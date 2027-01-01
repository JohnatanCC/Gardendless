import { Bone, Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { addThrow, heldBy, poseThrown } from './riderPose';
import type { ZombieRig } from './ZombieRig';

function skeleton() {
  const names = ['hips', 'torso', 'head', 'jaw'];
  for (const side of ['left', 'right']) {
    for (const part of ['Arm', 'Hand', 'Thigh', 'Shin', 'Foot']) names.push(side + part);
  }
  const bones = Object.fromEntries(names.map((name) => [name, new Bone()]));
  return { root: new Group(), bones } as unknown as ZombieRig;
}

describe('zumbinho lançado', () => {
  const from = new Vector3(0.2, 1.4, -0.5);
  const middle = (k: number) => {
    const rig = skeleton();
    poseThrown(rig, k, from, 0);
    rig.root.updateMatrixWorld(true);
    return rig.root.localToWorld(new Vector3(0, 0.5, 0));
  };

  it('sai da mão do gigante e chega de pé ao chão', () => {
    const rig = skeleton();
    poseThrown(rig, 0, from, 0);
    expect(rig.root.position.distanceTo(from)).toBeCloseTo(0);
    poseThrown(rig, 1, from, 0);
    expect(rig.root.position.length()).toBeCloseTo(0);
    expect(Math.cos(rig.root.rotation.x)).toBeCloseTo(1);
  });

  it('o meio do corpo nunca chega perto do chão antes da hora', () => {
    for (let k = 0; k <= 0.8; k += 0.05) expect(middle(k).y).toBeGreaterThan(0.9);
  });
});

describe('lançamento do gigante', () => {
  it('a mão pega o zumbinho antes de lançar, e o braço volta ao lugar', () => {
    expect(heldBy(0.3, 1)).toBe(0);
    expect(heldBy(0.8, 1)).toBe(1);
    const rig = skeleton();
    expect(addThrow(rig, 1, 1)).toBe(true);
    expect(rig.bones.rightArm.rotation.x).toBeLessThan(-1);
    const rested = skeleton();
    expect(addThrow(rested, 2, 1)).toBe(false);
    expect(rested.bones.rightArm.rotation.x).toBeCloseTo(0);
  });
});
