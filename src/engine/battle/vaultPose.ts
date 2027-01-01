import { Vector3 } from 'three';
import { keyframes, smoothstep } from '@/core/math';
import type { ZombieRig } from './ZombieRig';

/** Em que ponto do salto ele larga a vara. */
export const RELEASE = 0.56;
/** Quando a ponta toca o chão, e a que distância de onde ele começou: logo depois da planta. */
const PLANTED = 0.16;
const PLANT_AT = 1.25;

export interface PoleBody {
  /** O meio da vara, a partir do osso, que fica na mão. */
  center: readonly [number, number, number];
  /** Altura do salto. */
  height: number;
  /** Da mão até a ponta da frente e até a de trás. */
  front: number;
  back: number;
  /** Quanto ela abre para o lado, para passar por fora da cabeça, em radianos. */
  turn: number;
}

const hand = new Vector3();
/** Onde a mão segura a vara antes de ela escorregar, por osso. */
const rests = new WeakMap<object, Vector3>();

/**
 * O salto com vara, com `k` de 0 a 1: a ponta da frente, a mais comprida, desce e finca no chão; o corpo sobe apoiado
 * nela, passa encolhido por cima da planta e cai de joelhos dobrados. `travelled` é quanto ele já andou no salto.
 * Chame com `holding` até o quadro em que ele larga a vara, para ela cair de onde estava.
 */
export function poseVault(
  { root, bones, pole }: ZombieRig,
  k: number,
  body: PoleBody,
  kneel: number,
  travelled: number,
  holding: boolean,
) {
  const plant = smoothstep(k, 0, PLANTED);
  const crouch = keyframes(k, [0, 0.12, 0.24, 0.9, 1], [0, 0.6, 0, 0, 0.7]);
  const air = Math.max(0, Math.min(1, (k - 0.14) / 0.82));
  const rise = Math.sin(Math.PI * air);
  const tuck = keyframes(k, [0.2, 0.45, 0.7, 0.92], [0, 1, 0.85, 0]);
  const pitch = keyframes(k, [0.12, 0.42, 0.75, 1], [0, -0.45, 0.22, 0]);
  root.position.y = body.height * rise - kneel * crouch;
  root.rotation.x = pitch;
  bones.torso.rotation.set(0.3 * tuck + 0.12 * crouch, 0, 0);
  bones.head.rotation.set(-0.18 * tuck, 0, 0);
  bones.jaw.rotation.x = 0.1 * tuck;
  for (const side of ['left', 'right'] as const) {
    const late = side === 'left' ? 1 : 0.72;
    bones[`${side}Thigh`].rotation.x = -1.15 * tuck * late - 0.7 * crouch;
    bones[`${side}Shin`].rotation.x = 1.2 * tuck * late + 1.25 * crouch;
    bones[`${side}Foot`].rotation.x = 0.2 * tuck - 0.55 * crouch;
  }
  bones.leftArm.rotation.x = 0.5 * tuck;
  if (!pole || !holding) return;

  // o braço acompanha a vara para baixo e empurra o corpo para cima
  bones.rightArm.rotation.x = 0.55 * plant + 0.75 * smoothstep(k, PLANTED, 0.5);
  bones.rightHand.rotation.x = 0;
  if (!rests.has(pole)) rests.set(pole, pole.position.clone());
  const rest = rests.get(pole)!;
  pole.position.copy(rest);
  root.parent!.worldToLocal(pole.getWorldPosition(hand));
  const ahead = PLANT_AT - travelled - hand.z;
  const down = hand.y;
  const carried = pitch + bones.torso.rotation.x + bones.rightArm.rotation.x;
  const turn = (Math.atan2(down, ahead) - carried) * plant;
  pole.rotation.set(turn, -body.turn * plant, 0);
  // a ponta fica parada no chão, então é a mão que corre pela vara
  const slide = (Math.hypot(ahead, down) - body.front) * plant;
  pole.position.y -= Math.sin(turn) * slide;
  pole.position.z += Math.cos(turn) * slide;
}
