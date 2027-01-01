import { describe, expect, it } from 'vitest';
import { newZombie } from './Battle';
import { trainingHit, trickOf } from './training';
import type { ZombieStats } from './types';

const basic: ZombieStats = {
  id: 'zumbi',
  name: 'Zumbi',
  health: 200,
  speed: 0.2,
  bite: { damage: 50, every: 0.5 },
};
const make = (more: Partial<ZombieStats> = {}) =>
  newZombie('mostra', { ...basic, ...more } as ZombieStats, { row: 0, x: 0 });

describe('treino do almanaque', () => {
  it('poucas ervilhas derrubam qualquer zumbi, até o gigante', () => {
    for (const health of [100, 200, 900, 1800]) {
      const zombie = make({ health });
      const results = Array.from({ length: 6 }, () => trainingHit(zombie, 'pea'));
      expect(results[0]).toBe('hurt');
      expect(results).toContain('died');
    }
  });

  it('quem já caiu não leva mais tiro', () => {
    const zombie = make();
    while (trainingHit(zombie, 'pea') !== 'died');
    expect(trainingHit(zombie, 'pea')).toBe('missed');
  });

  it('a porta segura a ervilha, mas não o espinho', () => {
    const zombie = make({ shield: true });
    expect(trainingHit(zombie, 'pea')).toBe('blocked');
    expect(zombie.health).toBe(200);
    expect(trainingHit(zombie, 'thorn')).toBe('hurt');
  });

  it('a ervilha passa por baixo do balão; o espinho o estoura sem ferir', () => {
    const zombie = make({ balloon: { speed: 0.3, health: 50 } });
    expect(trainingHit(zombie, 'pea')).toBe('missed');
    expect(trainingHit(zombie, 'thorn')).toBe('popped');
    expect(zombie).toMatchObject({ flying: false, health: 200 });
    expect(trainingHit(zombie, 'pea')).toBe('hurt');
  });

  it('cada zumbi mostra o que tem de especial', () => {
    expect(trickOf(basic)).toBe('bite');
    expect(trickOf({ ...basic, shield: true })).toBe('door');
    expect(trickOf({ ...basic, balloon: { speed: 1, health: 50 } })).toBe('balloon');
    expect(trickOf({ ...basic, hat: { kind: 'pot', breaksAt: 100 } })).toBe('hat');
    expect(trickOf({ ...basic, vault: { speed: 1, reach: 1, time: 1 } })).toBe('vault');
  });
});
