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

/** `ways` são os jeitos comuns de cair que o corpo dele permite. */
export function pickDeath(random: Random, ways: readonly Death[] = ['knees', 'back']): Death {
  return random.next() < 1 / SOUL_ODDS ? 'soul' : random.pick(ways);
}
