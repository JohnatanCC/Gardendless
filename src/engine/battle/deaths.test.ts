import { describe, expect, it } from 'vitest';
import { createRandom } from '@/core/random';
import { deathBy, pickDeath, SOUL_ODDS, type Death } from './deaths';

describe('morte do zumbi', () => {
  it('sorteia as três, com a da alma bem mais rara', () => {
    const random = createRandom(7);
    const seen: Record<Death, number> = { knees: 0, back: 0, soul: 0, ash: 0, swept: 0 };
    const total = 12000;
    for (let i = 0; i < total; i++) seen[pickDeath(random)]++;

    expect(seen.soul / total).toBeCloseTo(1 / SOUL_ODDS, 1);
    expect(seen.soul).toBeGreaterThan(0);
    expect(seen.soul * 3).toBeLessThan(Math.min(seen.knees, seen.back));
    expect(seen.knees / seen.back).toBeCloseTo(1, 0);
  });

  it('a explosão e o fogo sempre torram e o cortador sempre arremessa', () => {
    const random = createRandom(7);
    for (let i = 0; i < 50; i++) {
      expect(deathBy('blast', random, ['knees'])).toBe('ash');
      expect(deathBy('burn', random, ['knees'])).toBe('ash');
      expect(deathBy('mower', random, ['knees'])).toBe('swept');
      expect(deathBy('drain', random, ['knees'])).toBe('soul');
      expect(['knees', 'soul']).toContain(deathBy('hit', random, ['knees']));
    }
  });

  it('só usa os jeitos que o corpo dele permite', () => {
    const random = createRandom(7);
    const seen = new Set(Array.from({ length: 500 }, () => pickDeath(random, ['back'])));
    expect(seen).toEqual(new Set(['back', 'soul']));
  });
});
