import { Vector3, type Object3D } from 'three';
import { damp, keyframes, TAU } from '@/core/math';
import type { BoneRig } from '../../actors/BoneRig';
import type { Frame } from '../../frame';
import type { PokeScene } from './PokeScene';

export interface CatapultBones {
  body: string;
  leaves: string;
  /** Cabo, do corpo para a ponta. */
  arm: readonly [string, string];
  /** Parte que segura o projétil. */
  cup: string;
}

interface StartleInput {
  inWater: boolean;
  /** Direção do rosto agora, no mundo. */
  faceAngle: number;
}

/** O cabo desce para perto da curiosa, e no susto dispara para cima. */
const DROOP = {
  times: [-2.55, -1.7, -0.7, -0.02, 0.05, 0.2, 0.42, 0.75, 1.1, 3.3, 4.1],
  values: [0, 0, 0.75, 1, 1.04, -1.25, -0.85, -0.35, -0.45, -0.4, 0],
};
const SQUASH = {
  times: [0, 0.05, 0.17, 0.36, 0.52, 0.68, 0.86],
  values: [1, 0.88, 1.2, 1.09, 0.84, 1.05, 1],
};
const DROOP_DEGREES = 34;
const JUMP = { start: 0.07, time: 0.42, onLand: 0.21, onWater: 0.12 };
/** Momento de cada bufada, em segundos depois do toque. */
const HUFFS = [1.42, 1.8];

/** Susto e braveza de quem é cutucada. Serve para qualquer planta com cabo. */
export class Startle {
  private weight = 0;
  private time = 0;
  private readonly droopAxis = new Vector3();
  private readonly axis = new Vector3();
  private readonly size = new Vector3();

  constructor(
    private readonly root: Object3D,
    private readonly rig: BoneRig,
    private readonly bones: CatapultBones,
  ) {}

  update(
    { dt, time: clock }: Frame,
    scene: PokeScene | null,
    { inWater, faceAngle }: StartleInput,
  ) {
    this.weight = damp(this.weight, scene ? 1 : 0, scene ? 30 : 9, dt);
    if (scene) {
      this.time = scene.time;
      this.droopAxis.copy(scene.leanAxis);
    }
    const { rig, bones, weight, time, axis, size } = this;
    if (weight < 0.004) return;

    const droop = keyframes(time, DROOP.times, DROOP.values) * weight;
    const wobble =
      time > 0
        ? Math.exp(-time * 7) * Math.sin(time * 38)
        : Math.sin(time * 3.1) * 0.1 * Math.max(0, droop);
    this.root.updateMatrixWorld(true);
    rig.rotateInWorld(bones.arm[0], this.droopAxis, droop * DROOP_DEGREES * 0.62);
    rig.rotateInWorld(bones.arm[1], this.droopAxis, droop * DROOP_DEGREES * 0.75 + wobble * 10);
    rig.rotateInWorld(bones.cup, this.droopAxis, -droop * DROOP_DEGREES * 0.35 + wobble * 22);

    const jump = (time - JUMP.start) / JUMP.time;
    if (jump > 0 && jump < 1) {
      const height = inWater ? JUMP.onWater : JUMP.onLand;
      this.root.position.y += height * 4 * jump * (1 - jump) * weight;
    }

    let stretch = 1 + (keyframes(time, SQUASH.times, SQUASH.values) - 1) * weight;
    for (const start of HUFFS) {
      const k = (time - start) / 0.3;
      if (k > 0 && k < 1) stretch += 0.1 * Math.sin(k * TAU) * (1 - k) * weight;
    }
    const thin = 1 / Math.sqrt(stretch);
    rig.get(bones.body).scale.multiply(size.set(thin, stretch, thin));

    const ruffled = keyframes(time, [0.02, 0.14, 0.5, 0.8], [0, 1, 0.75, 0]) * weight;
    rig
      .get(bones.leaves)
      .scale.multiply(size.set(1 + 0.17 * ruffled, 1 + 0.12 * ruffled, 1 + 0.17 * ruffled));

    const angry = keyframes(time, [0.66, 0.86, 3.3, 3.8], [0, 1, 1, 0]) * weight;
    if (angry < 0.001) return;
    // avança o corpo e levanta a franja, para a cara de brava aparecer
    axis.set(Math.cos(faceAngle), 0, -Math.sin(faceAngle));
    rig.rotateInWorld(bones.body, axis, 5 * angry);
    rig.rotateInWorld(bones.leaves, axis, -13 * angry);
    // e treme de raiva, cada vez menos
    axis.set(Math.sin(faceAngle), 0, Math.cos(faceAngle));
    const shake = Math.max(0.18, 1 - (time - 0.7) * 1.1);
    rig.rotateInWorld(bones.body, axis, Math.sin(clock * 41) * 1.7 * angry * shake);
  }
}
