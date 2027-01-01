import type { ZombieInBattle } from './types';

type Placed = Pick<ZombieInBattle, 'row' | 'stats'>;

/** O chefão ocupa duas fileiras. Enquanto desliza de um par para outro, deixa uma quando entra na outra. */
export const occupies = (zombie: Placed, row: number) =>
  Math.abs(zombie.row - row) < (zombie.stats.boss ? 1 : 0.5);

/** Quantas fileiras há entre o zumbi e esta: zero se ele a ocupa. */
export const rowGap = (zombie: Placed, row: number) =>
  Math.max(0, Math.abs(zombie.row - row) - (zombie.stats.boss ? 0.5 : 0));
