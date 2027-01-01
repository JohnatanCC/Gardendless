import { keyframes, smoothstep } from '@/core/math';
import type { ZombieRig } from './ZombieRig';

/** Em que ponto do salto ele larga a vara. */
export const RELEASE = 0.56;

/**
 * O salto com vara, com `k` de 0 a 1: a ponta passa por cima da cabeça e finca na frente, o corpo sobe
 * apoiado nela, passa encolhido por cima da planta e cai de joelhos dobrados.
 */
export function poseVault(
  { root, bones, pole }: ZombieRig,
  k: number,
  height: number,
  kneel: number,
) {
  const plant = smoothstep(k, 0, 0.16);
  const crouch = keyframes(k, [0, 0.12, 0.24, 0.9, 1], [0, 0.6, 0, 0, 0.7]);
  const air = Math.max(0, Math.min(1, (k - 0.14) / 0.82));
  const rise = Math.sin(Math.PI * air);
  const tuck = keyframes(k, [0.2, 0.45, 0.7, 0.92], [0, 1, 0.85, 0]);
  const pitch = keyframes(k, [0.12, 0.42, 0.75, 1], [0, -0.45, 0.22, 0]);
  root.position.y = height * rise - kneel * crouch;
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
  if (!pole || k >= RELEASE) return;
  // da nuca para a frente, por cima; depois gira em volta da ponta fincada, enquanto o corpo passa
  const angle = 4.3 * plant + smoothstep(k, 0.16, RELEASE);
  const carried =
    pitch + bones.torso.rotation.x + bones.rightArm.rotation.x + bones.rightHand.rotation.x;
  pole.rotation.x = angle - carried * plant;
}
