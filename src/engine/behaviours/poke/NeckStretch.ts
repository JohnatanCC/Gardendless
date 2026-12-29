import { Vector3, type Object3D } from 'three';
import { clamp, keyframes } from '@/core/math';
import type { BoneRig } from '../../actors/BoneRig';
import type { PokeScene } from './PokeScene';

/** Ossos do pescoço, de baixo para cima. */
export interface NeckBones {
  base: string;
  middle: string;
  head: string;
}

const UP = new Vector3(0, 1, 0);
/** Distância do centro do alvo em que a boca encosta. */
const TARGET_RADIUS = 0.17;
const MAX_STRETCH = 0.85;

/** Estica devagar, hesita, chega mais perto, cutuca e se encolhe. */
const REACH = {
  times: [-2.55, -1.65, -1.05, -0.8, -0.28, -0.14, 0, 0.05, 0.22, 0.55, 0.85],
  values: [0, 0, 0.5, 0.43, 0.82, 0.74, 1, 1, -0.16, 0.04, 0],
};
/** Inclina a cabeça de um lado para o outro, em graus. */
const TILT = {
  times: [-2.4, -2.0, -1.5, -1.0, -0.6, -0.15, 0],
  values: [0, 15, 13, -11, -9, 0, 0],
};

/** Estica o pescoço até encostar a boca em um ponto. Serve para qualquer planta com caule. */
export class NeckStretch {
  /** 0 = parada, 1 = encostando, negativo = encolhida. */
  private reach = 0;
  private readonly target = new Vector3();
  private readonly resting = new Vector3();
  private readonly mouth = new Vector3();
  private readonly offset = new Vector3();
  private readonly toward = new Vector3();
  private readonly pitchAxis = new Vector3();

  constructor(
    private readonly root: Object3D,
    private readonly rig: BoneRig,
    private readonly bones: NeckBones,
    /** Escreve em `out` a posição atual da boca, no mundo. */
    private readonly readMouth: (out: Vector3) => Vector3,
  ) {}

  update(dt: number, scene: PokeScene | null) {
    let tilt = 0;
    if (scene) {
      this.reach = keyframes(scene.time, REACH.times, REACH.values);
      tilt = keyframes(scene.time, TILT.times, TILT.values);
      this.target.copy(scene.aim());
    } else this.reach *= Math.exp(-10 * dt); // interrompida no meio: volta rápido
    const { reach } = this;
    if (Math.abs(reach) < 0.002 && !tilt) return;

    const { root, rig, bones, target, resting, mouth, offset, toward, pitchAxis } = this;
    root.updateMatrixWorld(true);
    this.readMouth(resting);
    toward.copy(target).sub(root.position).setY(0).normalize();
    pitchAxis.crossVectors(UP, toward);

    // inclina o corpo e compensa na cabeça, para a boca apontar para o alvo
    rig.rotateInWorld(bones.base, pitchAxis, 15 * reach);
    root.updateMatrixWorld(true);
    rig.rotateInWorld(bones.middle, pitchAxis, 9 * reach);
    root.updateMatrixWorld(true);
    rig.rotateInWorld(bones.head, pitchAxis, (reach > 0 ? -46 : -10) * reach);
    rig.rotateInWorld(bones.head, toward, tilt);
    root.updateMatrixWorld(true);
    this.readMouth(mouth);

    // o que ainda falta para encostar vira esticada
    offset.copy(resting).sub(target).setLength(TARGET_RADIUS).add(target);
    offset.lerp(resting, 1 - reach);
    offset.y += 0.07 * Math.sin(Math.PI * clamp(reach, 0, 1));
    offset.sub(mouth).clampLength(0, MAX_STRETCH);
    rig.moveInWorld(bones.middle, offset, 0.45);
    rig.moveInWorld(bones.head, offset, 0.55);
    if (reach < -0.02) rig.get(bones.head).scale.multiplyScalar(1 - reach * 0.6);
  }
}
