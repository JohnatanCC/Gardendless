import type { Random } from '@/core/random';

export type Death =
  /** A cabeça cai e o corpo desaba de joelhos. */
  | 'knees'
  /** A cabeça cai e o corpo tomba para trás. */
  | 'back'
  /** O corpo cai inteiro e a alma sobe. */
  | 'soul';

/** Uma alma a cada tantas mortes. */
export const SOUL_ODDS = 12;

export function pickDeath(random: Random): Death {
  if (random.next() < 1 / SOUL_ODDS) return 'soul';
  return random.pick(['knees', 'back'] as const);
}
