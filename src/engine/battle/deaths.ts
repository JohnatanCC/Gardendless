import type { Random } from '@/core/random';
import type { DeathCause } from '@/domain/battle/types';

export type Death =
  /** A cabeça cai e o corpo desaba de joelhos. */
  | 'knees'
  /** A cabeça cai e o corpo tomba para trás. */
  | 'back'
  /** O corpo cai inteiro e a alma sobe. */
  | 'soul'
  /** Fica torrado em pé e se desfaz em cinzas. */
  | 'ash'
  /** Voa por cima do cortador, girando, e cai de costas. */
  | 'swept';

/** Uma alma a cada tantas mortes. */
export const SOUL_ODDS = 12;

/** `ways` são os jeitos comuns de cair que o corpo dele permite. */
export function pickDeath(random: Random, ways: readonly Death[] = ['knees', 'back']): Death {
  return random.next() < 1 / SOUL_ODDS ? 'soul' : random.pick(ways);
}

/** A explosão, o fogo e o cortador têm a queda deles, quem fica sem vida solta a alma, e um golpe comum sorteia. */
export function deathBy(cause: DeathCause, random: Random, ways?: readonly Death[]): Death {
  if (cause === 'blast' || cause === 'burn') return 'ash';
  if (cause === 'mower') return 'swept';
  if (cause === 'drain') return 'soul';
  return pickDeath(random, ways);
}
