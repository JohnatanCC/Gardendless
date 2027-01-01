import { keyframes, smoothstep } from '@/core/math';
import type { BossAct } from '@/domain/battle/types';

/** A pose do chefão em um instante. Ângulos em radianos, positivos para a frente. */
export interface BossPose {
  torso: number;
  head: number;
  /** Quanto o queixo cai. */
  jaw: number;
  /** Quanto o braço da placa se levanta. */
  arm: number;
  /** 1 = o corpo inteiro dentro da concha. */
  hidden: number;
  /** Voltas por segundo da concha. */
  spin: number;
  /** Altura do salto, e quanto o corpo está para trás, em unidades do modelo. */
  rise: number;
  back: number;
  /** Achatado quando pousa, esticado no ar. */
  squash: number;
}

const REST: BossPose = {
  torso: 0,
  head: 0,
  jaw: 0,
  arm: 0,
  hidden: 0,
  spin: 0,
  rise: 0,
  back: 0,
  squash: 0,
};
/** No salto de volta, os olhos ficam para fora da concha. */
const PEEKING = 0.66;
const HOP_HEIGHT = 1.9;

/** A cabeça vai para trás, ele se lança de boca aberta e a onda sai quando `spit` termina. */
export function bossPose(act: BossAct | null): BossPose {
  if (!act) return REST;
  const k = Math.min(1, act.clock / act.time);
  switch (act.phase) {
    case 'spit':
      return {
        ...REST,
        torso: keyframes(k, [0, 0.6, 0.74, 1], [0, -0.3, -0.34, 0.5]),
        head: keyframes(k, [0, 0.55, 0.76, 1], [0, -0.4, -0.45, 0.2]),
        jaw: keyframes(k, [0, 0.5, 0.78, 1], [0, 0.05, 0.1, 0.55]),
        arm: keyframes(k, [0, 0.65, 1], [0, 0.7, -0.5]),
        squash: keyframes(k, [0, 0.7, 1], [0, 0.06, -0.05]),
      };
    case 'spat':
      return {
        ...REST,
        torso: keyframes(k, [0, 0.3, 0.8, 1], [0.5, 0.56, 0.04, 0]),
        head: keyframes(k, [0, 0.3, 0.75, 1], [0.2, 0.26, -0.08, 0]),
        jaw: keyframes(k, [0, 0.35, 0.7], [0.55, 0.5, 0]),
        arm: keyframes(k, [0, 0.3, 1], [-0.5, -0.4, 0]),
      };
    case 'hide':
      return {
        ...REST,
        torso: keyframes(k, [0, 0.3, 0.6], [0, -0.2, 0]),
        hidden: smoothstep(k, 0.25, 0.9),
        squash: keyframes(k, [0, 0.25, 0.85, 1], [0, -0.06, 0.12, 0]),
      };
    case 'rev':
      // gira no lugar, cada vez mais depressa, e recua para tomar impulso
      return {
        ...REST,
        hidden: 1,
        spin: 1 + 3.5 * k * k,
        back: keyframes(k, [0, 0.55, 0.9, 1], [0, 0.08, 0.45, 0.3]),
      };
    case 'dash':
      return { ...REST, hidden: 1, spin: 4.5, squash: -0.08 };
    case 'hop':
      return {
        ...REST,
        hidden: keyframes(k, [0, 0.25], [1, PEEKING]),
        rise: HOP_HEIGHT * 4 * k * (1 - k),
        squash: keyframes(k, [0, 0.15, 0.8, 1], [0.15, -0.08, -0.04, 0]),
      };
    case 'emerge':
      return {
        ...REST,
        hidden: keyframes(k, [0, 0.25, 0.65, 0.82, 1], [PEEKING, 0.7, -0.06, 0.02, 0]),
        head: keyframes(k, [0.4, 0.7, 1], [0, -0.16, 0]),
        squash: keyframes(k, [0, 0.12, 0.35, 0.55], [0, 0.2, -0.05, 0]),
      };
  }
}
